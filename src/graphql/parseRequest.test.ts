import type { IHeader } from '@/lib/headers'
import { getOperationsText, parseGraphqlRequest } from './parseRequest'

const query = `
  query GetUser($id: ID!) {
    user(id: $id) {
      name
    }
  }
`
const variables = { id: '1' }
const extensions = { persistedQuery: { sha256Hash: '12345' } }

const describeFirst = (operation: object) =>
  parseGraphqlRequest(JSON.stringify(operation))?.primaryOperation

describe('getOperationsText', () => {
  describe('from the address of a GET request', () => {
    const read = (params: Record<string, string>) => {
      const url = `https://example.com/graphql?${new URLSearchParams(params)}`
      const text = getOperationsText({ method: 'GET', url, headers: [] })
      return text && JSON.parse(text)
    }

    it('finds a query', () => {
      expect(
        read({
          query,
          variables: JSON.stringify(variables),
          operationName: 'GetUser',
        })
      ).toEqual({ query, variables, operationName: 'GetUser' })
    })

    it('finds a query that was encoded twice', () => {
      expect(
        read({
          query: encodeURIComponent(query),
          variables: encodeURIComponent(JSON.stringify(variables)),
          operationName: encodeURIComponent('GetUser'),
        })
      ).toEqual({ query, variables, operationName: 'GetUser' })
    })

    it('finds a persisted query', () => {
      expect(
        read({
          operationName: 'GetUser',
          variables: JSON.stringify(variables),
          extensions: JSON.stringify(extensions),
        })
      ).toEqual({ operationName: 'GetUser', variables, extensions })
    })

    it('finds nothing in any other address', () => {
      expect(read({ page: '1' })).toBeUndefined()
      expect(read({ extensions: '{"other":1}' })).toBeUndefined()
      expect(read({ extensions: 'not JSON' })).toBeUndefined()
    })
  })

  it('returns the operations of a form with file uploads', () => {
    const operations = JSON.stringify({ query: 'mutation { upload }' })
    const body = `--b\r\nContent-Disposition: form-data; name="operations"\r\n\r\n${operations}\r\n--b--`

    const text = getOperationsText({
      method: 'POST',
      url: 'https://example.com/graphql',
      headers: [
        { name: 'content-type', value: 'multipart/form-data; boundary=b' },
      ],
      body,
    })

    expect(text).toBe(operations)
  })

  it('returns any other body as it is', () => {
    const request = { method: 'POST', url: 'https://example.com', headers: [] }

    expect(getOperationsText({ ...request, body: 'anything' })).toBe('anything')
    expect(getOperationsText(request)).toBeUndefined()
  })
})

describe('parseGraphqlRequest', () => {
  it('keeps everything that was sent', () => {
    const operation = { query, variables, operationName: 'GetUser', extensions }

    expect(parseGraphqlRequest(JSON.stringify(operation))).toEqual({
      primaryOperation: { operationName: 'GetUser', operation: 'query' },
      operations: [operation],
      details: [{ operationName: 'GetUser', operation: 'query' }],
    })
  })

  it('lists every operation of a batch', () => {
    const batch = [{ query: '{ one }' }, { query: 'mutation { two }' }]

    expect(parseGraphqlRequest(JSON.stringify(batch))).toEqual({
      primaryOperation: { operationName: 'one', operation: 'query' },
      operations: batch,
      details: [
        { operationName: 'one', operation: 'query' },
        { operationName: 'two', operation: 'mutation' },
      ],
    })
  })

  it.each([
    ['its own name', { query: 'query Mine { field }' }, 'Mine'],
    [
      'the name sent with it',
      { query: 'query Mine { field }', operationName: 'Sent' },
      'Sent',
    ],
    ['its first field', { query: 'query { field }' }, 'field'],
  ])('names an operation by %s', (_, operation, operationName) => {
    expect(describeFirst(operation)).toEqual({
      operationName,
      operation: 'query',
    })
  })

  it('describes the operation that runs when a document has several', () => {
    const document = 'query Read { a } mutation Write { b }'

    expect(describeFirst({ query: document, operationName: 'Write' })).toEqual({
      operationName: 'Write',
      operation: 'mutation',
    })
  })

  it('recognises a persisted query', () => {
    expect(describeFirst({ extensions, operationName: 'Saved' })).toEqual({
      operationName: 'Saved',
      operation: 'persisted',
    })
    expect(describeFirst({ extensions })?.operationName).toBe('Persisted Query')
  })

  it('recognises a persisted query by its document id', () => {
    expect(
      describeFirst({ documentId: 'app~1', operationName: 'Saved' })
    ).toEqual({ operationName: 'Saved', operation: 'persisted' })
  })

  it.each([
    ['query { ...F } fragment F on Query { a }', 'F'],
    ['query { ... on Query { a } }', 'Unnamed query'],
  ])('finds a name for %s', (query, operationName) => {
    expect(describeFirst({ query })?.operationName).toBe(operationName)
  })

  it.each([
    'not JSON',
    'null',
    '{"documentId":"1"}',
    '{"documentId":1,"variables":{}}',
    '1',
    '[]',
    '[1]',
    '{}',
    '{"query":"shoes"}',
    '{"query":1}',
    '{"query":"{ a }","variables":"text"}',
    '[{"query":"{ a }"},{"name":"not GraphQL"}]',
    '{"query":"fragment F on User { id }"}',
  ])('is not GraphQL: %s', (text) => {
    expect(parseGraphqlRequest(text)).toBeNull()
  })
})

describe('persisted operations in the address', () => {
  const accept = { name: 'Accept', value: 'application/graphql-response+json' }
  const read = (
    path: string,
    { method = 'GET', body, headers = [] as IHeader[] } = {} as {
      method?: string
      body?: string
      headers?: IHeader[]
    }
  ) => {
    const url = `https://example.com${path}`
    const text = getOperationsText({ method, url, headers, body })
    return text && parseGraphqlRequest(text)?.operations[0]
  }
  const HASH = '3f2a9c1e'.repeat(8)

  it.each([
    [`/graphql/${HASH}/GetUser?variables={"a":1}`, {}],
    [`/api/${HASH}/GetUser?variables={"a":1}`, { headers: [accept] }],
    [
      `/graphql/${HASH}/GetUser`,
      { method: 'POST', body: '{"variables":{"a":1}}', headers: [accept] },
    ],
  ])('finds the operation in %s', (path, options) => {
    expect(read(path, options)).toEqual({
      documentId: HASH,
      operationName: 'GetUser',
      variables: { a: 1 },
    })
  })

  it.each([
    [`/images/${HASH}/logo`, {}],
    [`/graphql/${HASH}/logo`, {}],
    [`/api/${HASH}/logo?variables={"a":1}`, {}],
    ['/graphql/users/GetUser?variables={"a":1}', { headers: [accept] }],
    [`/files/${HASH}/upload`, { method: 'POST', body: '{"variables":{}}' }],
  ])('leaves an ordinary request alone: %s', (path, options) => {
    expect(read(path, options)).toBeFalsy()
  })
})
