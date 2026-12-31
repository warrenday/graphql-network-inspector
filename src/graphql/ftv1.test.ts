import { decodeFtv1 } from './ftv1'
import { getTracing } from './tracing'

/** Made with the encoder of @apollo/usage-reporting-protobuf 4.1.2 */
const TRACE =
  'GgsIgPLWygYQgMLXLyIICIDy1soGEABYgMLXL3K2AWKzAQoEbm9kZRoEVXNlckDAhD1IwJKLHWIeCgRuYW1lGgZTdHJpbmdAgJfIHUjAm4UeagRVc2VyYnUKBXBvc3RzGgZbUG9zdF1AgJfIHUjAq6YtYi8QAGIrCgV0aXRsZRoGU3RyaW5nQODtxC1IgLDjLVoKCghObyB0aXRsZWoEUG9zdGIjEAFiHwoFdGl0bGUaBlN0cmluZ0CA+8otSIC53S5qBFBvc3RqBFVzZXJqBVF1ZXJ5'

const MS = 1_000_000

describe('decodeFtv1', () => {
  it('reads every resolver, with its path and times', () => {
    const tracing = decodeFtv1(TRACE)!

    expect(tracing).toMatchObject({
      startTime: '2026-01-01T00:00:00.000Z',
      endTime: '2026-01-01T00:00:00.100Z',
      duration: 100 * MS,
    })
    expect(
      tracing.execution.resolvers.map(
        ({ path, parentType, startOffset, duration }) => [
          path.join('.'),
          parentType,
          startOffset / MS,
          duration / MS,
        ]
      )
    ).toEqual([
      ['node', 'Query', 1, 60],
      ['node.name', 'User', 62, 1],
      ['node.posts', 'User', 62, 33],
      ['node.posts.0.title', 'Post', 95.5, 0.5],
      ['node.posts.1.title', 'Post', 95.6, 2.4],
    ])
  })

  it.each(['', 'not base64!', btoa('something else'), TRACE.slice(0, 40)])(
    'finds nothing in %j',
    (text) => {
      expect(decodeFtv1(text)).toBeUndefined()
    }
  )

  it('is used when a response has it', () => {
    const tracing = getTracing({ data: {}, extensions: { ftv1: TRACE } })

    expect(tracing?.execution.resolvers).toHaveLength(5)
  })
})
