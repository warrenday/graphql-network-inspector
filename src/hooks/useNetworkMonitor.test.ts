import { act, renderHook } from '@testing-library/react'
import { installFakeChrome, type FakeChrome } from '@test/fakeChrome'
import { getScenario, scenarios, type ScenarioName } from '@test/scenarios'
import { useNetworkMonitor } from './useNetworkMonitor'

let fake: FakeChrome

/** Run the callback and let the monitor's async handlers settle */
const settle = (callback: () => void = () => {}) =>
  act(async () => {
    callback()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

const renderMonitor = async (
  options?: Parameters<typeof installFakeChrome>[0]
) => {
  fake = installFakeChrome(options)
  const hook = renderHook(() => useNetworkMonitor())
  await settle()
  const getRequests = () => hook.result.current[0]
  return {
    ...hook,
    getRequests,
    clear: (...args: Parameters<(typeof hook.result.current)[1]>) =>
      act(() => hook.result.current[1](...args)),
    getNames: () =>
      getRequests().map(
        ({ request }) => request.primaryOperation.operationName
      ),
  }
}

interface IExpectedRow {
  name?: string
  operation?: string
  status?: number
  /** When it is not simply what the server sent */
  body?: string | null
}

/** One row called after the scenario, unless it says otherwise */
const expectedRows: Record<ScenarioName, IExpectedRow | null> = {
  GetUser: {},
  UpdateProfile: { operation: 'mutation', status: 201 },
  NotFound: { status: 404 },
  ServerError: { status: 502 },
  GetUserWithErrors: {},
  PersistedThing: { operation: 'persisted' },
  Batch: { name: 'BatchOne' },
  TracedQuery: {},
  LongName: {
    name: 'AVeryLongOperationNameThatKeepsGoingBecauseSomeTeamsLoveDescriptiveNames',
  },
  Incremental: { body: '{"data":{"user":{"id":"1"}},"hasNext":true}' },
  IncrementalById: {
    body: '{"data":{"user":{"id":"1"}},"pending":[{"id":"0","path":["user"]}],"hasNext":true}',
  },
  Anonymous: { name: 'viewer' },
  Get: {},
  DocumentId: { operation: 'persisted' },
  HashInUrl: { operation: 'persisted' },
  RequestObject: {},
  ServiceWorker: {},
  ServiceWorkerMock: {},
  Compressed: {},
  Upload: { operation: 'mutation' },
  NonEnglish: {},
  NonEnglishBinary: {},
  EventStream: { body: '{"data":{"tick":1}}' },
  Large: {},
  Quotes: {},
  Redirected: {},
  HtmlError: { status: 503 },
  NetworkFailure: { status: 0, body: null },
  Pending: { status: -1, body: undefined },
  NotGraphql: null,
}

/** Fixed in phase 8, after which these fail until they are removed from here */
const brokenLive: ScenarioName[] = [
  'DocumentId',
  'HashInUrl',
  'RequestObject',
  'ServiceWorker',
  'ServiceWorkerMock',
  'Compressed',
  'NonEnglishBinary',
  'Redirected',
]
const brokenInHistory: ScenarioName[] = [
  'DocumentId',
  'HashInUrl',
  'ServiceWorker',
  'Compressed',
  'NonEnglishBinary',
  'Redirected',
]

const names = Object.keys(scenarios) as ScenarioName[]

const getExpected = (name: ScenarioName) => {
  const expected = expectedRows[name]
  if (!expected) return []
  const { response } = getScenario(name)
  return [
    {
      name,
      operation: 'query',
      status: 200,
      body: typeof response === 'string' ? undefined : response.body,
      ...expected,
    },
  ]
}

const testScenario = (name: ScenarioName, broken: ScenarioName[]) =>
  broken.includes(name) ? it.fails : it

describe('useNetworkMonitor', () => {
  describe('shows each kind of request once, with its response', () => {
    const summarise = (
      requests: ReturnType<typeof useNetworkMonitor>[0]
    ): unknown[] =>
      requests.map(({ request, response, status }) => ({
        name: request.primaryOperation.operationName,
        operation: request.primaryOperation.operation,
        status,
        body: response?.body,
      }))

    for (const name of names) {
      testScenario(name, brokenLive)(`${name}, live`, async () => {
        const { getRequests } = await renderMonitor()
        let request: ReturnType<FakeChrome['start']>
        await settle(() => {
          request = fake.start(name)
        })
        await settle(() => request.finish())

        expect(summarise(getRequests())).toEqual(getExpected(name))
      })

      testScenario(name, brokenInHistory)(`${name}, from history`, async () => {
        const { getRequests } = await renderMonitor({ history: [name] })

        // An unfinished request is not in the history yet
        expect(summarise(getRequests())).toEqual(
          name === 'Pending' ? [] : getExpected(name)
        )
      })
    }
  })

  it('shows a request while it waits, then completes the same one', async () => {
    const { getRequests } = await renderMonitor()

    let request: ReturnType<FakeChrome['start']>
    await settle(() => {
      request = fake.start('GetUser')
    })
    expect(getRequests()).toHaveLength(1)
    const [pending] = getRequests()
    expect(pending).toMatchObject({
      status: -1,
      url: 'https://api.example.com/graphql',
      method: 'POST',
    })
    expect(pending.request.headers).toContainEqual({
      name: 'content-type',
      value: 'application/json',
    })
    expect(pending.response).toBeUndefined()

    await settle(() => request.finish())
    expect(getRequests()).toHaveLength(1)
    expect(getRequests()[0]).toMatchObject({
      id: pending.id,
      status: 200,
      time: 42.5,
      response: { bodySize: 694 },
    })
    expect(getRequests()[0].response?.headers).toContainEqual({
      name: 'cache-control',
      value: 'no-store',
    })
  })

  it('gives each request its own response when they finish out of order', async () => {
    const { getRequests } = await renderMonitor()

    const started: ReturnType<FakeChrome['start']>[] = []
    await settle(() => {
      started.push(fake.start('GetUser'), fake.start('UpdateProfile'))
    })
    await settle(() => started[1].finish())
    expect(getRequests().map(({ status }) => status)).toEqual([-1, 201])

    await settle(() => started[0].finish())
    expect(getRequests().map(({ status }) => status)).toEqual([200, 201])
  })

  it('captures every request when many start at once', async () => {
    const { getRequests } = await renderMonitor()

    await settle(() => {
      for (let i = 0; i < 20; i++) fake.start('GetUser')
    })

    expect(getRequests()).toHaveLength(20)
  })

  it('clears everything, or only the pending requests', async () => {
    const { clear, getNames } = await renderMonitor()

    await settle(() => {
      fake.start('GetUser').finish()
    })
    await settle(() => {
      fake.start('GetUser').finish()
      fake.start('Pending')
    })
    await settle()
    expect(getNames()).toContain('Pending')

    clear({ clearPending: true, clearAll: false })
    expect(getNames()).not.toContain('Pending')

    clear()
    expect(getNames()).toEqual([])
  })

  it('ignores a response that arrives after unmounting', async () => {
    const { getRequests, unmount } = await renderMonitor()
    let request: ReturnType<FakeChrome['start']>
    await settle(() => {
      request = fake.start('GetUser')
    })

    unmount()
    await settle(() => request.finish())

    expect(getRequests()[0].response).toBeUndefined()
    expect(fake.countListeners()).toBe(0)
  })
})
