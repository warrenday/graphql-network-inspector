import { useCallback, useMemo, useState } from 'react'
import RegexParser from 'regex-parser'
import { Button } from '@/components/Button'
import { EmptyState } from '@/components/EmptyState'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { SplitPaneLayout } from '@/components/Layout'
import type { INetworkRequest, ISubscription } from '@/capture/types'
import { NetworkTable } from './NetworkTable'
import { createTableRows, parseRowId, withoutStreams } from './tableRows'
import { NetworkDetails } from './NetworkDetails'
import { QuickFilters } from './QuickFilters'
import { Toolbar } from '@/features/toolbar/Toolbar'
import { SubscriptionDetails } from './SubscriptionDetails'
import {
  IOperationFilters,
  useOperationFilters,
} from '@/features/settings/useOperationFilters'
import { useDebounce } from '@/hooks/useDebounce'
import type { IOperationDetails } from '@/graphql/parseRequest'
import type { IUserSettings } from '@/features/settings/useUserSettings'

/** Debounce delay in ms for filter input */
const FILTER_DEBOUNCE_MS = 150

interface INetworkPanelProps {
  selectedRowId: string | null
  setSelectedRowId: (selectedRowId: string | null) => void
  networkRequests: INetworkRequest[]
  subscriptions: ISubscription[]
  clearWebRequests: () => void
  /** Whether this browser can show live subscriptions */
  hasConnections: boolean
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

interface IFilterOptions {
  text: string
  isInverted: boolean
  isRegex: boolean
  operationFilters: IOperationFilters
}

/** Decides what to show by name and type. A batch needs one that matches */
const createFilter = (options: IFilterOptions) => {
  const { text, isInverted, isRegex, operationFilters } = options
  const { regex, errorMessage } = isRegex && text ? parseRegex(text) : {}
  const isMatch = (name: string) =>
    isRegex
      ? name.search(regex ?? '') !== -1
      : name.toLowerCase().includes(text.toLowerCase())

  return {
    errorMessage,
    isShown: (operations: IOperationDetails[]) => {
      if (errorMessage) return false
      const shown = operations.filter(
        ({ operation }) => operationFilters[operation]
      )
      const hasMatch = shown.some(({ operationName }) => isMatch(operationName))
      return shown.length > 0 && hasMatch !== isInverted
    },
  }
}

export const NetworkPanel = (props: INetworkPanelProps) => {
  const {
    networkRequests,
    subscriptions,
    hasConnections,
    clearWebRequests,
    selectedRowId,
    setSelectedRowId,
    userSettings,
    setUserSettings,
  } = props

  const { operationFilters } = useOperationFilters()

  // Debounced filter value for performance with large datasets
  const debouncedFilter = useDebounce(userSettings.filter, FILTER_DEBOUNCE_MS)

  const { isInvertFilterActive, isRegexActive } = userSettings
  const { isShown, errorMessage: filterError } = useMemo(
    () =>
      createFilter({
        text: debouncedFilter,
        isInverted: isInvertFilterActive,
        isRegex: isRegexActive,
        // Off by default only because of the banner that a debugger shows
        operationFilters: hasConnections
          ? operationFilters
          : { ...operationFilters, subscription: true },
      }),
    [
      debouncedFilter,
      isInvertFilterActive,
      isRegexActive,
      operationFilters,
      hasConnections,
    ]
  )

  /** Batches whose operations each have a row */
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set())
  const handleRowExpand = useCallback((id: string, isExpanded: boolean) => {
    setExpandedIds((ids) => {
      const others = [...ids].filter((other) => other !== id)
      return new Set(isExpanded ? [...others, id] : others)
    })
  }, [])

  const tableData = useMemo(
    () =>
      createTableRows(
        withoutStreams(networkRequests, subscriptions).filter(({ request }) =>
          isShown(request.operations)
        ),
        subscriptions.filter(({ name }) =>
          isShown([{ operationName: name, operation: 'subscription' }])
        ),
        expandedIds
      ),
    [networkRequests, subscriptions, isShown, expandedIds]
  )

  const { requestId, operationIndex } = parseRowId(selectedRowId)
  const selectedRequest = networkRequests.find(({ id }) => id === requestId)
  const selectedSubscription = subscriptions.find(({ id }) => id === requestId)
  const isRequestSelected = Boolean(selectedRequest || selectedSubscription)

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
        hasConnections={hasConnections}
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
              onRowExpand={handleRowExpand}
            />
          }
          rightPane={
            isRequestSelected ? (
              // One broken message must not take the list down with it
              <ErrorBoundary resetKey={selectedRowId ?? undefined}>
                {selectedRequest && (
                  <NetworkDetails
                    data={selectedRequest}
                    operationIndex={operationIndex}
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
      <QuickFilters hasConnections={hasConnections} />
    </div>
  )
}
