import { fireEvent, render, screen, within } from '@testing-library/react'
import { installFakeChrome } from '@test/fakeChrome'
import { App } from './index'

const renderApp = async () => {
  installFakeChrome({ history: ['UpdateProfile', 'GetUser'] })
  render(<App />)
  await screen.findByText('GetUser')
}

const typeSearch = (value: string) => {
  const input = screen.getByTestId('search-input')
  fireEvent.change(input, { target: { value } })
  return input
}

describe('App - Search', () => {
  it('opens the search panel with the search button', async () => {
    await renderApp()
    expect(screen.queryByTestId('search-panel')).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId('search-button'))

    expect(screen.getByTestId('search-panel')).toBeInTheDocument()
  })

  it('searches shortly after typing, without pressing Enter', async () => {
    await renderApp()
    fireEvent.click(screen.getByTestId('search-button'))

    typeSearch('getuser')

    expect(await screen.findByTestId('search-results-0')).toBeInTheDocument()
  })

  it.each([
    ['Header', 'no-store', 'headers'],
    ['Request', 'getuser', 'request'],
    ['Response', 'ann@example', 'response-raw'],
  ])(
    'opens the request on the right tab from a %s result',
    async (label, query, tab) => {
      await renderApp()
      fireEvent.click(screen.getByTestId('search-button'))

      fireEvent.keyDown(typeSearch(query), { key: 'Enter' })
      const results = screen.getAllByTestId(/^search-results-/)
      fireEvent.click(within(results[results.length - 1]).getByText(label))

      const rows = within(screen.getByTestId('network-table')).getAllByRole(
        'row'
      )
      expect(rows[2]).toHaveTextContent('GetUser')
      expect(rows[2]).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByTestId(`tab-button-${tab}`)).toHaveAttribute(
        'aria-selected',
        'true'
      )
    }
  )
})
