/**
 * Every kind of exchange the inspector has to cope with, each described once
 * and only as it appears on the wire. What each browser API reports for it is
 * worked out in browserEvents.ts.
 *
 * Used by unit tests, screenshots, the dev tab and the test server, so this
 * file cannot import from Node, the DOM or the app.
 */
type Body = string | Uint8Array<ArrayBuffer>

export interface IScenario {
  method?: string
  path?: string
  headers?: Record<string, string>
  body?: Body
  /** The same body before it was compressed */
  decompressedBody?: string
  /** Sent as FormData instead of a body */
  form?: [name: string, value: string | { filename: string; content: string }][]
  /** How the page sends it. Browsers report less for some of these */
  via?: 'request-object' | 'service-worker' | 'service-worker-mock'
  /** The server first answers with a redirect to this path */
  redirectTo?: string
  /** 'fails' drops the connection and 'hangs' never ends */
  response: IScenarioResponse | 'fails' | 'hangs'
}

export interface IScenarioResponse {
  status?: number
  headers?: Record<string, string>
  body: string
  /** Milliseconds reported as the duration */
  time?: number
}

const createQuery = (
  operationName: string,
  variables: object = {},
  operation = 'query'
) => ({
  query: `${operation} ${operationName}($id: ID!, $first: Int) { node(id: $id) { id ... on User { name email posts(first: $first) { edges { node { id title } } } } } }`,
  operationName,
  variables,
})

const post = (
  body: object,
  response: object | IScenario['response'] = { data: { ok: true } },
  rest: Partial<IScenario> & Omit<IScenarioResponse, 'body' | 'headers'> = {}
): IScenario => {
  const { status, time, ...scenario } = rest
  return {
    body: JSON.stringify(body),
    response:
      typeof response === 'string'
        ? response
        : { status, time, body: JSON.stringify(response) },
    ...scenario,
  }
}

const createMultipart = (boundary: string, parts: object[]) =>
  [
    '',
    ...parts.flatMap((part) => [
      `--${boundary}`,
      'content-type: application/json',
      '',
      JSON.stringify(part),
    ]),
    `--${boundary}--`,
    '',
  ].join('\r\n')

const createDefer = (name: string, parts: object[]): IScenario => ({
  body: JSON.stringify(createQuery(name, { id: '1' })),
  response: {
    headers: { 'content-type': 'multipart/mixed; boundary="-"' },
    body: createMultipart('-', parts),
  },
})

const user = {
  node: {
    id: 'u_1',
    name: 'Ann Example',
    email: 'ann@example.com',
    active: true,
    score: 4.2,
    manager: null,
    posts: {
      edges: Array.from({ length: 12 }, (_, i) => ({
        node: { id: `p_${i}`, title: `Post number ${i}` },
      })),
    },
  },
}

const tracing = {
  version: 1,
  startTime: '2026-01-01T00:00:00Z',
  endTime: '2026-01-01T00:00:01Z',
  duration: 100_000_000,
  execution: {
    resolvers: Array.from({ length: 30 }, (_, i) => ({
      path: ['node', 'posts', i, 'title'],
      parentType: 'Post',
      fieldName: 'title',
      returnType: 'String',
      startOffset: i * 3_300_000,
      duration: (30 - i) * 600_000 + 100_000,
    })),
  },
}

const COMPRESSED_QUERY =
  '{"query":"query Compressed { ok }","operationName":"Compressed"}'
const GZIPPED_QUERY =
  'H4sIAAAAAAAAE6tWKixNLapUsoLQCs75uQVFqcXFqSkK1Qr52Qq1SjpK+QWpRYklmfl5fom5qUpWSgg1SrUAAwZDk0AAAAA='

const decodeBase64 = (text: string) =>
  Uint8Array.from(atob(text), (character) => character.charCodeAt(0))

