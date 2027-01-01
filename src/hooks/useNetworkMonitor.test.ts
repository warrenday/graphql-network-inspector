import type { Mock } from 'vitest'
import { act, renderHook } from '@testing-library/react-hooks'
import { chromeProvider } from '@/services/chromeProvider'
import { mockChrome } from '@/mocks/mock-chrome'
import { useNetworkMonitor } from './useNetworkMonitor'

vi.mock('@/services/chromeProvider')

const URL = 'https://api.example.com/graphql'
const HEADERS = [{ name: 'content-type', value: 'application/json' }]

const createEvent = <T>() => {
  const listeners = new Set<(details: T) => void>()
  return {
    addListener: (cb: (details: T) => void) => listeners.add(cb),
    removeListener: (cb: (details: T) => void) => listeners.delete(cb),
    emit: (details: T) => listeners.forEach((cb) => cb(details)),
    listenerCount: () => listeners.size,
  }
}

type GetContent = (cb: (content: string, encoding: string) => void) => void

/** Install a fake chrome whose network events are fired by the test */
const setup = (harEntries: unknown[] = []) => {
  const events = {
    beforeRequest: createEvent<any>(),
    beforeSendHeaders: createEvent<any>(),
    requestFinished: createEvent<any>(),
  }

  ;(chromeProvider as Mock).mockReturnValue({
    ...mockChrome,
    devtools: {
      ...mockChrome.devtools,
      network: {
        getHAR: (cb: (log: unknown) => void) => cb({ entries: harEntries }),
        onRequestFinished: events.requestFinished,
        onNavigated: createEvent(),
      },
    },
    webRequest: {
      onBeforeRequest: events.beforeRequest,
      onBeforeSendHeaders: events.beforeSendHeaders,
    },
  })

  return events
}

const createBody = (name: string) =>
  JSON.stringify({ query: `query ${name} { field }`, operationName: name })

const createWebRequest = (requestId: string, body: string) => ({
  requestId,
  url: URL,
  method: 'POST',
  requestBody: { raw: [{ bytes: new TextEncoder().encode(body) }] },
})

const createNetworkRequest = (
  body: string,
  responseBody: string,
  getContent: GetContent = (cb) => cb(responseBody, '')
) => ({
  time: 42,
  request: {
    url: URL,
    method: 'POST',
    headers: HEADERS,
    headersSize: 10,
    postData: { mimeType: 'application/json', text: body },
  },
  response: { status: 200, headers: HEADERS, headersSize: 10, bodySize: 20 },
  getContent,
})

