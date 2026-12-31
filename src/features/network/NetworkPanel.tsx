import { useMemo } from 'react'
import RegexParser from 'regex-parser'
import { Button } from '@/components/Button'
import { EmptyState } from '@/components/EmptyState'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { SplitPaneLayout } from '@/components/Layout'
import type { INetworkRequest, ISubscription } from '@/capture/types'
import { NetworkTable, INetworkTableDataRow } from './NetworkTable'
import { NetworkDetails } from './NetworkDetails'
import { QuickFilters } from './QuickFilters'
import { Toolbar } from '@/features/toolbar/Toolbar'
import { SubscriptionDetails } from './SubscriptionDetails'
import {
  IOperationFilters,
  useOperationFilters,
} from '@/features/settings/useOperationFilters'
import { useDebounce } from '@/hooks/useDebounce'
import type { IUserSettings } from '@/features/settings/useUserSettings'

/** Debounce delay in ms for filter input */
const FILTER_DEBOUNCE_MS = 150

const NO_ERRORS: string[] = []

interface INetworkPanelProps {
  selectedRowId: string | null
  setSelectedRowId: (selectedRowId: string | null) => void
  networkRequests: INetworkRequest[]
  subscriptions: ISubscription[]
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

export const NetworkPanel = (props: INetworkPanelProps) => {
  const {
    networkRequests,
    subscriptions,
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
  const { results: filteredNetworkRequests, errorMessage: filterError } =
    useMemo(
      () =>
        filterNetworkRequests(networkRequests, debouncedFilter, {
          isInverted: userSettings.isInvertFilterActive,
          isRegex: userSettings.isRegexActive,
          operationFilters,
        }),
      [
        networkRequests,
        debouncedFilter,
        userSettings.isInvertFilterActive,
        userSettings.isRegexActive,
        operationFilters,
      ]
    )

  const visibleSubscriptions = useMemo(() => {
    if (operationFilters.subscription) {
      return subscriptions
    } else {
      return []
    }
  }, [operationFilters.subscription, subscriptions])

  const selectedRequest = networkRequests.find(
    (request) => request.id === selectedRowId
  )

  const selectedSubscription = subscriptions.find(
    (request) => request.id === selectedRowId
  )

  const isRequestSelected = Boolean(selectedRequest || selectedSubscription)

  const tableData = useMemo((): INetworkTableDataRow[] => {
    const rows = [
      ...filteredNetworkRequests.map((networkRequest) => {
        const { id, startedAt, status, time, url, request, response } =
          networkRequest
        const { operationName = '', operation } = request.primaryOperation
        return {
          id,
          startedAt,
          type: operation,
          name: operationName,
          total: request.body.length,
          status,
          size: response?.bodySize,
          time: response && time,
          url,
          errors: response?.errors ?? NO_ERRORS,
        }
      }),
      ...visibleSubscriptions.map(({ id, startedAt, status, url }) => ({
        id,
        startedAt,
        type: 'subscription' as const,
        name: 'subscription',
        total: 1,
        status,
        url,
        errors: NO_ERRORS,
      })),
    ]
    return rows.sort((a, b) => a.startedAt - b.startedAt)
  }, [filteredNetworkRequests, visibleSubscriptions])

  const hasHiddenRequests =
    networkRequests.length + subscriptions.length > 0 && tableData.length === 0

  const emptyState = hasHiddenRequests ? (
    <EmptyState
      message={filterError ?? 'No requests match your filters'}
      action={
        userSettings.filter && (
          <Button onClick={() => setUserSettings({ filter: '' })}>
            Clear filter
          </Button>
        )
      }
    />
  ) : (
    <EmptyState message={filterError ?? 'No requests have been detected'} />
  )

  const handleClose = () => setSelectedRowId(null)

  return (
    <div className="h-full flex flex-col">
      <Toolbar
        userSettings={userSettings}
        onChange={setUserSettings}
        isFilterInvalid={filterError !== undefined}
        onClear={() => {
          setSelectedRowId(null)
          clearWebRequests()
        }}
      />
      <div className="flex-1 min-h-0">
        <SplitPaneLayout
          leftPane={
            <NetworkTable
              data={tableData}
              emptyState={emptyState}
              selectedRowId={selectedRowId}
              onRowSelect={setSelectedRowId}
            />
          }
          rightPane={
            isRequestSelected ? (
              // One broken message must not take the list down with it
              <ErrorBoundary resetKey={selectedRowId ?? undefined}>
                {selectedRequest && (
                  <NetworkDetails
                    data={selectedRequest}
                    onClose={handleClose}
                  />
                )}
                {selectedSubscription && (
                  <SubscriptionDetails
                    showFullMessage={
                      userSettings.shouldShowFullWebsocketMessage
                    }
                    newestFirst={userSettings.isNewestFirstActive}
                    data={selectedSubscription}
                    onClose={handleClose}
                  />
                )}
              </ErrorBoundary>
            ) : undefined
          }
        />
      </div>
      <QuickFilters />
    </div>
  )
}