export const scenarios = {
  GetUser: post(createQuery('GetUser', { id: 'u_1', first: 10 }), {
    data: user,
  }),
  UpdateProfile: post(
    createQuery('UpdateProfile', { id: 'u_1' }, 'mutation'),
    { data: { ok: true } },
    { status: 201, time: 1234 }
  ),
  NotFound: post(
    createQuery('NotFound', { id: '1' }),
    { error: 'nope' },
    { status: 404 }
  ),
  ServerError: post(
    createQuery('ServerError', { id: '1' }),
    { errors: [{ message: 'Internal server error' }] },
    { status: 502, time: 30_123 }
  ),
  GetUserWithErrors: post(createQuery('GetUserWithErrors', { id: 'u_2' }), {
    data: null,
    errors: Array.from({ length: 12 }, (_, i) => ({
      message: `Field error ${i}`,
    })),
  }),
  PersistedThing: post(
    {
      operationName: 'PersistedThing',
      variables: { a: 1 },
      extensions: {
        persistedQuery: { version: 1, sha256Hash: 'ecf4edb46db40b51' },
      },
    },
    { data: { a: 1 } }
  ),
  Batch: post(
    [
      createQuery('BatchOne', { id: '1' }),
      createQuery('BatchTwo', { id: '2' }),
    ],
    [{ data: { a: 1 } }, { data: null, errors: [{ message: 'second failed' }] }]
  ),
  TracedQuery: post(createQuery('TracedQuery', { id: '1' }), {
    data: user,
    extensions: { tracing },
  }),
  LongName: post(
    createQuery(
      'AVeryLongOperationNameThatKeepsGoingBecauseSomeTeamsLoveDescriptiveNames'
    ),
    { data: { a: 1 } },
    {
      path: '/some/very/long/path/to/graphql?tenant=1234567890&region=eu-west-1',
    }
  ),
  Incremental: createDefer('Incremental', [
    { data: { user: { id: '1' } }, hasNext: true },
    {
      incremental: [{ data: { name: 'Ann' }, path: ['user'] }],
      hasNext: false,
    },
  ]),
  /** The @defer format graphql-js 17 uses, which refers to parts by id */
  IncrementalById: createDefer('IncrementalById', [
    {
      data: { user: { id: '1' } },
      pending: [{ id: '0', path: ['user'] }],
      hasNext: true,
    },
    {
      incremental: [{ id: '0', data: { name: 'Ann' } }],
      completed: [{ id: '0' }],
      hasNext: false,
    },
  ]),
  Anonymous: post({ query: '{ viewer { id } }' }),
  Get: {
    method: 'GET',
    path: `/graphql?${new URLSearchParams({
      query: 'query Get { ok }',
      operationName: 'Get',
      variables: '{"a":1}',
    })}`,
    response: { body: '{"data":{"ok":true}}' },
  },
  /** Persisted, with the id in the body, as Relay sends it */
  DocumentId: post({
    documentId: 'app~1',
    operationName: 'DocumentId',
    variables: { a: 1 },
  }),
  /** Persisted, with the id in the address */
  HashInUrl: {
    method: 'GET',
    path: '/graphql/3f2a9c1e/HashInUrl?variables=%7B%22a%22%3A1%7D',
    response: { body: '{"data":{"ok":true}}' },
  },
  /** Sent as a cloned Request, as ky does, which hides the body */
  RequestObject: post(createQuery('RequestObject'), undefined, {
    via: 'request-object',
  }),
  ServiceWorker: post(createQuery('ServiceWorker'), undefined, {
    via: 'service-worker',
  }),
  /** A service worker answers without using the network, as MSW does */
  ServiceWorkerMock: post(createQuery('ServiceWorkerMock'), undefined, {
    via: 'service-worker-mock',
  }),
  Compressed: {
    headers: { 'content-encoding': 'gzip' },
    body: decodeBase64(GZIPPED_QUERY),
    decompressedBody: COMPRESSED_QUERY,
    response: { body: '{"data":{"ok":true}}' },
  },
  Upload: {
    form: [
      [
        'operations',
        '{"query":"mutation Upload($file: Upload!) { upload(file: $file) }","operationName":"Upload","variables":{"file":null}}',
      ],
      ['map', '{"0":["variables.file"]}'],
      ['0', { filename: 'a.txt', content: 'file contents' }],
    ],
    response: { body: '{"data":{"upload":true}}' },
  },
  NonEnglish: post(createQuery('NonEnglish', { name: 'Zoë 日本 🚀' }), {
    data: { name: 'Zoë 日本 🚀' },
  }),
  /** The type hides that this is text, so Chrome hands it over as base64 */
  NonEnglishBinary: {
    body: JSON.stringify(createQuery('NonEnglishBinary')),
    response: {
      headers: { 'content-type': 'application/octet-stream' },
      body: '{"data":{"name":"Zoë 日本 🚀"}}',
    },
  },
  /** An event stream that answers an ordinary fetch */
  EventStream: {
    body: JSON.stringify(createQuery('EventStream')),
    response: {
      headers: { 'content-type': 'text/event-stream' },
      body: 'event: next\ndata: {"data":{"tick":1}}\n\nevent: next\ndata: {"data":{"tick":2}}\n\nevent: complete\ndata:\n\n',
    },
  },
  /** About 2 MB. A list, because one long text is far less work to show */
  Large: post(createQuery('Large'), {
    data: {
      users: Array.from({ length: 30_000 }, (_, index) => ({
        id: `user-${index}`,
        name: `User number ${index}`,
        isActive: true,
      })),
    },
  }),
  Quotes: post(createQuery('Quotes', { name: `it's "quoted" \\ $HOME` })),
  Redirected: post(createQuery('Redirected'), undefined, {
    redirectTo: '/graphql/v2',
  }),
  /** An error page from a proxy in front of the server */
  HtmlError: {
    body: JSON.stringify(createQuery('HtmlError')),
    response: {
      status: 503,
      headers: { 'content-type': 'text/html' },
      body: '<html><body>Service unavailable</body></html>',
    },
  },
  NetworkFailure: post(createQuery('NetworkFailure'), 'fails'),
  Pending: post(createQuery('Pending'), 'hangs'),
  NotGraphql: post({ hello: 'world' }, undefined, { path: '/api/other' }),
} satisfies Record<string, IScenario>

