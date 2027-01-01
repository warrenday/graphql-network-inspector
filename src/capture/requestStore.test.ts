import { installFakeChrome } from '@test/fakeChrome'
import { createCapturePlatform, type IFinishedRequest } from './platform'
import { createRequestStore } from './requestStore'

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

const startStore = async (
  options?: Parameters<typeof installFakeChrome>[0]
) => {
  const fake = installFakeChrome(options)
  const platform = createCapturePlatform()
  const store = createRequestStore(platform)
  const stop = store.start()
  await settle()
  const onUpdate = vi.fn()
  store.subscribe(onUpdate)
  return { fake, platform, store, stop, onUpdate }
}

describe('createRequestStore', () => {
  it('says nothing about requests that are not GraphQL', async () => {
    const { fake, store, stop, onUpdate } = await startStore()
    const before = store.getSnapshot()

    fake.start('NotGraphql').finish()
    await settle()

    expect(onUpdate).not.toHaveBeenCalled()
    expect(store.getSnapshot()).toBe(before)
    stop()
  })

  it('updates once when a request starts and once when it finishes', async () => {
    const { fake, stop, onUpdate } = await startStore()

    const request = fake.start('GetUser')
    await settle()
    expect(onUpdate).toHaveBeenCalledTimes(1)

    request.finish()
    await settle()
    expect(onUpdate).toHaveBeenCalledTimes(2)
    stop()
  })

  it('shows a GET request whose path has a dot in it', async () => {
    const { fake, store, stop } = await startStore()
    const details = {
      requestId: '1',
      tabId: 1,
      method: 'GET',
      url: 'https://api.example.com/v1.0/graphql?query={user}',
    }

    fake.emit(['onBeforeRequest', details as never])
    fake.emit(['onBeforeSendHeaders', details as never])
    await settle()

    expect(store.getSnapshot()).toHaveLength(1)
    stop()
  })

  it('does not bring back a request cleared before its response was read', async () => {
    installFakeChrome()
    const platform = createCapturePlatform()
    let finish: (request: IFinishedRequest) => void = () => {}
    let respond: (body: string) => void = () => {}
    const request = {
      startedAt: 0,
      url: 'https://api.example.com/graphql?query={user}',
      method: 'GET',
      headers: [],
    }
    const store = createRequestStore({
      ...platform,
      requests: {
        subscribe: ({ onStarted, onHeaders }) => {
          onStarted({ id: '1', ...request })
          onHeaders('1', [])
          return () => {}
        },
      },
      responses: {
        getHistory: () => new Promise(() => {}),
        subscribe: (onFinished) => {
          finish = onFinished
          return () => {}
        },
      },
    })
    store.start()
    await settle()
    expect(store.getSnapshot()).toHaveLength(1)

    finish({
      ...request,
      headersSize: 0,
      status: 200,
      time: 1,
      response: { headers: [], headersSize: 0, bodySize: 0 },
      getResponseBody: () => new Promise((resolve) => (respond = resolve)),
    })
    await settle()
    store.clear()
    respond('{}')
    await settle()

    expect(store.getSnapshot()).toEqual([])
  })
})
