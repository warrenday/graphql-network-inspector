import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { NetworkPanel } from './index'
import { getInstalledFake } from '@test/fakeChrome'
import { render } from '@test/render'
import { aCompleteRequest } from '@test/requests'
import useUserSettings from '@/hooks/useUserSettings'
import { ICompleteNetworkRequest } from '@/helpers/networkHelpers'

const createNamedRequest = (operationName: string) =>
  aCompleteRequest({
    request: { primaryOperation: { operationName, operation: 'query' } },
  })

const REGEX_ERROR = 'Invalid regular expression: /++/: Nothing to repeat'

interface NetworkPanelContainerProps {
  networkRequests?: ICompleteNetworkRequest[]
  setSelectedRowId?: (id: string | number | null) => void
  clearWebRequests?: () => void
}

const NetworkPanelContainer = ({
  networkRequests = [],
  setSelectedRowId = () => {},
  clearWebRequests = () => {},
}: NetworkPanelContainerProps) => {
  const [userSettings, setUserSettings] = useUserSettings()

  return (
    <NetworkPanel
      userSettings={userSettings}
      setUserSettings={setUserSettings}
      selectedRowId={null}
      setSelectedRowId={setSelectedRowId}
      networkRequests={networkRequests}
      webSocketNetworkRequests={[]}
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
  })

  it('treats the filter as plain text when regex mode is off', async () => {
    renderWithRequests()
    expect(getOperationNames()).toEqual(['GetUser', 'GetPosts'])

    setFilter('++')

    await waitFor(() => expect(getOperationNames()).toEqual([]))
    expect(screen.queryByText(REGEX_ERROR)).not.toBeInTheDocument()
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

  it('clears only pending requests on navigation when preserve log is on', () => {
    const clearWebRequests = vi.fn()
    render(<NetworkPanelContainer clearWebRequests={clearWebRequests} />)

    act(() => void getInstalledFake()?.navigate())
    expect(clearWebRequests).toHaveBeenLastCalledWith({
      clearPending: true,
      clearAll: true,
    })

    fireEvent.click(screen.getByTestId('preserve-log-checkbox'))
    act(() => void getInstalledFake()?.navigate())
    expect(clearWebRequests).toHaveBeenLastCalledWith({
      clearPending: true,
      clearAll: false,
    })
  })
})
