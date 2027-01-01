import { act, renderHook, screen } from '@testing-library/react'
import { getInstalledFake } from '@test/fakeChrome'
import { render } from '@test/render'
import type { SocketName } from '@test/scenarios'
import { useGraphqlSubscriptions } from '@/hooks/useGraphqlSubscriptions'
import MessageView from './MessageView'

const getMessages = (name: SocketName) => {
  const { result } = renderHook(() =>
    useGraphqlSubscriptions({ isEnabled: true, urlFilter: '' })
  )
  act(() => getInstalledFake()?.openSocket(name))
  return result.current[0][0].messages
}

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

  // A Rails message has no payload, which crashes the panel. Fixed in phase 8
  it.fails('can show only the payload of a Rails message', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    renderMessages('Rails', { showFullMessage: false })
  })
})
