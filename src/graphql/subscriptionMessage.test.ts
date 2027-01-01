import { parseSubscriptionMessage } from './subscriptionMessage'

describe('parseSubscriptionMessage', () => {
  it('finds the payload of the usual protocols', () => {
    const payload = { data: { tick: 1 } }
    const message = { id: '1', type: 'next', payload }

    expect(
      parseSubscriptionMessage(JSON.stringify(message), 'receive')
    ).toEqual({ id: '1', message, payload })
  })

  it('names the operation that a message starts', () => {
    const payload = { query: 'subscription OnTick { tick }' }

    expect(
      parseSubscriptionMessage(JSON.stringify({ id: 7, payload }), 'send')
    ).toMatchObject({ id: '7', name: 'OnTick' })
  })

  it('finds a result by itself only in an event stream', () => {
    const read = (value: object, isEvent = true) =>
      parseSubscriptionMessage(JSON.stringify(value), 'receive', { isEvent })
    const result = { data: { tick: 1 } }

    expect(read(result)).toEqual({ message: result, payload: result })
    expect(read(result, false)).toBeNull()
    expect(read({ data: 'token', model: 'chat' })).toBeNull()
  })

  // 2 is a ping in engine.io
  it.each([
    '2',
    'null',
    '"text"',
    '[]',
    'not JSON',
    '{"type":"ping"}',
    '{"payload":null}',
    '{"payload":"text"}',
    '{"payload":{"query":"not a query"}}',
    '{"identifier":"a","command":"subscribe"}',
    '{"identifier":"a","type":"confirm_subscription"}',
  ])('ignores %s', (text) => {
    expect(parseSubscriptionMessage(text, 'send')).toBeNull()
    expect(parseSubscriptionMessage(text, 'receive')).toBeNull()
  })
})
