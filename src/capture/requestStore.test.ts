import { installFakeChrome } from '@test/fakeChrome'
import {
  createCapturePlatform,
  type ICapturePlatform,
  type IFinishedRequest,
} from './platform'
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
      isFromServiceWorker: false,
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

/** Browser events by hand, to decide exactly when and in which order */
const createManualStore = (history: IFinishedRequest[] = []) => {
  type Handlers = Parameters<
    NonNullable<ICapturePlatform['requests']>['subscribe']
  >[0]
  let handlers: Handlers
  let onFinished: (request: IFinishedRequest) => void
  let sendHistory: () => void
  let count = 0
  const url = 'https://api.example.com/graphql'
  const body = '{"query":"query GetUser { a }"}'

  const createFinished = (
    startedAt: number,
    time: number,
    { text = '', ...rest }: Partial<IFinishedRequest> & { text?: string } = {}
  ): IFinishedRequest => ({
    url,
    method: 'POST',
    headers: [],
    headersSize: 0,
    body,
    startedAt,
    time,
    status: 200,
    isFromServiceWorker: false,
    response: { headers: [], headersSize: 0, bodySize: text.length },
    getResponseBody: async () => text,
    ...rest,
  })

  const store = createRequestStore({
    requests: {
      subscribe: (value) => {
        handlers = value
        return () => {}
      },
    },
    responses: {
      subscribe: (value) => {
        onFinished = value
        return () => {}
      },
      getHistory: () =>
        new Promise((resolve) => {
          sendHistory = () => resolve(history)
        }),
    },
    connections: null,
    onNavigated: () => () => {},
  })
  store.start()

  return {
    store,
    createFinished,
    start: (startedAt: number) => {
      const id = String(++count)
      const bytes = new TextEncoder().encode(body)
      handlers.onStarted({ id, startedAt, url, method: 'POST', body: bytes })
      handlers.onHeaders(id, [])
    },
    finish: (...args: Parameters<typeof createFinished>) =>
      onFinished(createFinished(...args)),
    sendHistory: () => sendHistory(),
    getRows: async () => {
      await settle()
      return store
        .getSnapshot()
        .map(({ startedAt, response }) => [startedAt, response?.body])
    },
  }
}

describe('matching the start and the end of a request', () => {
  it('goes by the nearest time when requests are the same', async () => {
    const { start, finish, getRows } = createManualStore()

    start(100)
    start(110)
    start(120)
    finish(120, 5, { text: 'third' })
    finish(100, 50, { text: 'first' })
    finish(110, 60, { text: 'second' })

    expect(await getRows()).toEqual([
      [100, 'first'],
      [110, 'second'],
      [120, 'third'],
    ])
  })

  it('leaves the others pending when only the nearest has finished', async () => {
    const { start, finish, getRows } = createManualStore()

    start(100)
    start(200)
    finish(200, 5, { text: 'second' })

    expect(await getRows()).toEqual([
      [100, undefined],
      [200, 'second'],
    ])
  })

  it('shows one row when the end is reported first', async () => {
    const { start, finish, getRows } = createManualStore()

    finish(100, 1, { text: 'quick' })
    await settle()
    start(100.4)

    expect(await getRows()).toEqual([[100, 'quick']])
  })

  it('keeps a request apart from an earlier one that was the same', async () => {
    const { start, finish, getRows } = createManualStore()

    start(100)
    finish(100, 1, { text: 'first' })
    await settle()
    start(200)

    expect(await getRows()).toEqual([
      [100, 'first'],
      [200, undefined],
    ])
  })

  it.each([
    ['its own request first', false],
    ['the page first', true],
  ])(
    'joins what a service worker passes on, reported with %s',
    async (_, isPageFirst) => {
      const { finish, getRows, store } = createManualStore()
      const events = [100, 105].flatMap((startedAt) => {
        const text = `from ${startedAt}`
        const events = [
          () =>
            finish(startedAt + 1, 2, {
              response: { headers: [], headersSize: 0, bodySize: 50 },
            }),
          () =>
            finish(startedAt, 4, {
              text,
              isFromServiceWorker: true,
              response: { headers: [], headersSize: 0, bodySize: 0 },
            }),
        ]
        return isPageFirst ? events.reverse() : events
      })

      events.forEach((event) => event())

      expect(await getRows()).toEqual([
        [100, 'from 100'],
        [105, 'from 105'],
      ])
      expect(store.getSnapshot()[0].response?.bodySize).toBe(50)
    }
  )

  it('does not bring back a request that started before clearing', async () => {
    const { store, start, finish, getRows } = createManualStore()
    start(100)
    await settle()

    store.clear({ before: 150 })
    finish(100, 80)
    finish(160, 5, { text: 'new' })

    expect(await getRows()).toEqual([[160, 'new']])
  })

  it('leaves the requests of a new page alone when it clears the old', async () => {
    const { store, start, getRows } = createManualStore()
    start(100)
    start(200)
    await settle()

    store.clear({ before: 150, keepFinished: true })

    expect(await getRows()).toEqual([[200, undefined]])
  })

  it('updates a request that was unfinished in the history, once', async () => {
    const history: IFinishedRequest[] = []
    const { createFinished, finish, sendHistory, getRows } =
      createManualStore(history)
    history.push(createFinished(100, 0, { status: 0 }))
    sendHistory()
    expect(await getRows()).toEqual([[100, '']])

    finish(100, 5, { text: 'whole' })
    finish(100, 5, { text: 'another' })

    expect(await getRows()).toEqual([
      [100, 'whole'],
      [100, 'another'],
    ])
  })

  it('adds the history to what has already been captured', async () => {
    const history: IFinishedRequest[] = []
    const { createFinished, start, finish, sendHistory, getRows } =
      createManualStore(history)
    history.push(
      createFinished(50, 5, { text: 'old' }),
      createFinished(50, 5, { text: 'old, again' }),
      createFinished(100, 5, { text: 'in both' })
    )

    finish(100, 5, { text: 'in both' })
    start(200)
    await settle()
    sendHistory()

    expect(await getRows()).toEqual([
      [50, 'old'],
      [50, 'old, again'],
      [100, 'in both'],
      [200, undefined],
    ])
  })
})
