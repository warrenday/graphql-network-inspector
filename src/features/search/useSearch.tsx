import {
  createContext,
  useCallback,
  useContext,
  useState,
  type PropsWithChildren,
} from 'react'
import { useFindShortcut } from '@/hooks/useFindShortcut'

interface ISearchContext {
  /** Kept while the search panel is closed, for when it opens again */
  searchQuery: string
  setSearchQuery: (query: string) => void
  isSearchOpen: boolean
  setIsSearchOpen: (isOpen: boolean) => void
  /** What to mark now. Empty while the search panel is closed */
  activeSearchQuery: string
}

const SearchContext = createContext<ISearchContext>({
  searchQuery: '',
  setSearchQuery: () => {},
  isSearchOpen: false,
  setIsSearchOpen: () => {},
  activeSearchQuery: '',
})

export const SearchProvider = ({ children }: PropsWithChildren) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)

  const openSearch = useCallback(() => setIsSearchOpen(true), [])
  useFindShortcut(openSearch)

  return (
    <SearchContext.Provider
      value={{
        searchQuery,
        setSearchQuery,
        isSearchOpen,
        setIsSearchOpen,
        activeSearchQuery: isSearchOpen ? searchQuery : '',
      }}
    >
      {children}
    </SearchContext.Provider>
  )
}

export const useSearch = () => useContext(SearchContext)
