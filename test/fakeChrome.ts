import type { IChromeApi } from '../src/browser/chromeProvider.ts'
import {
  TAB_ID,
  toBrowserEvents,
  toEventSourceEvents,
  toSocketEvents,
  type BrowserEvent,
  type DebuggerEvent,
} from './browserEvents.ts'
import {
  getScenario,
  type EventSourceName,
  type ScenarioName,
  type SocketName,
} from './scenarios.ts'

type Listener = (...args: any[]) => unknown

const createEvent = () => {
  const listeners = new Map<Listener, unknown[]>()
  return {
    addListener: (listener: Listener, ...options: unknown[]) => {
      listeners.set(listener, options)
    },
    removeListener: (listener: Listener) => {
      listeners.delete(listener)
    },
    emit: (...args: unknown[]) =>
      [...listeners.keys()].map((listener) => listener(...args)),
    getListeners: () => [...listeners],
  }
}

/** Honours the filter and options a listener was added with, as Chrome does */
const createWebRequestEvent = () => {
  const event = createEvent()
  return {
    ...event,
    emit: (details: chrome.webRequest.OnBeforeRequestDetails) => {
      for (const [listener, [filter, extraInfo]] of event.getListeners()) {
        const { tabId } = filter as chrome.webRequest.RequestFilter
        if (tabId !== undefined && tabId !== details.tabId) continue
        const canReadBody = (extraInfo as string[]).includes('requestBody')
        listener(canReadBody ? details : { ...details, requestBody: undefined })
      }
    },
  }
}

const isHarEntry = (
  event: BrowserEvent
): event is Extract<BrowserEvent, ['onRequestFinished', unknown]> =>
  event[0] === 'onRequestFinished'

type Theme = 'dark' | 'default'

interface IFakeChromeOptions {
  theme?: Theme
  /** Requests that finished before the panel opened */
  history?: ScenarioName[]
  storage?: Record<string, unknown>
  /** Refuse to attach the debugger, with this message */
  attachError?: string
  /** What Firefox gives a panel: no webRequest and no debugger */
  isLimited?: boolean
}

