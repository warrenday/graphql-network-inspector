import type { IChromeApi } from '@/services/chromeProvider'
import { getHeader, toHeaders } from '@/lib/headers'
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
    }
  }
  'Network.responseReceived': {
    response?: { status?: number; headers?: Record<string, string> }
  }
  'Network.eventSourceMessageReceived': { data?: string }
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
    requestHeaders: [],
  }),
  'Network.webSocketHandshakeResponseReceived': ({ response }, id) => ({
    type: 'accepted',
    id,
    status: response?.status,
    requestHeaders: toHeaders(response?.requestHeaders),
    responseHeaders: toHeaders(response?.headers),
  }),
  'Network.webSocketFrameSent': ({ response }, id) => ({
    type: 'message',
    id,
    direction: 'send',
    text: response?.payloadData ?? '',
  }),
  'Network.webSocketFrameReceived': ({ response }, id) => ({
    type: 'message',
    id,
    direction: 'receive',
    text: response?.payloadData ?? '',
  }),
  'Network.webSocketClosed': (_, id) => ({ type: 'closed', id }),

  // Every request is reported here. Only an EventSource is a connection
  'Network.requestWillBeSent': ({ request }, id) => {
    const requestHeaders = toHeaders(request.headers)
    const accept = getHeader(requestHeaders, 'accept')
    if (!accept?.includes('text/event-stream')) return undefined
    return {
      type: 'opened',
      id,
      url: request.url,
      method: request.method ?? 'GET',
      status: 0,
      requestHeaders,
    }
  },
  'Network.responseReceived': ({ response }, id) => ({
    type: 'accepted',
    id,
    status: response?.status ?? 200,
    responseHeaders: toHeaders(response?.headers),
  }),
  'Network.eventSourceMessageReceived': ({ data }, id) => ({
    type: 'message',
    id,
    direction: 'receive',
    text: data ?? '',
  }),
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

    // Events arrive here for every tab this extension is debugging
    const handleEvent = (
      source: chrome.debugger.Debuggee,
      method: string,
      params?: object
    ) => {
      if (source.tabId !== tabId || !isKnownMethod(method)) return
      const { requestId } = params as { requestId: string }
      const event = translate[method](params as never, requestId)
      if (event) onEvent(event)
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
