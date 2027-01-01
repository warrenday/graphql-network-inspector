import type { PropsWithChildren } from 'react'
import { NetworkTabsProvider } from '@/hooks/useNetworkTabs'
import { OperationFiltersProvider } from '@/hooks/useOperationFilters'
import { RequestViewSectionsProvider } from '@/hooks/useRequestViewSections'
import { SearchProvider } from '@/hooks/useSearch'
import { ShareMessageProvider } from '@/hooks/useShareMessage'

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
