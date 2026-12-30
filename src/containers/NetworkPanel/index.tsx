import { useMemo } from 'react'
import RegexParser from 'regex-parser'
import { SplitPaneLayout } from '@/components/Layout'
import type { INetworkRequest, ISubscription } from '@/capture/types'
import { NetworkTable, INetworkTableDataRow } from './NetworkTable'
import { NetworkDetails } from './NetworkDetails'
import { Toolbar } from '../Toolbar'
import WebSocketNetworkDetails from './WebSocketNetworkDetails'
import {
  IOperationFilters,
  useOperationFilters,
} from '../../hooks/useOperationFilters'
import { useDebounce } from '@/hooks/useDebounce'
import type { IUserSettings } from '@/hooks/useUserSettings'

/** Debounce delay in ms for filter input */
const FILTER_DEBOUNCE_MS = 150

const NO_ERRORS: string[] = []

interface NetworkPanelProps {
  selectedRowId: string | number | null
  setSelectedRowId: (selectedRowId: string | number | null) => void
  networkRequests: INetworkRequest[]
  webSocketNetworkRequests: ISubscription[]
  clearWebRequests: () => void
  userSettings: IUserSettings
  setUserSettings: (userSettings: Partial<IUserSettings>) => void
}

const parseRegex = (text: string) => {
  try {
    return { regex: RegexParser(text) }
  } catch (error) {
    return {
      errorMessage: error instanceof Error ? error.message : 'Invalid Regex',
    }
  }
}

const filterNetworkRequests = (
  networkRequests: INetworkRequest[],
  filterValue: string,
  options: {
    isInverted: boolean
    isRegex: boolean
    operationFilters: IOperationFilters
  }
): { results: INetworkRequest[]; errorMessage?: string } => {
  const { regex, errorMessage } =
    options.isRegex && filterValue ? parseRegex(filterValue) : {}
  if (errorMessage) {
    return { results: [], errorMessage }
  }

  const results = networkRequests.filter((networkRequest) => {
    const { operationName = '', operation } =
      networkRequest.request.primaryOperation

    if (!options.operationFilters[operation]) {
      return false
    }

    const isMatch = options.isRegex
      ? operationName.search(regex ?? '') !== -1
      : operationName.toLowerCase().includes(filterValue.toLowerCase())

    return options.isInverted ? !isMatch : isMatch
  })

  return { results }
}

export const NetworkPanel = (props: NetworkPanelProps) => {
  const {
    networkRequests,
    webSocketNetworkRequests,
    clearWebRequests,
    selectedRowId,
    setSelectedRowId,
    userSettings,
    setUserSettings,
  } = props

  const { operationFilters } = useOperationFilters()

  // Debounced filter value for performance with large datasets
  const debouncedFilter = useDebounce(userSettings.filter, FILTER_DEBOUNCE_MS)

  // Memoize filter results to avoid recomputation on unrelated state changes
  const { results: filteredNetworkRequests, errorMessage: filterError } = useMemo(
    () =>
      filterNetworkRequests(networkRequests, debouncedFilter, {
        isInverted: userSettings.isInvertFilterActive,
        isRegex: userSettings.isRegexActive,
        operationFilters,
      }),
    [networkRequests, debouncedFilter, userSettings.isInvertFilterActive, userSettings.isRegexActive, operationFilters]
  )

  const filteredWebsocketNetworkRequests = useMemo(() => {
    if (operationFilters.subscription) {
      return webSocketNetworkRequests
    } else {
      return []
    }
  }, [operationFilters.subscription, webSocketNetworkRequests])

  const selectedRequest = networkRequests.find(
    (request) => request.id === selectedRowId
  )

  const selectedWebSocketRequest = webSocketNetworkRequests.find(
    (request) => request.id === selectedRowId
  )

  const isRequestSelected = Boolean(selectedRequest || selectedWebSocketRequest)

  const networkTableData = useMemo((): INetworkTableDataRow[] => {
    return filteredNetworkRequests.map((networkRequest) => {
      const { operationName = '', operation } =
        networkRequest.request.primaryOperation
      return {
        id: networkRequest.id,
        type: operation,
        name: operationName,
        total: networkRequest.request.body.length,
        status: networkRequest.status,
        size: networkRequest.response?.bodySize || 0,
        time: networkRequest.time,
        url: networkRequest.url,
        errors: networkRequest.response?.errors ?? NO_ERRORS,
      }
    })
  }, [filteredNetworkRequests])

  const websocketTableData = useMemo((): INetworkTableDataRow[] => {
    return filteredWebsocketNetworkRequests.map((websocketRequest) => {
      return {
        id: websocketRequest.id,
        type: 'subscription',
        name: 'subscription',
        total: 1,
        status: websocketRequest.status,
        size: 0,
        time: 0,
        url: websocketRequest.url,
        errors: NO_ERRORS,
      }
    })
  }, [filteredWebsocketNetworkRequests])

  const combinedTableData = useMemo(() => {
    return [...websocketTableData, ...networkTableData]
  }, [networkTableData, websocketTableData])

  return (
    <SplitPaneLayout
      header={
        <Toolbar
          filterValue={userSettings.filter}
          onFilterValueChange={(newFilter) => {
            setUserSettings({ filter: newFilter })
          }}
          preserveLogs={userSettings.isPreserveLogsActive}
          onPreserveLogsChange={(isPreserveLogsActive) => {
            setUserSettings({ isPreserveLogsActive })
          }}
          inverted={userSettings.isInvertFilterActive}
          onInvertedChange={(isInvertFilterActive) => {
            setUserSettings({ isInvertFilterActive })
          }}
          regexActive={userSettings.isRegexActive}
          onRegexActiveChange={(isRegexActive) => {
            setUserSettings({ isRegexActive })
          }}
          websocketUrlFilter={userSettings.websocketUrlFilter}
          onWebsocketUrlFilterChange={(websocketUrlFilter) => {
            setUserSettings({ websocketUrlFilter })
          }}
          showFullWebsocketMessage={userSettings.shouldShowFullWebsocketMessage}
          onShowFullWebsocketMessageChange={(shouldShowFullWebsocketMessage) => {
            setUserSettings({ shouldShowFullWebsocketMessage })
          }}
          newestFirst={userSettings.isNewestFirstActive}
          onNewestFirstChange={(isNewestFirstActive) => {
            setUserSettings({ isNewestFirstActive })
          }}
          onClear={() => {
            setSelectedRowId(null)
            clearWebRequests()
          }}
        />
      }
      leftPane={
        <NetworkTable
          data={combinedTableData}
          error={filterError}
          selectedRowId={selectedRowId}
          onRowClick={setSelectedRowId}
          onRowSelect={setSelectedRowId}
        />
      }
      rightPane={
        isRequestSelected ? (
          <div
            className="dark:bg-gray-900 border-l border-gray-300 dark:border-gray-600 h-full"
            style={{ minWidth: 200 }}
          >
            {selectedRequest && (
              <NetworkDetails
                data={selectedRequest}
                onClose={() => {
                  setSelectedRowId(null)
                }}
              />
            )}
            {selectedWebSocketRequest && (
              <WebSocketNetworkDetails
                showFullMessage={userSettings.shouldShowFullWebsocketMessage}
                newestFirst={userSettings.isNewestFirstActive}
                data={selectedWebSocketRequest}
                onClose={() => {
                  setSelectedRowId(null)
                }}
              />
            )}
          </div>
        ) : undefined
      }
    />
  )
}
