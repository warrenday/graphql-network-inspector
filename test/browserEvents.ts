/**
 * What Chrome reports for each scenario. The gaps matter as much as the data,
 * so e2e/scenarios.test.mjs compares this with a real Chrome.
 */
import {
  eventSources,
  sockets,
  type IScenario,
  type EventSourceName,
  type SocketName,
} from './scenarios.ts'

export const TAB_ID = 1
export const ORIGIN = 'https://api.example.com'

const FORM_BOUNDARY = '----WebKitFormBoundaryTest'

type Headers = { name: string; value: string }[]

export type BrowserEvent =
  | ['onBeforeRequest', chrome.webRequest.OnBeforeRequestDetails]
  | ['onBeforeSendHeaders', chrome.webRequest.OnBeforeSendHeadersDetails]
  | ['onRequestFinished', chrome.devtools.network.Request]

interface IOptions {
  requestId?: string
  origin?: string
}

const toHeaders = (headers: Record<string, string>): Headers =>
  Object.entries(headers).map(([name, value]) => ({ name, value }))

const encode = (text: string) => new TextEncoder().encode(text)

const encodeBase64 = (text: string) =>
  btoa(String.fromCharCode(...encode(text)))

const createFormBody = (
  form: NonNullable<IScenario['form']>,
  { withFiles }: { withFiles: boolean }
) =>
  form
    .map(([name, value]) => {
      const isFile = typeof value !== 'string'
      const start = `--${FORM_BOUNDARY}\r\nContent-Disposition: form-data; name="${name}"`
      if (!isFile) return `${start}\r\n\r\n${value}\r\n`
      const content = withFiles ? value.content : ''
      return `${start}; filename="${value.filename}"\r\nContent-Type: application/octet-stream\r\n\r\n${content}\r\n`
    })
    .join('') + `--${FORM_BOUNDARY}--\r\n`

/** The bytes sent, as far as webRequest can see them */
const getRequestBody = ({
  body,
  form,
  via,
}: IScenario): chrome.webRequest.OnBeforeRequestDetails['requestBody'] => {
  if (via === 'request-object') return { error: 'Unknown error.' }
  // webRequest leaves the contents of files out
  const sent = form ? createFormBody(form, { withFiles: false }) : body
  if (sent === undefined) return undefined
  const bytes = typeof sent === 'string' ? encode(sent) : sent
  return { raw: [{ bytes: bytes.buffer as ArrayBuffer }] }
}

/** The request body in devtools, which has already been decompressed */
const getPostData = ({ body, form, decompressedBody }: IScenario) => {
  if (form) {
    return {
      mimeType: `multipart/form-data; boundary=${FORM_BOUNDARY}`,
      text: createFormBody(form, { withFiles: true }),
    }
  }
  if (body === undefined) return undefined
  return {
    mimeType: 'application/json',
    text: decompressedBody ?? body,
  }
}

const createResponse = ({ response }: IScenario) => {
  if (typeof response === 'string') {
    return {
      time: 0,
      status: 0,
      headers: [],
      bodySize: -1,
      getContent: (callback: (content: string, encoding: string) => void) =>
        callback(null as unknown as string, ''),
    }
  }
  const { status = 200, time = 42.5, headers, body } = response
  const allHeaders = {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    ...headers,
  }
  const isText = !allHeaders['content-type'].includes('octet-stream')
  return {
    time,
    status,
    headers: toHeaders(allHeaders),
    bodySize: encode(body).length,
    getContent: (callback: (content: string, encoding: string) => void) =>
      isText ? callback(body, '') : callback(encodeBase64(body), 'base64'),
  }
}

