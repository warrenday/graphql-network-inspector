import {
  PropsWithChildren,
  useState,
  createContext,
  useContext,
  useCallback,
} from 'react'
import { useFindShortcut } from '@/hooks/useFindShortcut'

const SearchContext = createContext<{
  searchQuery: string
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>
  isSearchOpen: boolean
  setIsSearchOpen: React.Dispatch<React.SetStateAction<boolean>>
}>({
  searchQuery: '',
  setSearchQuery: () => null,
  isSearchOpen: false,
  setIsSearchOpen: () => null,
})

export const SearchProvider = ({ children }: PropsWithChildren) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)

  const handleSearchStart = useCallback(() => {
    setIsSearchOpen(true)
  }, [setIsSearchOpen])
  useFindShortcut(handleSearchStart)

  return (
    <SearchContext.Provider
      value={{
        searchQuery,
        setSearchQuery,
        isSearchOpen,
        setIsSearchOpen,
      }}
    >
      {children}
    </SearchContext.Provider>
  )
}

export const useSearch = () => {
  const { searchQuery, setSearchQuery, isSearchOpen, setIsSearchOpen } =
    useContext(SearchContext)

  return {
    searchQuery,
    setSearchQuery,
    isSearchOpen,
    setIsSearchOpen,
  }
}
