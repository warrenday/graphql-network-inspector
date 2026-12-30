import React, { useEffect } from 'react'
import { useHighlight } from '@/hooks/useHighlight'
import { byteSize } from '@/helpers/byteSize'
import { useMarkSearch, useLocalMark, type ISearchMatches } from '@/hooks/useMark'
import { config } from '../../config'
import classes from './CodeView.module.css'

interface ICodeViewProps {
  text: string
  language: 'graphql' | 'json'
  autoFormat?: boolean
  className?: string
  searchQuery?: string
  onSearchResults?: (matches: ISearchMatches) => void
}

const CodeTooLargeMessage = () => {
  return (
    <div className="dark:text-white">
      The response payload is too large to display.
    </div>
  )
}

const CodeRenderer = (props: ICodeViewProps) => {
  const { text, language, autoFormat, searchQuery, onSearchResults } = props
  const { markup } = useHighlight(language, text, autoFormat)

  // Use local search if searchQuery is provided, otherwise use global search
  const globalRef = useMarkSearch(markup)
  const localMark = useLocalMark(searchQuery || '', markup)

  const ref = searchQuery ? localMark.ref : globalRef

  // Notify parent of search results if using local search
  const { matches } = localMark
  useEffect(() => {
    if (searchQuery) onSearchResults?.(matches)
  }, [searchQuery, onSearchResults, matches])

  return (
    <pre>
      <code
        dangerouslySetInnerHTML={{ __html: markup }}
        className={classes.container}
        ref={ref}
      />
    </pre>
  )
}

export const CodeView = (props: ICodeViewProps) => {
  const {
    text,
    language,
    autoFormat,
    className,
    searchQuery,
    onSearchResults,
  } = props
  const size = byteSize(text.length, { unit: 'mb' })

  return (
    <div className={className}>
      {size > config.maxUsableResponseSizeMb ? (
        <CodeTooLargeMessage />
      ) : (
        <CodeRenderer
          autoFormat={autoFormat}
          text={text}
          language={language}
          searchQuery={searchQuery}
          onSearchResults={onSearchResults}
        />
      )}
    </div>
  )
}
