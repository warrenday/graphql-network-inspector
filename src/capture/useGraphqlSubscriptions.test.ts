import { act, renderHook } from '@testing-library/react'
import {
  getInstalledFake,
  installFakeChrome,
  type FakeChrome,
} from '@test/fakeChrome'
import type { SocketName } from '@test/scenarios'
import { createCapturePlatform } from './platform'
import { useGraphqlSubscriptions } from './useGraphqlSubscriptions'

const getFake = () => getInstalledFake() as FakeChrome

const renderSubscriptions = (options = {}) => {
  const platform = createCapturePlatform()
  const hook = renderHook(
    (props) => useGraphqlSubscriptions(platform, props),
    { initialProps: { isEnabled: true, urlFilter: '', ...options } }
  )
  return { ...hook, getRequests: () => hook.result.current[0] }
}

const openSocket = (name: SocketName) => act(() => getFake().openSocket(name))

const socket = { requestId: 'socket-Ticks' }

const receiveTick = (source?: { tabId: number }) =>
  getFake().emitDebuggerEvent(
    'Network.webSocketFrameReceived',
    {
      ...socket,
      response: { payloadData: '{"type":"next","payload":{"data":{}}}' },
    },
    source
  )

describe('useGraphqlSubscriptions', () => {
  it('captures a WebSocket with its messages and headers', () => {
    const { getRequests } = renderSubscriptions()

    openSocket('Ticks')

    expect(getRequests()).toMatchObject([
      {
        status: 101,
        url: 'wss://api.example.com/graphql',
        method: 'WS',
        request: { headers: [{ name: 'Host', value: 'api.example.com' }] },
        response: { headers: [{ name: 'upgrade', value: 'websocket' }] },
      },
    ])
    const { messages } = getRequests()[0]
    expect(messages.map(({ type }) => type)).toEqual([
      'send',
      ...Array(4).fill('receive'),
    ])
    expect(messages[1].payload).toEqual({
      data: { tick: { id: 0, value: 'value 0' } },
    })
  })

  it('unpacks the messages of a Rails ActionCable channel', () => {
    const { getRequests } = renderSubscriptions()

    openSocket('Rails')

    const identifier = { channel: 'GraphqlChannel', channelId: '1932245fcc6' }
    expect(getRequests()[0].messages).toMatchObject([
      {
        type: 'send',
        message: {
          command: 'message',
          identifier,
          data: { operationName: 'OnReview', action: 'execute' },
        },
      },
      {
        type: 'receive',
        message: {
          identifier,
          data: { result: { data: { reviewAdded: { stars: 4 } } } },
        },
      },
    ])
  })

  // The app only knows the other mode. Fixed in phase 8
  it.fails('captures an EventSource with one subscription', () => {
    const { getRequests } = renderSubscriptions()

    act(() => getFake().openEventSource('Distinct'))

    expect(getRequests()[0].messages).toHaveLength(2)
  })

  it('captures an EventSource shared by all subscriptions', () => {
    const { getRequests } = renderSubscriptions()

    act(() => getFake().openEventSource('Single'))

    expect(getRequests()).toMatchObject([
      {
        url: 'https://api.example.com/events/Single',
        method: 'GET',
        status: 200,
      },
    ])
    expect(getRequests()[0].messages).toHaveLength(2)
  })

  it('ignores messages that are not GraphQL', () => {
    const { getRequests } = renderSubscriptions()

    const send = (payload: object) =>
      getFake().emitDebuggerEvent('Network.webSocketFrameSent', {
        requestId: 'socket',
        response: { payloadData: JSON.stringify({ payload }) },
      })
    act(() => {
      getFake().emitDebuggerEvent('Network.webSocketCreated', {
        requestId: 'socket',
        url: 'wss://api.example.com/chat',
      })
      send({ query: 'invalid query' })
    })
    expect(getRequests()).toEqual([])

    act(() => send({ query: 'query Users { id }' }))
    expect(getRequests()[0].messages).toHaveLength(1)
  })

  it('only shows connections whose URL matches the filter', () => {
    const { getRequests, rerender } = renderSubscriptions({
      urlFilter: 'events',
    })

    act(() => {
      getFake().openSocket('Ticks')
      getFake().openEventSource('Single')
    })

    expect(getRequests().map(({ url }) => url)).toEqual([
      'https://api.example.com/events/Single',
    ])

    rerender({ isEnabled: true, urlFilter: '' })
    expect(getRequests()).toHaveLength(2)
  })

  it('clears everything', () => {
    const { result, getRequests } = renderSubscriptions()
    openSocket('Ticks')

    act(() => result.current[1]())
    expect(getRequests()).toEqual([])

    // The connection is still open, and is not announced again
    act(() => receiveTick())
    expect(getRequests()[0].messages).toHaveLength(1)

    act(() => {
      getFake().emitDebuggerEvent('Network.webSocketClosed', socket)
      result.current[1]()
      receiveTick()
    })
    expect(getRequests()).toEqual([])
  })

  it('keeps finished connections when asked to', () => {
    const { result, getRequests } = renderSubscriptions()
    openSocket('Ticks')

    act(() => result.current[1]({ keepFinished: true }))

    expect(getRequests()).toHaveLength(1)
  })

  it('ignores other tabs that are being inspected', () => {
    const { getRequests } = renderSubscriptions()

    act(() => {
      getFake().openSocket('Ticks')
      receiveTick({ tabId: 2 })
    })

    expect(getRequests()[0].messages).toHaveLength(5)
  })

  it('attaches the debugger only while enabled', () => {
    const { rerender } = renderSubscriptions({ isEnabled: false })
    expect(getFake().isDebuggerAttached()).toBe(false)

    rerender({ isEnabled: true, urlFilter: '' })
    expect(getFake().isDebuggerAttached()).toBe(true)

    rerender({ isEnabled: false, urlFilter: '' })
    expect(getFake().isDebuggerAttached()).toBe(false)
  })

  it('does not detach a debugger that was already taken away', () => {
    const { unmount } = renderSubscriptions()
    const detach = vi.spyOn(getFake().chrome.debugger, 'detach')

    act(() => getFake().detachDebugger())
    unmount()

    expect(detach).not.toHaveBeenCalled()
  })

  it('warns when the debugger cannot attach', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    installFakeChrome({ attachError: 'Another debugger is attached' })

    renderSubscriptions()

    expect(warn).toHaveBeenCalledWith(
      'Debugger attach failed:',
      'Another debugger is attached'
    )
  })
})
