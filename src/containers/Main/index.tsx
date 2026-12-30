import { useCallback, useEffect, useState } from 'react'
import { SplitPaneLayout } from '@/components/Layout'
import { createCapturePlatform } from '@/capture/platform'
import type { IClearOptions } from '@/capture/types'
import { useGraphqlSubscriptions } from '@/capture/useGraphqlSubscriptions'
import { useNetworkMonitor } from '@/capture/useNetworkMonitor'
import { useSearch } from '@/hooks/useSearch'
import { useNetworkTabs } from '@/hooks/useNetworkTabs'
import { NetworkPanel } from '../NetworkPanel'
import { SearchPanel } from '../SearchPanel'
import { useOperationFilters } from '../../hooks/useOperationFilters'
import { useUserSettings } from '../../hooks/useUserSettings'
import VersionNumber from '../../components/VersionNumber'

export const Main = () => {
  const [selectedRowId, setSelectedRowId] = useState<string | number | null>(
    null
  )
  const [platform] = useState(createCapturePlatform)
  const { operationFilters } = useOperationFilters()
  const [userSettings, setUserSettings] = useUserSettings()
  const [networkRequests, clearWebRequests] = useNetworkMonitor(platform)
  const [webSocketNetworkRequests, clearWebSocketNetworkRequests] =
    useGraphqlSubscriptions(platform, {
      isEnabled: operationFilters.subscription,
      urlFilter: userSettings.websocketUrlFilter,
    })
  const { isSearchOpen } = useSearch()
  const { setActiveTab } = useNetworkTabs()

  const clearRequests = useCallback(
    (options?: IClearOptions) => {
      clearWebRequests(options)
      clearWebSocketNetworkRequests(options)
    },
    [clearWebRequests, clearWebSocketNetworkRequests]
  )

  const { isPreserveLogsActive } = userSettings
  useEffect(
    () =>
      // Pending requests go either way, as the old page can no longer finish them
      platform.onNavigated(() =>
        clearRequests({ keepFinished: isPreserveLogsActive })
      ),
    [platform, clearRequests, isPreserveLogsActive]
  )

  return (
    <>
      <VersionNumber />
      <SplitPaneLayout
        leftPane={
          isSearchOpen ? (
            <SearchPanel
              networkRequests={networkRequests}
              onResultClick={(searchResult, networkTab) => {
                setSelectedRowId(searchResult.networkRequest.id)
                setActiveTab(networkTab)
              }}
            />
          ) : undefined
        }
        rightPane={
          <NetworkPanel
            networkRequests={networkRequests}
            webSocketNetworkRequests={webSocketNetworkRequests}
            clearWebRequests={clearRequests}
            selectedRowId={selectedRowId}
            setSelectedRowId={setSelectedRowId}
            userSettings={userSettings}
            setUserSettings={setUserSettings}
          />
        }
      />
    </>
  )
}
