import { parseSubscriptionMessage } from './subscriptionMessage'

describe('parseSubscriptionMessage', () => {
  it('finds the payload of the usual protocols', () => {
    const payload = { data: { tick: 1 } }
    const message = { id: '1', type: 'next', payload }

    expect(
      parseSubscriptionMessage(JSON.stringify(message), 'receive')
    ).toEqual({ message, payload })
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
