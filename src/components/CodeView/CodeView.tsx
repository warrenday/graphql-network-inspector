import React, { useEffect } from 'react'
import { useHighlight } from '@/hooks/useHighlight'
import { useByteSize } from '@/hooks/useBytes'
import { useMarkSearch, useLocalMark } from '@/hooks/useMark'
import { config } from '../../config'
import classes from './CodeView.module.css'

interface ICodeViewProps {
  text: string
  language: 'graphql' | 'json'
  autoFormat?: boolean
  className?: string
  searchQuery?: string
  onSearchResults?: (results: {
    matchCount: number
    currentIndex: number
    goToNext: () => void
    goToPrevious: () => void
  }) => void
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

  // TODO
  // When mark returns results. Show a component to jump to the next/previous
  // When the component renders also jump to the first result.

  // Use local search if searchQuery is provided, otherwise use global search
  const globalRef = useMarkSearch(markup)
  const localMarkResult = useLocalMark(searchQuery || '', markup)

  const ref = searchQuery ? localMarkResult.ref : globalRef

  // Notify parent of search results if using local search
  useEffect(() => {
    if (searchQuery && onSearchResults) {
      onSearchResults({
        matchCount: localMarkResult.matchCount,
        currentIndex: localMarkResult.currentIndex,
        goToNext: localMarkResult.goToNext,
        goToPrevious: localMarkResult.goToPrevious,
      })
    }
  }, [
    searchQuery,
    onSearchResults,
    localMarkResult.matchCount,
    localMarkResult.currentIndex,
    localMarkResult.goToNext,
    localMarkResult.goToPrevious,
  ])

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
  const size = useByteSize(text.length, { unit: 'mb' })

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
