import type { PropsWithChildren } from 'react'
import { NetworkTabsProvider } from '@/features/network/useNetworkTabs'
import { OperationFiltersProvider } from '@/features/settings/useOperationFilters'
import { RequestViewSectionsProvider } from '@/features/network/useRequestViewSections'
import { SearchProvider } from '@/features/search/useSearch'
import { ShareMessageProvider } from '@/features/share/useShareMessage'

/** Every context the app needs. Tests use it too, through test/render.tsx */
export const AppProviders = ({ children }: PropsWithChildren) => (
  <ShareMessageProvider>
    <OperationFiltersProvider>
      <NetworkTabsProvider>
        <RequestViewSectionsProvider>
          <SearchProvider>{children}</SearchProvider>
        </RequestViewSectionsProvider>
      </NetworkTabsProvider>
    </OperationFiltersProvider>
  </ShareMessageProvider>
)
