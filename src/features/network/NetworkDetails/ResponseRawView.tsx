import { useCallback, useMemo, useState } from 'react'
import { Button } from '@/components/Button'
import { CodeView } from '@/components/CodeView'
import { CopyButton } from '@/components/CopyButton'
import { EmptyState } from '@/components/EmptyState'
import { LocalSearchInput } from '@/components/LocalSearchInput'
import { DetailsLayout } from '@/features/network/DetailsLayout'
import { useFindShortcut } from '@/hooks/useFindShortcut'
import type { ISearchMatches } from '@/hooks/useMark'
import * as safeJson from '@/lib/safeJson'
import { ShareButton } from './ShareButton'

interface IResponseRawViewProps {
  /** The text as it was received. Undefined until it arrives */
  response?: string
  autoFormat: boolean
  onAutoFormatChange: (autoFormat: boolean) => void
  onShare?: () => void
}

const NO_MATCHES: ISearchMatches = {
  matchCount: 0,
  currentIndex: 0,
  goToNext: () => {},
  goToPrevious: () => {},
}

export const ResponseRawView = (props: IResponseRawViewProps) => {
  const { response, autoFormat, onAutoFormatChange, onShare } = props
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState(NO_MATCHES)

  // Undefined when it is not JSON, such as an HTML error page
  const formatted = useMemo(
    () => safeJson.stringify(safeJson.parse(response), 2) || undefined,
    [response]
  )
  const isFormatted = autoFormat && formatted !== undefined
  const text = isFormatted ? formatted : response

  // First, because this searches the response and not every request
  const handleSearchOpen = useCallback(() => setIsSearchOpen(true), [])
  useFindShortcut(handleSearchOpen, { isFirst: true })

  const handleSearchClose = () => {
    setIsSearchOpen(false)
    setSearchQuery('')
  }

  if (text === undefined) {
    return <EmptyState message="Waiting for the response" />
  }
  if (!text) return <EmptyState message="The response is empty" />

  return (
    <DetailsLayout
      toolbar={
        <>
          <div className="mr-auto">
            {formatted !== undefined && (
              <Button
                variant="ghost"
                icon="code"
                isPressed={autoFormat}
                onClick={() => onAutoFormatChange(!autoFormat)}
              >
                Auto Format
              </Button>
            )}
          </div>
          <CopyButton description="Copy raw response" textToCopy={text} />
          <ShareButton onShare={onShare} />
        </>
      }
      footer={
        isSearchOpen && (
          <LocalSearchInput
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            {...searchResults}
            onClose={handleSearchClose}
          />
        )
      }
    >
      <CodeView
        text={text}
        language="json"
        isWrapped={!isFormatted}
        className="p-4"
        searchQuery={isSearchOpen ? searchQuery : undefined}
        onSearchResults={setSearchResults}
      />
    </DetailsLayout>
  )
}