export type ScenarioName = keyof typeof scenarios

export const getScenario = (name: ScenarioName): IScenario => scenarios[name]

/** The variety shown in the dev tab and in screenshots */
export const displayScenarios: ScenarioName[] = [
  'GetUser',
  'UpdateProfile',
  'NotFound',
  'ServerError',
  'GetUserWithErrors',
  'PersistedThing',
  'Batch',
  'TracedQuery',
  'LongName',
  'Incremental',
]

interface IFrame {
  type: 'send' | 'receive'
  data: object
}

export interface ISocketScenario {
  protocol?: string
  frames: IFrame[]
}

const createTick = (id: string, value: number): IFrame => ({
  type: 'receive',
  data: {
    id,
    type: 'next',
    payload: { data: { tick: { id: value, value: `value ${value}` } } },
  },
})

const createSubscribe = (id: string, name: string): IFrame => ({
  type: 'send',
  data: {
    id,
    type: 'subscribe',
    payload: { query: `subscription ${name} { tick { id value } }` },
  },
})

const RAILS_IDENTIFIER =
  '{"channel":"GraphqlChannel","channelId":"1932245fcc6"}'

/** Conversations over a WebSocket */
export const sockets = {
  Ticks: {
    protocol: 'graphql-transport-ws',
    frames: [
      createSubscribe('1', 'OnTick'),
      ...[0, 1, 2, 3].map((value) => createTick('1', value)),
    ],
  },
  TwoSubscriptions: {
    protocol: 'graphql-transport-ws',
    frames: [
      createSubscribe('1', 'First'),
      createTick('1', 0),
      createSubscribe('2', 'Second'),
      createTick('2', 100),
      createTick('1', 1),
    ],
  },
  Rails: {
    protocol: 'actioncable-v1-json',
    frames: [
      {
        type: 'send',
        data: {
          command: 'message',
          identifier: RAILS_IDENTIFIER,
          data: JSON.stringify({
            query: 'subscription OnReview { reviewAdded { stars } }',
            variables: {},
            operationName: 'OnReview',
            action: 'execute',
          }),
        },
      },
      {
        type: 'receive',
        data: {
          identifier: RAILS_IDENTIFIER,
          message: {
            result: { data: { reviewAdded: { stars: 4 } } },
            more: true,
          },
        },
      },
    ],
  },
} satisfies Record<string, ISocketScenario>

export type SocketName = keyof typeof sockets

/** Messages received by an EventSource, in the two modes of graphql-sse */
export const eventSources = {
  /** A connection for each subscription */
  Distinct: [0, 1].map((id) => ({ data: { tick: { id } } })),
  /** One connection for all of them, so each message says whose it is */
  Single: [0, 1].map((id) => ({
    id: 'a',
    payload: { data: { tick: { id } } },
  })),
}

export type EventSourceName = keyof typeof eventSources
