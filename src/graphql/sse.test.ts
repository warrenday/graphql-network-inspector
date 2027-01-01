import dedent from 'dedent'
import { isEventStream, parseEventStream } from './sse'

describe('isEventStream', () => {
  it.each([
    ['text/event-stream', true],
    ['text/event-stream; charset=utf-8', true],
    ['application/json', false],
  ])('%s: %s', (value, expected) => {
    expect(isEventStream([{ name: 'Content-Type', value }])).toBe(expected)
    expect(isEventStream([])).toBe(false)
  })
})

describe('parseEventStream', () => {
  it('returns the data of each event, until the stream completes', () => {
    const body = dedent`
      event: next
      data: {"data":1}

      event: next
      data: {"data":2}

      event: complete
      data:
    `

    expect(parseEventStream(body)).toEqual(['{"data":1}', '{"data":2}'])
  })

  it('joins data sent on several lines', () => {
    const body = 'event: next\ndata: {"data":[\ndata: 1]}'

    expect(parseEventStream(body)).toEqual(['{"data":[\n1]}'])
  })

  it('accepts Windows line endings', () => {
    const body = 'event: next\r\ndata: 1\r\n\r\nevent: next\r\ndata: 2'

    expect(parseEventStream(body)).toEqual(['1', '2'])
  })

  it('keeps events without a name', () => {
    expect(parseEventStream('data: {"data":1}')).toEqual(['{"data":1}'])
  })

  it('ignores events without data', () => {
    expect(parseEventStream('event: ping\n\n: comment\n\n')).toEqual([])
    expect(parseEventStream('')).toEqual([])
  })
})