/** Run the callback and let the monitor's async handlers settle */
const settle = (callback: () => void = () => {}) =>
  act(async () => {
    callback()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

const renderMonitor = async () => {
  const hook = renderHook(() => useNetworkMonitor())
  await settle()
  return {
    ...hook,
    names: () =>
      hook.result.current[0].map(
        ({ request }) => request.primaryOperation.operationName
      ),
  }
}

describe('useNetworkMonitor', () => {
  it('builds a request up from the live events', async () => {
    const events = setup()
    const { result } = await renderMonitor()
    const body = createBody('GetUser')
    const webRequest = createWebRequest('1', body)

    await settle(() => events.beforeRequest.emit(webRequest))
    expect(result.current[0]).toHaveLength(0)

    await settle(() =>
      events.beforeSendHeaders.emit({ ...webRequest, requestHeaders: HEADERS })
    )
    expect(result.current[0]).toHaveLength(1)
    expect(result.current[0][0]).toMatchObject({
      id: '1',
      status: -1,
      url: URL,
      method: 'POST',
      request: {
        primaryOperation: { operationName: 'GetUser', operation: 'query' },
        headers: HEADERS,
      },
    })
    expect(result.current[0][0].response).toBeUndefined()

    await settle(() =>
      events.requestFinished.emit(createNetworkRequest(body, '{"data":1}'))
    )
    expect(result.current[0]).toHaveLength(1)
    expect(result.current[0][0]).toMatchObject({
      id: '1',
      status: 200,
      time: 42,
      response: { body: '{"data":1}', headers: HEADERS, bodySize: 20 },
    })
  })

  it('gives each request its own response when they finish out of order', async () => {
    const events = setup()
    const { result, names } = await renderMonitor()
    const bodies = [createBody('First'), createBody('Second')]
    const webRequests = bodies.map((body, i) =>
      createWebRequest(String(i), body)
    )

    await settle(() => {
      webRequests.forEach(events.beforeRequest.emit)
      webRequests
        .slice()
        .reverse()
        .forEach((request) =>
          events.beforeSendHeaders.emit({ ...request, requestHeaders: HEADERS })
        )
    })
    await settle(() =>
      events.requestFinished.emit(createNetworkRequest(bodies[1], '"second"'))
    )
    expect(result.current[0][0].response).toBeUndefined()

    await settle(() =>
      events.requestFinished.emit(createNetworkRequest(bodies[0], '"first"'))
    )
    expect(names()).toEqual(['First', 'Second'])
    expect(result.current[0].map(({ response }) => response?.body)).toEqual([
      '"first"',
      '"second"',
    ])
  })

  it('captures every request when many start at once', async () => {
    const events = setup()
    const { names } = await renderMonitor()
    const expected = Array.from({ length: 20 }, (_, i) => `Query${i}`)

    await settle(() => {
      expected.forEach((name, i) => {
        const webRequest = createWebRequest(String(i), createBody(name))
        events.beforeRequest.emit(webRequest)
        events.beforeSendHeaders.emit({
          ...webRequest,
          requestHeaders: HEADERS,
        })
      })
    })

    expect(names()).toEqual(expected)
  })

  it('ignores requests that are not graphql', async () => {
    const events = setup()
    const { result } = await renderMonitor()
    const body = JSON.stringify({ hello: 'world' })
    const webRequest = createWebRequest('1', body)

    await settle(() => events.beforeRequest.emit(webRequest))
    await settle(() =>
      events.beforeSendHeaders.emit({ ...webRequest, requestHeaders: HEADERS })
    )
    await settle(() =>
      events.requestFinished.emit(createNetworkRequest(body, '{}'))
    )

    expect(result.current[0]).toHaveLength(0)
  })

  it('loads requests made before the panel was opened', async () => {
    setup([createNetworkRequest(createBody('Historic'), '{"data":1}')])
    const { result, names } = await renderMonitor()

    expect(names()).toEqual(['Historic'])
    expect(result.current[0][0].response?.body).toBe('{"data":1}')
  })

  it('clears everything, or only the pending requests', async () => {
    const events = setup()
    const { result, names } = await renderMonitor()
    const bodies = [createBody('Finished'), createBody('Pending')]

    await settle(() => {
      bodies.forEach((body, i) => {
        const webRequest = createWebRequest(String(i), body)
        events.beforeRequest.emit(webRequest)
        events.beforeSendHeaders.emit({
          ...webRequest,
          requestHeaders: HEADERS,
        })
      })
    })
    await settle(() =>
      events.requestFinished.emit(createNetworkRequest(bodies[0], '{}'))
    )
    expect(names()).toEqual(['Finished', 'Pending'])

    act(() => result.current[1]({ clearPending: true, clearAll: false }))
    expect(names()).toEqual(['Finished'])

    act(() => result.current[1]())
    expect(names()).toEqual([])
  })

  it('stops listening and ignores late responses once unmounted', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const events = setup()
    const { result, unmount } = await renderMonitor()
    const body = createBody('GetUser')
    const webRequest = createWebRequest('1', body)
    let respond: () => void = () => {
      throw new Error('getContent was not called')
    }

    await settle(() => events.beforeRequest.emit(webRequest))
    await settle(() =>
      events.beforeSendHeaders.emit({ ...webRequest, requestHeaders: HEADERS })
    )
    await settle(() =>
      events.requestFinished.emit(
        createNetworkRequest(body, '', (cb) => {
          respond = () => cb('{}', '')
        })
      )
    )

    unmount()
    await settle(() => respond())

    expect(result.current[0][0].response).toBeUndefined()
    expect(events.beforeRequest.listenerCount()).toBe(0)
    expect(events.beforeSendHeaders.listenerCount()).toBe(0)
    expect(events.requestFinished.listenerCount()).toBe(0)
    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })
})
