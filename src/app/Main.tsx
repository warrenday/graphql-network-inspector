import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { SplitPaneLayout } from '@/components/Layout'
import { createCapturePlatform } from '@/capture/platform'
import type { IClearOptions } from '@/capture/types'
import { useGraphqlSubscriptions } from '@/capture/useGraphqlSubscriptions'
import { useNetworkMonitor } from '@/capture/useNetworkMonitor'
import { useSearch } from '@/features/search/useSearch'
import { useNetworkTabs } from '@/features/network/useNetworkTabs'
import { NetworkPanel } from '@/features/network/NetworkPanel'
import { SearchPanel } from '@/features/search/SearchPanel'
import { useOperationFilters } from '@/features/settings/useOperationFilters'
import { useUserSettings } from '@/features/settings/useUserSettings'

export const Main = () => {
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null)
  const [platform] = useState(createCapturePlatform)
  const { operationFilters } = useOperationFilters()
  const [userSettings, setUserSettings] = useUserSettings()
  const [networkRequests, clearWebRequests] = useNetworkMonitor(platform)
  const [subscriptions, clearSubscriptions] = useGraphqlSubscriptions(
    platform,
    {
      isEnabled: operationFilters.subscription,
      urlFilter: userSettings.websocketUrlFilter,
    }
  )
  const { isSearchOpen } = useSearch()
  const { setActiveTab } = useNetworkTabs()

  const clearRequests = useCallback(
    (options?: IClearOptions) => {
      clearWebRequests(options)
      clearSubscriptions(options)
    },
    [clearWebRequests, clearSubscriptions]
  )

  // Pending requests go either way, as the old page can no longer finish them
  const handleNavigated = useEffectEvent((before: number) =>
    clearRequests({ keepFinished: userSettings.isPreserveLogsActive, before })
  )
  useEffect(
    () => platform.onNavigated((before) => handleNavigated(before)),
    [platform]
  )

  return (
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
          subscriptions={subscriptions}
          hasConnections={platform.connections !== null}
          clearWebRequests={clearRequests}
          selectedRowId={selectedRowId}
          setSelectedRowId={setSelectedRowId}
          userSettings={userSettings}
          setUserSettings={setUserSettings}
        />
      }
    />
  )
}
