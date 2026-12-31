import { useMemo } from 'react'
import type { INetworkRequest } from '@/capture/types'
import { Bar } from '@/components/Bar'
import { EmptyState } from '@/components/EmptyState'
import { IconButton } from '@/components/IconButton'
import { SearchInput } from '@/components/SearchInput'
import type { NetworkTab } from '@/features/network/useNetworkTabs'
import { getSearchResults, type ISearchResult } from './searchRequests'
import { SearchResults } from './SearchResults'
import { useSearch } from './useSearch'

interface ISearchPanelProps {
  networkRequests: INetworkRequest[]
  onResultClick: (searchResult: ISearchResult, tab: NetworkTab) => void
}

export const SearchPanel = (props: ISearchPanelProps) => {
  const { networkRequests, onResultClick } = props
  const { searchQuery, setSearchQuery, setIsSearchOpen } = useSearch()
  const searchResults = useMemo(
    () => getSearchResults(searchQuery, networkRequests),
    [searchQuery, networkRequests]
  )

  return (
    <div className="flex flex-col h-full bg-surface" data-testid="search-panel">
      <Bar className="border-b">
        <SearchInput
          className="flex-1"
          initialQuery={searchQuery}
          onSearch={setSearchQuery}
        />
        <IconButton
          icon="close"
          label="Close search"
          onClick={() => setIsSearchOpen(false)}
        />
      </Bar>
      <div className="flex-1 min-h-0 overflow-y-auto">
        {searchQuery && searchResults.length === 0 ? (
          <EmptyState message={`No requests contain “${searchQuery}”`} />
        ) : (
          <SearchResults
            searchQuery={searchQuery}
            searchResults={searchResults}
            onResultClick={onResultClick}
          />
        )}
      </div>
    </div>
  )
}
