import { useCallback, useMemo, useState } from 'react'
import * as safeJson from '@/lib/safeJson'
import { CopyButton } from '@/components/CopyButton'
import { CodeView } from '@/components/CodeView'
import { ShareButton } from '../../../components/ShareButton'
import { useFindShortcut } from '@/hooks/useFindShortcut'
import type { ISearchMatches } from '@/hooks/useMark'
import { LocalSearchInput } from '@/components/LocalSearchInput'

interface IResponseRawViewProps {
  response?: string
  onShare?: () => void
}

const useFormatResponse = (response?: string): string => {
  return useMemo(() => {
    if (!response) {
      return '{}'
    }

    // Shown as it was sent when it is not JSON, such as an HTML error page
    const parsedResponse = safeJson.parse<unknown>(response)
    if (!safeJson.isRecord(parsedResponse)) {
      return safeJson.stringify(parsedResponse, 2) || response
    }

    // Extensions are only meta data, such as tracing, and can be huge
    const { extensions, ...rest } = parsedResponse
    return safeJson.stringify(rest, 2)
  }, [response])
}

export const ResponseRawView = (props: IResponseRawViewProps) => {
  const { response, onShare } = props
  const formattedJson = useFormatResponse(response)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<ISearchMatches>({
    matchCount: 0,
    currentIndex: 0,
    goToNext: () => {},
    goToPrevious: () => {},
  })

  // First, because this searches the response and not every request
  const handleSearchOpen = useCallback(() => setIsSearchOpen(true), [])
  useFindShortcut(handleSearchOpen, { isFirst: true })

  const handleSearchClose = useCallback(() => {
    setIsSearchOpen(false)
    setSearchQuery('')
  }, [])

  return (
    <>
      <div className="relative p-4">
        <div className="absolute right-3 top-3 z-10 flex gap-2">
          {onShare && <ShareButton onClick={onShare} />}
          <CopyButton textToCopy={formattedJson} />
        </div>
        <CodeView
          text={formattedJson}
          language={'json'}
          className="p-4"
          searchQuery={isSearchOpen ? searchQuery : undefined}
          onSearchResults={setSearchResults}
        />
      </div>
      {isSearchOpen && (
        <div className="absolute left-0 bottom-0 z-10 w-full">
          <LocalSearchInput
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            {...searchResults}
            onClose={handleSearchClose}
          />
        </div>
      )}
    </>
  )
}
