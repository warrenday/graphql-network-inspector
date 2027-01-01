import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { installFakeChrome, type FakeChrome } from '@test/fakeChrome'
import { render } from '@test/render'
import { displayScenarios } from '@test/scenarios'
import { Main } from './Main'

let fake: FakeChrome

const getRows = () =>
  within(screen.getByTestId('network-table')).getAllByRole('row').slice(1)

const getNames = () =>
  screen
    .queryAllByTestId('column-operation')
    // Drop the badge in front and the number of errors behind
    .map((cell) => cell.textContent?.replace(/^(Q|M|S|P)/, ''))

const renderMain = async (
  options?: Parameters<typeof installFakeChrome>[0]
) => {
  fake = installFakeChrome({ history: displayScenarios, ...options })
  const view = render(<Main />)
  await screen.findByText('GetUser')
  return view
}

const setFilter = (value: string) =>
  fireEvent.change(screen.getByTestId('filter-input'), { target: { value } })

describe('Main', () => {
  it('opens a request in the side panel, and closes it again', async () => {
    await renderMain()
    expect(screen.queryByTestId('network-tabs')).not.toBeInTheDocument()

    fireEvent.click(screen.getByText('GetUser'))
    expect(screen.getByTestId('network-tabs')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('close-side-panel'))
    expect(screen.queryByTestId('network-tabs')).not.toBeInTheDocument()
  })

  it('shows every request with its details', async () => {
    await renderMain()

    expect(getRows()).toHaveLength(displayScenarios.length)
    const row = within(getRows()[1])
    expect(row.getByTestId('column-operation')).toHaveTextContent(
      'MUpdateProfile'
    )
    expect(row.getByTestId('column-status')).toHaveTextContent('201')
    expect(row.getByTestId('column-time')).toHaveTextContent('1.2s')
    expect(row.getByTestId('column-size')).toHaveTextContent('20 B')
    expect(row.getByTestId('column-url')).toHaveTextContent(
      'https://api.example.com/graphql'
    )
  })

  it('counts and lists the GraphQL errors of a request', async () => {
    await renderMain()
    const row = getRows()[displayScenarios.indexOf('GetUserWithErrors')]

    const dot = within(row).getByTestId('error-count')

    expect(dot).toHaveTextContent('12')
    expect(dot.title).toContain('Field error 0\nField error 1')
  })

  it('adds a request made while the panel is open', async () => {
    await renderMain()

    await act(async () => fake.start('Anonymous').finish())

    await waitFor(() => expect(getNames()).toContain('viewer'))
  })

  it('shows the operations of a batch, each with its own details', async () => {
    await renderMain()
    const batch = getRows()[displayScenarios.indexOf('Batch')]

    fireEvent.click(within(batch).getByTestId('expand-batch'))

    const rows = getRows().filter((row) => row.textContent?.includes('Batch'))
    expect(rows).toHaveLength(3)
    expect(within(rows[1]).queryByTestId('error-count')).toBeNull()
    expect(within(rows[2]).getByTestId('error-count').title).toContain(
      'second failed'
    )

    fireEvent.click(within(rows[2]).getByText('BatchTwo'))
    expect(screen.queryByText(/Request \(1\/2\)/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('tab-button-response'))
    expect(screen.getByText('errors')).toBeInTheDocument()

    // The keyboard does the same for the selected row
    fireEvent.keyDown(document.body, { key: 'ArrowUp' })
    fireEvent.keyDown(document.body, { key: 'ArrowUp' })
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(getRows()).toHaveLength(displayScenarios.length)
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(getRows()).toHaveLength(displayScenarios.length + 2)
  })

  it('clears the table with the clear button', async () => {
    await renderMain()

    fireEvent.click(screen.getByTestId('clear-network-table'))

    expect(getNames()).toEqual([])
  })

  it('clears the table when the page changes, unless told to preserve it', async () => {
    await renderMain()

    fireEvent.click(screen.getByTestId('preserve-log-checkbox'))
    await act(async () => void fake.navigate())
    expect(getRows()).toHaveLength(displayScenarios.length)

    fireEvent.click(screen.getByTestId('preserve-log-checkbox'))
    await act(async () => void fake.navigate())
    expect(getNames()).toEqual([])
  })

  it('keeps everything when a page only changes its address', async () => {
    await renderMain()
    await act(async () => void fake.start('Pending'))

    await act(async () => void fake.changeAddress())

    expect(getRows()).toHaveLength(displayScenarios.length + 1)
  })

  it('filters by name, inverted, and by regular expression', async () => {
    await renderMain()

    setFilter('getuser')
    await waitFor(() => expect(getNames()).toHaveLength(2))
    expect(getNames()[0]).toBe('GetUser')

    fireEvent.click(screen.getByTestId('inverted-checkbox'))
    await waitFor(() =>
      expect(getNames()).toHaveLength(displayScenarios.length - 2)
    )
    expect(getNames()).not.toContain('GetUser')

    fireEvent.click(screen.getByTestId('inverted-checkbox'))
    fireEvent.click(screen.getByTestId('regex-checkbox'))
    setFilter('/^GetUser$/')
    await waitFor(() => expect(getNames()).toEqual(['GetUser']))
  })

  it('hides and shows a kind of operation with its filter button', async () => {
    await renderMain()
    const button = screen.getByRole('button', { name: 'Mutations' })

    fireEvent.click(button)
    expect(getNames()).not.toContain('UpdateProfile')
    expect(getNames()).toContain('GetUser')

    fireEvent.click(button)
    expect(getNames()).toContain('UpdateProfile')
  })

  it('shows the variables of a persisted query', async () => {
    await renderMain()

    fireEvent.click(screen.getByText('PersistedThing'))

    expect(screen.getByText('Variables')).toBeInTheDocument()
  })

  it('remembers settings for the next time the panel opens', async () => {
    const { unmount } = await renderMain()
    fireEvent.click(screen.getByTestId('preserve-log-checkbox'))
    unmount()

    await renderMain({ storage: fake.storage })

    await waitFor(() =>
      expect(screen.getByLabelText('Preserve Log')).toBeChecked()
    )
  })

  it('works without webRequest and debugger, as in Firefox', async () => {
    await renderMain({
      isLimited: true,
      storage: { operationFilters: { subscription: true } },
    })
    expect(screen.queryByText('Subscriptions')).not.toBeInTheDocument()
    expect(screen.queryByTestId('toolbar-websocket')).not.toBeInTheDocument()

    await act(async () => fake.start('Anonymous').finish())

    await waitFor(() => expect(getNames()).toContain('viewer'))
  })

  it('shows subscriptions when that filter was left on', async () => {
    await renderMain({
      storage: { operationFilters: { subscription: true } },
    })
    await waitFor(() => expect(fake.isDebuggerAttached()).toBe(true))

    act(() => fake.openSocket('Ticks'))
    fireEvent.click(await screen.findByText('wss://api.example.com/graphql'))

    expect(screen.getByTestId('websocket-network-tabs')).toBeInTheDocument()

    act(() => fake.openSocket('TwoSubscriptions'))
    fireEvent.change(screen.getByTestId('filter-input'), {
      target: { value: 'second' },
    })
    await waitFor(() => expect(getNames()).toEqual(['Second']))
  })

  it('filters subscriptions by address, and puts new messages first', async () => {
    await renderMain({
      storage: { operationFilters: { subscription: true } },
    })
    await waitFor(() => expect(fake.isDebuggerAttached()).toBe(true))
    act(() => fake.openSocket('Ticks'))
    fireEvent.click(await screen.findByText('wss://api.example.com/graphql'))

    const getFirstMessage = () => screen.getAllByRole('listitem')[0]
    expect(getFirstMessage()).toHaveTextContent('Sent')
    fireEvent.click(screen.getByLabelText('Newest First'))
    expect(getFirstMessage()).toHaveTextContent('Received')

    const setUrlFilter = (value: string) =>
      fireEvent.change(screen.getByTestId('websocket-url-filter-input'), {
        target: { value },
      })
    setUrlFilter('another.example.com')
    expect(
      screen.queryByText('wss://api.example.com/graphql')
    ).not.toBeInTheDocument()
    setUrlFilter('api.example.com')
    expect(
      screen.getByText('wss://api.example.com/graphql')
    ).toBeInTheDocument()
  })
})
