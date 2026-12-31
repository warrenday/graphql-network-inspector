import type { IChromeApi } from '@/browser/chromeProvider'
import { isEventStream } from '@/graphql/sse'
import { getHeader, toHeaders } from '@/lib/headers'
import { createStreamReader, type IStreamReader } from './streamReader'
import type { ConnectionEvent, ICapturePlatform } from './types'

/** https://chromedevtools.github.io/devtools-protocol/tot/Network/ */
interface IProtocolEvents {
  'Network.webSocketCreated': { url: string }
  'Network.webSocketHandshakeResponseReceived': {
    response?: {
      status?: number
      headers?: Record<string, string>
      requestHeaders?: Record<string, string>
    }
  }
  'Network.webSocketFrameSent': { response?: { payloadData?: string } }
  'Network.webSocketFrameReceived': { response?: { payloadData?: string } }
  'Network.webSocketClosed': object
  'Network.requestWillBeSent': {
    request: {
      url: string
      method?: string
      headers?: Record<string, string>
      postData?: string
    }
    /** In seconds */
    wallTime?: number
    type?: string
  }
  'Network.responseReceived': {
    response?: { status?: number; headers?: Record<string, string> }
  }
  'Network.eventSourceMessageReceived': { data?: string }
  /** The data is in base64, and only there for streams we asked for */
  'Network.dataReceived': { data?: string }
  'Network.loadingFinished': object
  'Network.loadingFailed': object
}

const translate: {
  [Method in keyof IProtocolEvents]: (
    params: IProtocolEvents[Method],
    id: string
  ) => ConnectionEvent | undefined
} = {
  'Network.webSocketCreated': ({ url }, id) => ({
    type: 'opened',
    id,
    url,
    method: 'WS',
    status: 101,
    startedAt: Date.now(),
    requestHeaders: [],
    isRequest: false,
  }),
  'Network.webSocketHandshakeResponseReceived': ({ response }, id) => ({
    type: 'accepted',
    id,
    status: response?.status,
    requestHeaders: toHeaders(response?.requestHeaders),
    responseHeaders: toHeaders(response?.headers),
    isStream: true,
  }),
  'Network.webSocketFrameSent': ({ response }, id) => ({
    type: 'message',
    id,
    direction: 'send',
    text: response?.payloadData ?? '',
    isEvent: false,
  }),
  'Network.webSocketFrameReceived': ({ response }, id) => ({
    type: 'message',
    id,
    direction: 'receive',
    text: response?.payloadData ?? '',
    isEvent: false,
  }),
  'Network.webSocketClosed': (_, id) => ({ type: 'closed', id }),

  // Every request is reported here. Only some ask for an event stream
  'Network.requestWillBeSent': ({ request, wallTime, type }, id) => {
    const requestHeaders = toHeaders(request.headers)
    const accept = getHeader(requestHeaders, 'accept')
    if (!accept?.includes('text/event-stream')) return undefined
    return {
      type: 'opened',
      id,
      url: request.url,
      method: request.method ?? 'GET',
      status: 0,
      startedAt: wallTime ? wallTime * 1000 : Date.now(),
      requestHeaders,
      body: request.postData,
      isRequest: type !== 'EventSource',
    }
  },
  'Network.responseReceived': ({ response }, id) => {
    const responseHeaders = toHeaders(response?.headers)
    return {
      type: 'accepted',
      id,
      status: response?.status ?? 200,
      responseHeaders,
      isStream: isEventStream(responseHeaders),
    }
  },
  'Network.eventSourceMessageReceived': ({ data }, id) => ({
    type: 'message',
    id,
    direction: 'receive',
    text: data ?? '',
    isEvent: true,
  }),
  // Handled by the stream reader below
  'Network.dataReceived': () => undefined,
  'Network.loadingFinished': (_, id) => ({ type: 'closed', id }),
  'Network.loadingFailed': (_, id) => ({ type: 'closed', id }),
}

const isKnownMethod = (method: string): method is keyof IProtocolEvents =>
  method in translate

export const createConnections = (
  chrome: IChromeApi
): NonNullable<ICapturePlatform['connections']> => ({
  subscribe: (onEvent) => {
    const { tabId } = chrome.devtools.inspectedWindow
    let isAttached = true
    /** Requests that are answered with an event stream, by id */
    const streams = new Map<string, IStreamReader | null>()

    // Events arrive here for every tab this extension is debugging
    const handleEvent = (
      source: chrome.debugger.Debuggee,
      method: string,
      params?: object
    ) => {
      if (source.tabId !== tabId || !isKnownMethod(method)) return
      const { requestId } = params as { requestId: string }
      const event = translate[method](params as never, requestId)
      if (
        event?.type === 'opened' &&
        event.isRequest &&
        event.method !== 'WS'
      ) {
        streams.set(requestId, null)
      }
      if (event?.type === 'closed') streams.delete(requestId)
      if (event) onEvent(event)
      if (event?.type === 'accepted' && event.isStream) readStream(requestId)
      if (method === 'Network.dataReceived') {
        streams.get(requestId)?.add((params as { data?: string }).data)
      }
    }

    // Chrome only reports the messages of an EventSource by itself
    const readStream = (id: string) => {
      if (!streams.has(id)) return
      const reader = createStreamReader((text) =>
        onEvent({
          type: 'message',
          id,
          direction: 'receive',
          text,
          isEvent: true,
        })
      )
      streams.set(id, reader)
      chrome.debugger.sendCommand(
        { tabId },
        'Network.streamResourceContent',
        { requestId: id },
        (result) => {
          // It may have finished already, and is then listed as a request
          if (chrome.runtime.lastError) return
          reader.add((result as { bufferedData?: string }).bufferedData)
        }
      )
    }

    const handleDetach = (source: chrome.debugger.Debuggee) => {
      if (source.tabId === tabId) isAttached = false
    }

    const warnIfFailed = (action: string) => {
      const error = chrome.runtime.lastError
      if (error) console.warn(`${action} failed:`, error.message)
      return Boolean(error)
    }

    chrome.debugger.onEvent.addListener(handleEvent)
    chrome.debugger.onDetach.addListener(handleDetach)
    chrome.debugger.attach({ tabId }, '1.3', () => {
      if (warnIfFailed('Debugger attach')) return
      chrome.debugger.sendCommand({ tabId }, 'Network.enable', undefined, () =>
        warnIfFailed('Network.enable')
      )
    })

    return () => {
      chrome.debugger.onEvent.removeListener(handleEvent)
      chrome.debugger.onDetach.removeListener(handleDetach)
      if (!isAttached) return
      // Reading the error stops Chrome logging it. The tab may have closed
      chrome.debugger.detach({ tabId }, () => void chrome.runtime.lastError)
    }
  },
})
