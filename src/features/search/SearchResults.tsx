import type { INetworkRequest } from '@/capture/types'
import { HighlightedText } from '@/components/HighlightedText'
import type { NetworkTab } from '@/features/network/useNetworkTabs'
import {
  getHeaderSearchContent,
  getRequestSearchContent,
  getResponseSearchContent,
} from './getSearchContent'
import type { ISearchResult } from './searchRequests'

/** Where a match can be, and the tab that shows it */
const PLACES: {
  key: keyof ISearchResult['matches']
  title: string
  tab: NetworkTab
  getContent: (networkRequest: INetworkRequest) => string
}[] = [
  {
    key: 'headers',
    title: 'Header',
    tab: 'headers',
    getContent: getHeaderSearchContent,
  },
  {
    key: 'request',
    title: 'Request',
    tab: 'request',
    getContent: getRequestSearchContent,
  },
  {
    key: 'response',
    title: 'Response',
    tab: 'response-raw',
    getContent: getResponseSearchContent,
  },
]

interface ISearchResultsProps {
  searchQuery: string
  searchResults: ISearchResult[]
  onResultClick: (searchResult: ISearchResult, tab: NetworkTab) => void
}

export const SearchResults = (props: ISearchResultsProps) => {
  const { searchQuery, searchResults, onResultClick } = props

  return (
    <ul className="py-2 space-y-2">
      {searchResults.map((searchResult, index) => {
        const { networkRequest, matches } = searchResult
        const { operationName } = networkRequest.request.primaryOperation

        return (
          <li key={networkRequest.id} data-testid={`search-results-${index}`}>
            <h3 className="px-2 py-0.5 font-bold truncate">{operationName}</h3>
            {PLACES.filter(({ key }) => matches[key]).map(
              ({ key, title, tab, getContent }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onResultClick(searchResult, tab)}
                  className="flex w-full gap-3 px-2 py-0.5 text-left hover:bg-surface-hover"
                >
                  <span className="shrink-0 text-fg-muted">{title}</span>
                  <span className="truncate">
                    <HighlightedText
                      text={getContent(networkRequest)}
                      highlight={searchQuery}
                    />
                  </span>
                </button>
              )
            )}
          </li>
        )
      })}
    </ul>
  )
}
