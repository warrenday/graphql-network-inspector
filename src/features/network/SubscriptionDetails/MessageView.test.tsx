import { screen } from '@testing-library/react'
import { render } from '@test/render'
import { sockets, type SocketName } from '@test/scenarios'
import { parseSubscriptionMessage } from '@/graphql/subscriptionMessage'
import { MessageView } from './MessageView'

const getMessages = (name: SocketName) =>
  sockets[name].frames.flatMap(({ type, data }, time) => {
    const parsed = parseSubscriptionMessage(JSON.stringify(data), type)
    return parsed ? { type, time, ...parsed } : []
  })

const renderMessages = (
  name: SocketName,
  { showFullMessage = true, newestFirst = false } = {}
) => {
  const { container } = render(
    <MessageView
      messages={getMessages(name)}
      showFullMessage={showFullMessage}
      newestFirst={newestFirst}
    />
  )
  return [...container.querySelectorAll('code')].map((code) => code.textContent)
}

describe('MessageView', () => {
  it('shows whole messages, oldest first', () => {
    const [first, second] = renderMessages('Ticks')

    expect(JSON.parse(first!)).toMatchObject({ id: '1', type: 'subscribe' })
    expect(JSON.parse(second!)).toMatchObject({ id: '1', type: 'next' })
    expect(screen.getAllByText(/\| send$/)).toHaveLength(1)
    expect(screen.getAllByText(/\| receive$/)).toHaveLength(4)
  })

  it('can show only the payload, newest first', () => {
    const [first] = renderMessages('Ticks', {
      showFullMessage: false,
      newestFirst: true,
    })

    expect(JSON.parse(first!)).toEqual({
      data: { tick: { id: 3, value: 'value 3' } },
    })
  })

  it('can show only the payload of a Rails message', () => {
    const [sent, received] = renderMessages('Rails', { showFullMessage: false })

    expect(JSON.parse(sent!)).toMatchObject({ operationName: 'OnReview' })
    expect(JSON.parse(received!)).toEqual({
      result: { data: { reviewAdded: { stars: 4 } } },
      more: true,
    })
  })
})
