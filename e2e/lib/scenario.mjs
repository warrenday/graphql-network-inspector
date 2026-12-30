const createQuery = (operationName, variables = {}, operation = 'query') => ({
  query: `${operation} ${operationName}($id: ID!, $first: Int) { node(id: $id) { id ... on User { name email posts(first: $first) { edges { node { id title } } } } } }`,
  operationName,
  variables,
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

const multipartResponse = [
  '',
  '---',
  'content-type: application/json',
  '',
  '{"data":{"user":{"id":"1"}},"hasNext":true}',
  '---',
  'content-type: application/json',
  '',
  '{"incremental":[{"data":{"name":"Ann"},"path":["user"]}],"hasNext":false}',
  '-----',
  '',
].join('\r\n')

/** One request for each kind of row and details view the panel can show */
export const requests = [
  {
    body: createQuery('GetUser', { id: 'u_1', first: 10 }),
    response: { data: user },
  },
  {
    body: createQuery('UpdateProfile', { id: 'u_1' }, 'mutation'),
    response: { data: { ok: true } },
    status: 201,
    time: 1234,
  },
  {
    body: createQuery('NotFound', { id: '1' }),
    response: { error: 'nope' },
    status: 404,
  },
  {
    body: createQuery('ServerError', { id: '1' }),
    response: { errors: [{ message: 'Internal server error' }] },
    status: 502,
    time: 30_123,
  },
  {
    body: createQuery('GetUserWithErrors', { id: 'u_2' }),
    response: {
      data: null,
      errors: Array.from({ length: 12 }, (_, i) => ({
        message: `Field error ${i}`,
      })),
    },
  },
  {
    body: {
      operationName: 'PersistedThing',
      variables: { a: 1 },
      extensions: {
        persistedQuery: { version: 1, sha256Hash: 'ecf4edb46db40b51' },
      },
    },
    response: { data: { a: 1 } },
  },
  {
    body: [
      createQuery('BatchOne', { id: '1' }),
      createQuery('BatchTwo', { id: '2' }),
    ],
    response: [
      { data: { a: 1 } },
      { data: null, errors: [{ message: 'second failed' }] },
    ],
  },
  {
    body: createQuery('TracedQuery', { id: '1' }),
    response: { data: user, extensions: { tracing } },
  },
  {
    body: createQuery(
      'AVeryLongOperationNameThatKeepsGoingBecauseSomeTeamsLoveDescriptiveNames'
    ),
    response: { data: { a: 1 } },
    url: 'https://api.example.com/some/very/long/path/to/graphql?tenant=1234567890&region=eu-west-1',
  },
  {
    body: createQuery('Incremental', { id: '1' }),
    rawResponse: multipartResponse,
    responseHeaders: [
      { name: 'content-type', value: 'multipart/mixed; boundary="-"' },
    ],
  },
]

const createFrame = (payload) => ({
  requestId: 'ws1',
  response: { payloadData: JSON.stringify(payload) },
})

/** Debugger events for one open subscription */
export const subscriptionEvents = [
  [
    'Network.webSocketCreated',
    { requestId: 'ws1', url: 'wss://api.example.com/graphql' },
  ],
  [
    'Network.webSocketHandshakeResponseReceived',
    {
      requestId: 'ws1',
      response: {
        status: 101,
        headers: { upgrade: 'websocket' },
        requestHeaders: { Host: 'api.example.com' },
      },
    },
  ],
  [
    'Network.webSocketFrameSent',
    createFrame({
      id: '1',
      type: 'subscribe',
      payload: { query: 'subscription OnTick { tick { id value } }' },
    }),
  ],
  ...Array.from({ length: 4 }, (_, i) => [
    'Network.webSocketFrameReceived',
    createFrame({
      id: '1',
      type: 'next',
      payload: { data: { tick: { id: i, value: `value ${i}` } } },
    }),
  ]),
]
