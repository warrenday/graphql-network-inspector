import { useEffect, useState } from 'react'
import { Button } from '@/components/Button'
import { EmptyState } from '@/components/EmptyState'
import { useSearch } from '@/features/search/useSearch'
import { useHighlight } from '@/hooks/useHighlight'
import { useLocalMark, useMark, type ISearchMatches } from '@/hooks/useMark'
import { cn } from '@/lib/cn'
import { config } from '@/lib/config'
import { toMegabytes } from '@/lib/toMegabytes'

interface ICodeViewProps {
  text: string
  language: 'graphql' | 'json'
  autoFormat?: boolean
  className?: string
  /** Break long lines. For text that is not laid out */
  isWrapped?: boolean
  /** Look for this, in place of what the search panel is looking for */
  searchQuery?: string
  onSearchResults?: (matches: ISearchMatches) => void
}

const scrollToFirst = ([mark]: HTMLElement[]) => mark?.scrollIntoView()

const CodeRenderer = (props: ICodeViewProps) => {
  const { text, language, autoFormat, className, isWrapped } = props
  const { searchQuery, onSearchResults } = props
  const { markup } = useHighlight(language, text, autoFormat)
  const { activeSearchQuery } = useSearch()

  const globalRef = useMark(activeSearchQuery, markup, scrollToFirst)
  const local = useLocalMark(searchQuery || '', markup)

  // Notify parent of search results if using local search
  const { matches } = local
  useEffect(() => {
    if (searchQuery) onSearchResults?.(matches)
  }, [searchQuery, onSearchResults, matches])

  return (
    <pre className={className}>
      <code
        dangerouslySetInnerHTML={{ __html: markup }}
        className={cn(
          // Firefox freezes for seconds on long code that is inline
          'block font-mono text-body leading-[21px]',
          isWrapped && 'whitespace-pre-wrap wrap-anywhere'
        )}
        ref={searchQuery ? local.ref : globalRef}
      />
    </pre>
  )
}

export const CodeView = (props: ICodeViewProps) => {
  const [isLargeAllowed, setIsLargeAllowed] = useState(false)
  const size = toMegabytes(props.text.length)

  if (size > config.maxUsableResponseSizeMb && !isLargeAllowed) {
    return (
      <EmptyState
        message={`This is ${size} MB, which may take a while to show.`}
        action={
          <Button onClick={() => setIsLargeAllowed(true)}>Show anyway</Button>
        }
      />
    )
  }
  return <CodeRenderer {...props} />
}
