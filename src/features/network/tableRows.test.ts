import type { ISubscription } from '@/capture/types'
import { aCompleteRequest } from '@test/requests'
import { createTableRows, parseRowId, withoutStreams } from './tableRows'

const stream: ISubscription = {
  id: 'subscription-1',
  name: 'OnTick',
  isRequest: true,
  url: 'https://api.example.com/graphql',
  method: 'POST',
  status: 200,
  startedAt: 1_010,
  messages: [],
  request: { headers: [] },
  response: { headers: [] },
}

describe('createTableRows', () => {
  it('places every row on one timeline', () => {
    const rows = createTableRows(
      [
        aCompleteRequest({ id: 'a', startedAt: 1_000, time: 50 }),
        aCompleteRequest({ id: 'c', startedAt: 1_100, time: 100 }),
        aCompleteRequest({ id: 'b', startedAt: 1_050, response: null }),
      ],
      [],
      new Set()
    )

    expect(rows.map(({ id, timeline }) => [id, timeline])).toEqual([
      ['a', { start: 0, length: 25 }],
      // Still waiting, so it goes on until the end
      ['b', { start: 25, length: 75 }],
      ['c', { start: 50, length: 50 }],
    ])
  })

  it('lists the operations of a batch only when it is expanded', () => {
    const operation = { operationName: 'A', operation: 'query' as const }
    const batch = aCompleteRequest({
      id: 'batch',
      request: { operations: [operation, operation], body: [{}, {}] },
    })

    const [closed, ...rest] = createTableRows([batch], [], new Set())
    expect(closed.isExpanded).toBe(false)
    expect(rest).toEqual([])

    const [, first, second] = createTableRows([batch], [], new Set(['batch']))
    expect(first.isPartOfBatch).toBe(true)
    expect(parseRowId(second.id)).toEqual({
      requestId: 'batch',
      operationIndex: 1,
    })
  })
})

describe('withoutStreams', () => {
  it('leaves out a request that is also listed as a stream', () => {
    const primaryOperation = {
      operationName: 'OnTick',
      operation: 'subscription' as const,
    }
    const same = aCompleteRequest({
      startedAt: 1_000,
      request: { primaryOperation },
    })
    const later = aCompleteRequest({
      startedAt: 9_000,
      request: { primaryOperation },
    })
    const query = aCompleteRequest({ startedAt: 1_000 })

    expect(withoutStreams([same, later, query], [stream])).toEqual([
      later,
      query,
    ])
  })
})