/** Everything reported for a request, in order */
export const toBrowserEvents = (
  scenario: IScenario,
  { requestId = '1', origin = ORIGIN }: IOptions = {}
): BrowserEvent[] => {
  const { method = 'POST', path = '/graphql', via, redirectTo } = scenario
  const isFromPage = !via?.startsWith('service-worker')
  const requestHeaders = toHeaders({
    ...(method === 'POST' && {
      'content-type': scenario.form
        ? `multipart/form-data; boundary=${FORM_BOUNDARY}`
        : 'application/json',
    }),
    'x-request-id': 'f94bd6d9-8d7a',
    ...scenario.headers,
  })
  const startedAt = Date.now()
  const urls = [path, redirectTo]
    .filter((part) => part !== undefined)
    .map((part) => origin + part)

  // A redirect keeps the id, and reports everything again for the new address
  const started = urls.flatMap((url): BrowserEvent[] => {
    const details = {
      requestId,
      url,
      method,
      // Requests a service worker makes belong to no tab
      tabId: isFromPage ? TAB_ID : -1,
      frameId: 0,
      parentFrameId: -1,
      type: 'xmlhttprequest',
      timeStamp: startedAt,
    } as const
    return [
      [
        'onBeforeRequest',
        {
          ...details,
          requestBody: getRequestBody(scenario),
        } as chrome.webRequest.OnBeforeRequestDetails,
      ],
      [
        'onBeforeSendHeaders',
        {
          ...details,
          requestHeaders,
        } as chrome.webRequest.OnBeforeSendHeadersDetails,
      ],
    ]
  })

  const createEntry = (url: string, overrides: object = {}): BrowserEvent => {
    const { time, status, headers, bodySize, getContent, ...rest } = {
      ...createResponse(scenario),
      ...overrides,
    }
    return [
      'onRequestFinished',
      {
        startedDateTime: new Date(startedAt).toISOString(),
        time,
        request: {
          url,
          method,
          headers: requestHeaders,
          headersSize: 100,
          bodySize: 100,
          postData: getPostData(scenario),
        },
        response: {
          status,
          headers,
          headersSize: 100,
          bodySize,
          _transferSize: Math.max(bodySize, 0),
          _fetchedViaServiceWorker: false,
          ...rest,
        },
        getContent,
      } as unknown as chrome.devtools.network.Request,
    ]
  }

  const empty = {
    getContent: (callback: (content: string, encoding: string) => void) =>
      callback(null as unknown as string, ''),
  }
  const finalUrl = urls[urls.length - 1]
  const finished = createEntry(finalUrl)

  if (scenario.response === 'hangs') return started
  if (via === 'service-worker-mock') {
    return [
      createEntry(finalUrl, {
        bodySize: -1,
        _fetchedViaServiceWorker: true,
      }),
    ]
  }
  // Once for the worker's own request, without its body, and once for the page
  if (via === 'service-worker') {
    return [
      ...started,
      createEntry(finalUrl, {
        getContent: (callback: (content: string, encoding: string) => void) =>
          callback('', ''),
      }),
      createEntry(finalUrl, {
        bodySize: -1,
        _fetchedViaServiceWorker: true,
      }),
    ]
  }
  if (redirectTo) {
    const redirect = createEntry(urls[0], {
      ...empty,
      headers: [],
      status: 307,
      bodySize: 0,
    })
    return [...started, redirect, finished]
  }
  return [...started, finished]
}

export type DebuggerEvent = [method: string, params: object]

/** DevTools Protocol events for a WebSocket conversation */
export const toSocketEvents = (
  name: SocketName,
  requestId = `socket-${name}`
): DebuggerEvent[] => [
  [
    'Network.webSocketCreated',
    { requestId, url: `${ORIGIN.replace('http', 'ws')}/graphql` },
  ],
  [
    'Network.webSocketHandshakeResponseReceived',
    {
      requestId,
      response: {
        status: 101,
        headers: { upgrade: 'websocket' },
        requestHeaders: { Host: 'api.example.com' },
      },
    },
  ],
  ...sockets[name].frames.map(({ type, data }): DebuggerEvent => [
    type === 'send'
      ? 'Network.webSocketFrameSent'
      : 'Network.webSocketFrameReceived',
    { requestId, response: { payloadData: JSON.stringify(data) } },
  ]),
]

/** DevTools Protocol events for an EventSource */
export const toEventSourceEvents = (
  name: EventSourceName,
  requestId = `event-source-${name}`
): DebuggerEvent[] => [
  [
    'Network.requestWillBeSent',
    {
      requestId,
      request: {
        url: `${ORIGIN}/events/${name}`,
        method: 'GET',
        headers: { Accept: 'text/event-stream' },
      },
      type: 'EventSource',
    },
  ],
  [
    'Network.responseReceived',
    {
      requestId,
      response: {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      },
    },
  ],
  ...eventSources[name].map((message): DebuggerEvent => [
    'Network.eventSourceMessageReceived',
    { requestId, eventName: 'next', data: JSON.stringify(message) },
  ]),
]
