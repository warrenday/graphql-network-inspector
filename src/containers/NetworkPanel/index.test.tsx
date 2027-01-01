import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { NetworkPanel } from './index'
import { render } from '../../test-utils'
import useUserSettings from '@/hooks/useUserSettings'
import { ICompleteNetworkRequest } from '@/helpers/networkHelpers'

jest.mock('@/hooks/useHighlight', () => ({
  useHighlight: () => ({
    markup: '<div>hi</div>',
    loading: false,
  }),
}))

jest.mock('@/services/userSettingsService', () => ({
  getUserSettings: jest.fn(),
  setUserSettings: jest.fn(),
}))

let mockTriggerNavigate: () => void = () => {}

jest.mock('@/services/networkMonitor', () => ({
  onNavigate: (cb: () => void) => {
    mockTriggerNavigate = cb
    return () => {}
  },
}))

const createMockRequest = (
  overrides: Partial<ICompleteNetworkRequest> = {}
): ICompleteNetworkRequest => ({
  id: '1',
  url: 'https://api.example.com/graphql',
  method: 'POST',
  status: 200,
  time: 100,
  request: {
    primaryOperation: {
      operationName: 'GetUser',
      operation: 'query',
    },
    headers: [],
    headersSize: 0,
    body: [{ query: 'query GetUser { user { id } }', variables: {} }],
    bodySize: 100,
  },
  response: {
    headers: [],
    headersSize: 0,
    body: '{}',
    bodySize: 2,
  },
  native: {
    networkRequest: {} as chrome.devtools.network.Request,
    webRequest: {} as chrome.webRequest.WebRequestBodyDetails,
  },
  ...overrides,
})

const createNamedRequest = (operationName: string) =>
  createMockRequest({
    id: operationName,
    request: {
      ...createMockRequest().request,
      primaryOperation: { operationName, operation: 'query' },
    },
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
    const clearWebRequests = jest.fn()
    const setSelectedRowId = jest.fn()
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
    const clearWebRequests = jest.fn()
    render(<NetworkPanelContainer clearWebRequests={clearWebRequests} />)

    act(() => mockTriggerNavigate())
    expect(clearWebRequests).toHaveBeenLastCalledWith({
      clearPending: true,
      clearAll: true,
    })

    fireEvent.click(screen.getByTestId('preserve-log-checkbox'))
    act(() => mockTriggerNavigate())
    expect(clearWebRequests).toHaveBeenLastCalledWith({
      clearPending: true,
      clearAll: false,
    })
  })
})
