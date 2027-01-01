import { getSearchResults } from './searchRequests'
import { aCompleteRequest } from '@test/requests'

const createMockRequest = ({
  request,
  ...overrides
}: Parameters<typeof aCompleteRequest>[0] = {}) =>
  aCompleteRequest({
    request: {
      headers: [{ name: 'authorization', value: 'Bearer token123' }],
      ...request,
    },
    response: { body: '{"data":{"user":{"email":"john@example.com"}}}' },
    ...overrides,
  })

describe('searchService', () => {
  describe('getSearchResults', () => {
    it('returns empty array for empty query', () => {
      const requests = [createMockRequest()]
      const results = getSearchResults('', requests)
      expect(results).toEqual([])
    })

    it('returns empty array for whitespace-only query', () => {
      const requests = [createMockRequest()]
      const results = getSearchResults('   ', requests)
      expect(results).toEqual([])
    })

    it('matches request body content', () => {
      const requests = [createMockRequest()]
      const results = getSearchResults('GetUser', requests)
      expect(results).toHaveLength(1)
      expect(results[0].matches.request).toBe(true)
    })

    it('matches response body content', () => {
      const requests = [createMockRequest()]
      const results = getSearchResults('john@example.com', requests)
      expect(results).toHaveLength(1)
      expect(results[0].matches.response).toBe(true)
    })

    it('matches header content', () => {
      const requests = [createMockRequest()]
      const results = getSearchResults('Bearer token123', requests)
      expect(results).toHaveLength(1)
      expect(results[0].matches.headers).toBe(true)
    })

    it('is case insensitive', () => {
      const requests = [createMockRequest()]
      const results = getSearchResults('GETUSER', requests)
      expect(results).toHaveLength(1)
      expect(results[0].matches.request).toBe(true)
    })

    it('handles special regex characters in search query', () => {
      const request = createMockRequest({
        response: {
          body: 'test [bracket] and (paren) with $dollar',
        },
      })
      const results = getSearchResults('[bracket]', [request])
      expect(results).toHaveLength(1)
      expect(results[0].matches.response).toBe(true)
    })

    it('handles unicode characters', () => {
      const request = createMockRequest({
        response: {
          body: JSON.stringify({ data: { message: 'Hello \u4e16\u754c' } }),
        },
      })
      const results = getSearchResults('\u4e16\u754c', [request])
      expect(results).toHaveLength(1)
    })

    it('filters out non-matching requests', () => {
      const requests = [
        createMockRequest({ id: '1' }),
        createMockRequest({
          id: '2',
          request: {
            body: [{ query: 'query GetPosts { posts { id } }', variables: {} }],
          },
        }),
      ]
      const results = getSearchResults('GetUser', requests)
      expect(results).toHaveLength(1)
      expect(results[0].networkRequest.id).toBe('1')
    })

    it('handles requests with missing response', () => {
      const request = createMockRequest({ response: null })
      const results = getSearchResults('GetUser', [request])
      expect(results).toHaveLength(1)
      expect(results[0].matches.request).toBe(true)
      expect(results[0].matches.response).toBe(false)
    })

    it.each([
      ['its name', 'GetCheckout'],
      ['its document ID', 'abc123'],
      ['its hash', 'f00d'],
    ])('finds a persisted query by %s', (_, query) => {
      const request = createMockRequest({
        request: {
          body: [
            {
              documentId: 'abc123',
              operationName: 'GetCheckout',
              extensions: { persistedQuery: { sha256Hash: 'f00d' } },
            },
          ],
        },
      })
      const results = getSearchResults(query, [request])
      expect(results).toHaveLength(1)
      expect(results[0].matches.request).toBe(true)
    })

    it('does not find what a request leaves out', () => {
      const request = createMockRequest({
        request: {
          headers: [{ name: 'x-empty' }],
          body: [{ documentId: 'abc123', operationName: 'GetCheckout' }],
        },
      })
      expect(getSearchResults('undefined', [request])).toEqual([])
    })

    it('handles requests with empty body array', () => {
      const request = createMockRequest({
        request: {
          body: [],
        },
      })
      const results = getSearchResults('anything', [request])
      expect(results).toHaveLength(0)
    })

    it('returns correct match flags for multiple match types', () => {
      const request = createMockRequest({
        request: {
          headers: [{ name: 'x-test', value: 'findme' }],
          body: [{ query: 'query findme { test }', variables: {} }],
        },
        response: {
          body: 'findme in response',
        },
      })
      const results = getSearchResults('findme', [request])
      expect(results).toHaveLength(1)
      expect(results[0].matches.request).toBe(true)
      expect(results[0].matches.response).toBe(true)
      expect(results[0].matches.headers).toBe(true)
    })
  })
})
