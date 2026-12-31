import {
  mergeEvents,
  mergeIncrementalChunk as mergeChunk,
  mergeResponseParts,
} from './incremental'

const mergeIncrementalChunk = (...args: Parameters<typeof mergeChunk>): any =>
  mergeChunk(...args)

describe('incremental responses', () => {
  describe('mergeIncrementalChunk', () => {
    it('merges data at a specific path', () => {
      const baseResponse = {
        data: {
          user: {
            id: '1',
            name: 'John',
          },
        },
      }

      const chunk = {
        data: { email: 'john@example.com' },
        path: ['user'],
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      expect(result).toEqual({
        data: {
          user: {
            id: '1',
            name: 'John',
            email: 'john@example.com',
          },
        },
      })
    })

    it('merges data at root when path is empty', () => {
      const baseResponse = {
        data: {
          user: { id: '1' },
        },
      }

      const chunk = {
        data: { extra: 'value' },
        path: [],
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      expect(result).toEqual({
        data: {
          user: { id: '1' },
          extra: 'value',
        },
      })
    })

    it('merges arrays at a specific path', () => {
      const baseResponse = {
        data: {
          user: {
            id: '1',
            posts: [{ id: 'a' }],
          },
        },
      }

      const chunk = {
        data: [{ id: 'b' }],
        path: ['user', 'posts'],
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      expect(result).toEqual({
        data: {
          user: {
            id: '1',
            posts: [{ id: 'a' }, { id: 'b' }],
          },
        },
      })
    })

    it('merges errors', () => {
      const baseResponse = {
        data: { user: { id: '1' } },
        errors: [{ message: 'Error 1', path: ['user'] }],
      }

      const chunk = {
        data: { email: 'test@example.com' },
        path: ['user'],
        errors: [{ message: 'Error 2', path: ['user', 'email'] }],
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      expect(result.errors).toHaveLength(2)
      expect(result.errors[0].message).toBe('Error 1')
      expect(result.errors[1].message).toBe('Error 2')
    })

    it('creates nested structure when path does not exist', () => {
      const baseResponse = {
        data: {},
      }

      const chunk = {
        data: { title: 'Post 1' },
        path: ['user', 'posts', 0],
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      expect(result).toEqual({
        data: {
          user: {
            posts: [{ title: 'Post 1' }],
          },
        },
      })
    })
  })

  describe('mergeResponseParts', () => {
    it('returns an empty response without any parts', () => {
      expect(mergeResponseParts([])).toEqual({})
    })

    it('returns single chunk data when only one chunk', () => {
      const parts = [JSON.stringify({ data: { user: { id: '1' } } })]

      const result = mergeResponseParts(parts)
      expect(result).toEqual({ data: { user: { id: '1' } } })
    })

    it('merges multiple chunks with incremental array format', () => {
      const parts = [
        JSON.stringify({
          data: { user: { id: '1', name: 'John' } },
          hasNext: true,
        }),
        JSON.stringify({
          incremental: [
            {
              data: { email: 'john@example.com' },
              path: ['user'],
            },
          ],
          hasNext: true,
        }),
        JSON.stringify({
          incremental: [
            {
              data: [{ title: 'Post 1' }],
              path: ['user', 'posts'],
            },
          ],
          hasNext: false,
        }),
      ]

      const result = mergeResponseParts(parts)
      expect(result).toEqual({
        data: {
          user: {
            id: '1',
            name: 'John',
            email: 'john@example.com',
            posts: [{ title: 'Post 1' }],
          },
        },
      })
    })

    it('merges multiple chunks with single incremental chunk format', () => {
      const parts = [
        JSON.stringify({
          data: { user: { id: '1' } },
        }),
        JSON.stringify({
          data: { email: 'john@example.com' },
          path: ['user'],
        }),
      ]

      const result = mergeResponseParts(parts)
      expect(result).toEqual({
        data: {
          user: {
            id: '1',
            email: 'john@example.com',
          },
        },
      })
    })

    it('finds the place of a part by its id', () => {
      const result = mergeResponseParts(
        [
          {
            data: { user: { posts: [{ id: 'a' }] } },
            pending: [
              { id: '0', path: ['user'] },
              { id: '1', path: ['user', 'posts'] },
            ],
            hasNext: true,
          },
          {
            incremental: [
              { id: '0', data: { name: 'Ann' } },
              { id: '0', subPath: ['address'], data: { city: 'Oslo' } },
              { id: '1', items: [{ id: 'b' }, { id: 'c' }] },
            ],
            pending: [{ id: '2', path: ['user', 'address'] }],
            completed: [{ id: '0' }, { id: '1' }],
            hasNext: true,
          },
          {
            completed: [{ id: '2', errors: [{ message: 'Too slow' }] }],
            hasNext: false,
          },
        ].map((part) => JSON.stringify(part))
      )

      expect(result).toEqual({
        data: {
          user: {
            posts: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
            name: 'Ann',
            address: { city: 'Oslo' },
          },
        },
        errors: [{ message: 'Too slow' }],
      })
    })

    it('adds the items of an older @stream response to their list', () => {
      const result = mergeResponseParts([
        '{"data":{"posts":[1]},"hasNext":true}',
        '{"incremental":[{"items":[2,3],"path":["posts",1]}],"hasNext":false}',
      ])

      expect(result).toEqual({ data: { posts: [1, 2, 3] } })
    })

    it('handles invalid JSON in chunks gracefully', () => {
      const parts = [
        JSON.stringify({ data: { user: { id: '1' } } }),
        'invalid json',
      ]

      const result = mergeResponseParts(parts)
      expect(result).toEqual({
        data: { user: { id: '1' } },
      })
    })
  })

  describe('mergeEvents', () => {
    it('keeps results apart, however alike', () => {
      const events = ['{"data":{"list":[1]}}', '{"data":{"list":[1,2]}}']

      expect(mergeEvents(events)).toEqual([
        { data: { list: [1] } },
        { data: { list: [1, 2] } },
      ])
    })

    it('merges the parts of one result', () => {
      const events = [
        '{"data":{"a":1},"hasNext":true}',
        '{"incremental":[{"data":{"b":2},"path":[]}],"hasNext":false}',
      ]

      expect(mergeEvents(events)).toEqual({ data: { a: 1, b: 2 } })
    })
  })

  describe('edge cases', () => {
    it('handles deeply nested paths', () => {
      const baseResponse = {
        data: {},
      }

      const chunk = {
        data: { value: 'deep' },
        path: ['a', 'b', 'c', 'd', 'e'],
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      expect(result.data.a.b.c.d.e).toEqual({ value: 'deep' })
    })

    it('handles numeric path indices for arrays', () => {
      const baseResponse = {
        data: {
          users: [{ id: '1' }, { id: '2' }],
        },
      }

      const chunk = {
        data: { name: 'John' },
        path: ['users', 0],
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      expect(result.data.users[0]).toEqual({ id: '1', name: 'John' })
    })

    it('handles null values in merge', () => {
      const baseResponse = {
        data: { user: { id: '1', name: null } },
      }

      const chunk = {
        data: { name: 'John' },
        path: ['user'],
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      expect(result.data.user.name).toBe('John')
    })

    it('handles undefined path gracefully', () => {
      const baseResponse = {
        data: { user: { id: '1' } },
      }

      const chunk = {
        data: { email: 'test@example.com' },
        path: undefined as any,
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      // Should not throw and return base response unchanged
      expect(result.data.user).toEqual({ id: '1' })
    })

    it('handles undefined data gracefully', () => {
      const baseResponse = {
        data: { user: { id: '1' } },
      }

      const chunk = {
        data: undefined as any,
        path: ['user'],
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      // Should not throw
      expect(result.data.user).toEqual({ id: '1' })
    })

    it('merges extensions from multiple chunks', () => {
      const parts = [
        JSON.stringify({
          data: { user: { id: '1' } },
          extensions: { tracing: { startTime: 1000 } },
        }),
        JSON.stringify({
          data: { email: 'test@example.com' },
          path: ['user'],
          extensions: { caching: { ttl: 60 } },
        }),
      ]

      const result = mergeResponseParts(parts)

      // Extensions from incremental chunks are merged (not deeply merged for nested objects)
      expect((result as any).extensions).toEqual({
        tracing: { startTime: 1000 },
        caching: { ttl: 60 },
      })
    })

    it('handles empty arrays in merge', () => {
      const baseResponse = {
        data: { posts: [] },
      }

      const chunk = {
        data: [{ id: '1' }],
        path: ['posts'],
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      expect(result.data.posts).toEqual([{ id: '1' }])
    })

    it('handles primitive values at path', () => {
      const baseResponse = {
        data: { user: { count: 5 } },
      }

      const chunk = {
        data: 10,
        path: ['user', 'count'],
      }

      const result = mergeIncrementalChunk(baseResponse, chunk)

      expect(result.data.user.count).toBe(10)
    })
  })
})
