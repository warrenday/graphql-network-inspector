/**
 * Runs inside the page before the app loads. Replaces chrome.* with a small
 * fake, so screenshots show the same requests every time.
 */
export const installFakeChrome = ({ theme, requests, filters }) => {
  // Freeze the clock, as subscription messages show the time they arrived
  const NOW = new Date(2026, 0, 1, 12).getTime()
  window.Date = class extends Date {
    constructor(...args) {
      super(...(args.length ? args : [NOW]))
    }
    static now() {
      return NOW
    }
  }

  const createEvent = () => {
    const listeners = new Set()
    return {
      addListener: (listener) => listeners.add(listener),
      removeListener: (listener) => listeners.delete(listener),
      hasListener: (listener) => listeners.has(listener),
      emit: (...args) => listeners.forEach((listener) => listener(...args)),
    }
  }

  const toHarEntry = (request) => {
    const responseBody = request.rawResponse || JSON.stringify(request.response)
    return {
      startedDateTime: '2026-01-01T00:00:00.000Z',
      time: request.time ?? 42.5,
      request: {
        url: request.url || 'https://api.example.com/graphql',
        method: 'POST',
        headersSize: 100,
        bodySize: 100,
        headers: [
          { name: 'content-type', value: 'application/json' },
          { name: 'x-request-id', value: 'f94bd6d9-8d7a' },
        ],
        postData: {
          mimeType: 'application/json',
          text: JSON.stringify(request.body),
        },
      },
      response: {
        status: request.status ?? 200,
        headersSize: 100,
        bodySize: responseBody.length,
        headers: request.responseHeaders || [
          { name: 'content-type', value: 'application/json' },
          { name: 'cache-control', value: 'no-store' },
        ],
      },
      getContent: (callback) => callback(responseBody, ''),
    }
  }

  const storage = { operationFilters: filters }
  const debuggerEvent = createEvent()

  const fakeChrome = {
    devtools: {
      inspectedWindow: { tabId: 1 },
      panels: { themeName: theme === 'light' ? 'default' : 'dark' },
      network: {
        getHAR: (callback) => callback({ entries: requests.map(toHarEntry) }),
        onRequestFinished: createEvent(),
        onNavigated: createEvent(),
      },
    },
    webRequest: {
      onBeforeRequest: createEvent(),
      onBeforeSendHeaders: createEvent(),
    },
    runtime: {
      getPlatformInfo: (callback) => callback({ os: 'mac' }),
      onMessage: createEvent(),
    },
    storage: {
      local: {
        get: (_keys, callback) => callback({ ...storage }),
        set: async (items) => {
          Object.assign(storage, items)
        },
      },
    },
    debugger: {
      attach: (_target, _version, callback) => callback?.(),
      detach: (_target, callback) => callback?.(),
      sendCommand: (_target, _method, _params, callback) => callback?.(),
      onEvent: debuggerEvent,
      onDetach: createEvent(),
    },
  }

  Object.defineProperty(window, 'chrome', { value: fakeChrome })
  window.emitDebuggerEvent = (method, params) =>
    debuggerEvent.emit({ tabId: 1 }, method, params)
}