/** A new, independent chrome, and the controls to make things happen in it */
export const createFakeChrome = ({
  theme = 'dark',
  history = [],
  storage: initialStorage = {},
  attachError,
  isLimited = false,
}: IFakeChromeOptions = {}) => {
  const events = {
    onRequestFinished: createEvent(),
    onNavigated: createEvent(),
    onBeforeRequest: createWebRequestEvent(),
    onBeforeSendHeaders: createWebRequestEvent(),
    onMessage: createEvent(),
    onDebuggerEvent: createEvent(),
    onDebuggerDetach: createEvent(),
  }
  const storage: Record<string, unknown> = structuredClone(initialStorage)
  const runtime = {
    lastError: undefined as chrome.runtime.LastError | undefined,
    getPlatformInfo: (callback: (info: { os: string }) => void) =>
      callback({ os: 'mac' }),
    onMessage: events.onMessage,
  }
  let onThemeChange: ((theme: Theme) => void) | undefined
  let isDebuggerAttached = false
  let requestCount = 0
  let documentStartedAt = Date.now()

  const chrome = {
    devtools: {
      inspectedWindow: {
        tabId: TAB_ID,
        // Only ever asked when the document began, and how long ago that is
        eval: (_expression: string, callback: (result: unknown) => void) =>
          callback([documentStartedAt, Date.now() - documentStartedAt]),
      },
      panels: {
        themeName: theme,
        setThemeChangeHandler: (handler?: (theme: Theme) => void) => {
          onThemeChange = handler
        },
      },
      network: {
        getHAR: (callback: (log: { entries: unknown[] }) => void) =>
          callback({
            entries: history.flatMap((name) =>
              toBrowserEvents(getScenario(name))
                .filter(isHarEntry)
                .map(([, entry]) => entry)
            ),
          }),
        onRequestFinished: events.onRequestFinished,
        onNavigated: events.onNavigated,
      },
    },
    webRequest: {
      onBeforeRequest: events.onBeforeRequest,
      onBeforeSendHeaders: events.onBeforeSendHeaders,
    },
    runtime,
    storage: {
      local: {
        get: (key: string, callback: (items: object) => void) => {
          const items = key in storage ? { [key]: storage[key] } : {}
          const copy = structuredClone(items)
          queueMicrotask(() => callback(copy))
        },
        set: async (items: object) => {
          Object.assign(storage, structuredClone(items))
        },
      },
    },
    debugger: {
      attach: (_target: object, _version: string, callback: () => void) => {
        isDebuggerAttached = !attachError
        runtime.lastError = attachError ? { message: attachError } : undefined
        callback()
        runtime.lastError = undefined
      },
      detach: (_target: object, callback: () => void) => {
        isDebuggerAttached = false
        callback()
      },
      sendCommand: (
        _target: object,
        _method: string,
        _params: object | undefined,
        callback: (result: object) => void
      ) => callback({}),
      onEvent: events.onDebuggerEvent,
      onDetach: events.onDebuggerDetach,
    },
  } as unknown as IChromeApi

  if (isLimited) {
    Object.assign(chrome, { webRequest: undefined, debugger: undefined })
  }

  const emit = ([name, details]: BrowserEvent) =>
    events[name].emit(details as never)

  const emitDebuggerEvent = (
    method: string,
    params: object,
    source = { tabId: TAB_ID }
  ) => {
    if (!isDebuggerAttached) return
    events.onDebuggerEvent.emit(source, method, params)
  }

  const emitDebuggerEvents = (list: DebuggerEvent[]) =>
    list.forEach(([method, params]) => emitDebuggerEvent(method, params))

  return {
    chrome,
    storage,
    isDebuggerAttached: () => isDebuggerAttached,

    /** Send a request from the page. Finish it now, or later by hand */
    start: (name: ScenarioName) => {
      const list = toBrowserEvents(getScenario(name), {
        requestId: `request-${++requestCount}`,
      })
      list.filter((event) => !isHarEntry(event)).forEach(emit)
      return { finish: () => list.filter(isHarEntry).forEach(emit) }
    },
    /** Report one event exactly as given */
    emit,

    openSocket: (name: SocketName) => emitDebuggerEvents(toSocketEvents(name)),
    openEventSource: (name: EventSourceName) =>
      emitDebuggerEvents(toEventSourceEvents(name)),
    emitDebuggerEvent,
    /** Another debugger, or the user, takes the debugger away */
    detachDebugger: () => {
      isDebuggerAttached = false
      events.onDebuggerDetach.emit({ tabId: TAB_ID }, 'canceled_by_user')
    },

    changeTheme: (theme: Theme) => onThemeChange?.(theme),
    /** Load another page, or the same one again */
    navigate: (url = 'https://example.com/') => {
      // Two pages never start at the same time
      documentStartedAt = Math.max(Date.now(), documentStartedAt + 1)
      events.onNavigated.emit(url)
    },
    /** Change the address of the page without loading another */
    changeAddress: (url = 'https://example.com/other') =>
      events.onNavigated.emit(url),

    /** Send a message as a content script would, and get what is sent back */
    sendMessage: (message: object) => {
      let response: any
      events.onMessage.emit(message, {}, (value: unknown) => {
        response = value
      })
      return response
    },

    countListeners: () =>
      Object.values(events).reduce(
        (total, event) => total + event.getListeners().length,
        0
      ),
  }
}

export type FakeChrome = ReturnType<typeof createFakeChrome>

let installed: FakeChrome | undefined

/** The fake that is now the global chrome */
export const getInstalledFake = () => installed

/** Create a fake and make it the global chrome */
export const installFakeChrome = (options?: IFakeChromeOptions) => {
  const fake = createFakeChrome(options)
  installed = fake
  Object.defineProperty(globalThis, 'chrome', {
    value: fake.chrome,
    configurable: true,
  })
  return fake
}
