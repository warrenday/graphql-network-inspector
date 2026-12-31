import { fireEvent, screen, waitFor } from '@testing-library/react'
import { NetworkPanel } from './NetworkPanel'
import { render } from '@test/render'
import { aCompleteRequest } from '@test/requests'
import { useUserSettings } from '@/features/settings/useUserSettings'
import type { INetworkRequest } from '@/capture/types'

const createNamedRequest = (operationName: string) =>
  aCompleteRequest({
    request: { primaryOperation: { operationName, operation: 'query' } },
  })

const REGEX_ERROR = 'Invalid regular expression: /++/: Nothing to repeat'

interface INetworkPanelContainerProps {
  networkRequests?: INetworkRequest[]
  setSelectedRowId?: (id: string | null) => void
  clearWebRequests?: () => void
}

const NetworkPanelContainer = ({
  networkRequests = [],
  setSelectedRowId = () => {},
  clearWebRequests = () => {},
}: INetworkPanelContainerProps) => {
  const [userSettings, setUserSettings] = useUserSettings()

  return (
    <NetworkPanel
      userSettings={userSettings}
      setUserSettings={setUserSettings}
      selectedRowId={null}
      setSelectedRowId={setSelectedRowId}
      networkRequests={networkRequests}
      subscriptions={[]}
      hasConnections
      clearWebRequests={clearWebRequests}
    />
  )
}

const renderWithRequests = () =>
  render(
    <NetworkPanelContainer
      networkRequests={[
        createNamedRequest('GetUser'),
        createNamedRequest('GetPosts'),
      ]}
    />
  )

const setFilter = (value: string) => {
  fireEvent.change(screen.getByTestId('filter-input'), { target: { value } })
}

const getOperationNames = () =>
  screen
    .queryAllByTestId('column-operation')
    .map((column) => column.textContent?.replace(/^Q/, ''))

describe('NetworkPanel', () => {
  it('shows an error for an invalid regex when regex mode is on', async () => {
    renderWithRequests()

    fireEvent.click(screen.getByTestId('regex-checkbox'))
    setFilter('++')

    expect(await screen.findByText(REGEX_ERROR)).toBeInTheDocument()
    expect(screen.getByTestId('filter-input')).toBeInvalid()
  })

  it('treats the filter as plain text when regex mode is off', async () => {
    renderWithRequests()
    expect(getOperationNames()).toEqual(['GetUser', 'GetPosts'])

    setFilter('++')

    await waitFor(() => expect(getOperationNames()).toEqual([]))
    expect(screen.queryByText(REGEX_ERROR)).not.toBeInTheDocument()
  })

  it('says when a filter hides every request, and clears it', async () => {
    renderWithRequests()
    setFilter('nothing like this')

    fireEvent.click(await screen.findByText('Clear filter'))

    await waitFor(() =>
      expect(getOperationNames()).toEqual(['GetUser', 'GetPosts'])
    )
  })

  it('filters requests by operation name', async () => {
    renderWithRequests()

    setFilter('getuser')

    await waitFor(() => expect(getOperationNames()).toEqual(['GetUser']))
  })

  it('hides matching requests when the filter is inverted', async () => {
    renderWithRequests()

    fireEvent.click(screen.getByTestId('inverted-checkbox'))
    setFilter('GetUser')

    await waitFor(() => expect(getOperationNames()).toEqual(['GetPosts']))
  })

  it('clears requests and the selected row when clear is clicked', () => {
    const clearWebRequests = vi.fn()
    const setSelectedRowId = vi.fn()
    render(
      <NetworkPanelContainer
        clearWebRequests={clearWebRequests}
        setSelectedRowId={setSelectedRowId}
      />
    )

    fireEvent.click(screen.getByTestId('clear-network-table'))

    expect(clearWebRequests).toHaveBeenCalledTimes(1)
    // No options means everything is cleared, including pending requests
    expect(clearWebRequests).toHaveBeenCalledWith()
    expect(setSelectedRowId).toHaveBeenCalledWith(null)
  })
})
