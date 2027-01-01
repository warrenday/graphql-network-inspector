import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Mark from 'mark.js'

/** What a search inside a piece of code found, and how to move through it */
export interface ISearchMatches {
  matchCount: number
  currentIndex: number
  goToNext: () => void
  goToPrevious: () => void
}

/**
 * Mark every place a text appears in an element.
 *
 * @param searchQuery the text to look for. Nothing is marked when it is empty
 * @param content what the element shows, so the marks return when that changes
 * @param onDone called with the marks, in order
 * @returns ref for the element
 */
export const useMark = <T extends HTMLElement>(
  searchQuery: string,
  content?: string,
  onDone?: (marks: HTMLElement[]) => void
) => {
  const ref = useRef<T>(null)

  useEffect(() => {
    const element = ref.current
    if (!element || !searchQuery) {
      onDone?.([])
      return
    }

    const mark = new Mark(element)
    mark.mark(searchQuery, {
      caseSensitive: false,
      separateWordSearch: false,
      done: () => onDone?.([...element.querySelectorAll('mark')]),
    })

    return () => {
      mark.unmark()
    }
  }, [searchQuery, content, onDone])

  return ref
}

/** Like useMark, and keeps track of one mark to move to the next or previous */
export const useLocalMark = <T extends HTMLElement>(
  searchQuery: string,
  content?: string
) => {
  const [marks, setMarks] = useState<HTMLElement[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)

  const handleDone = useCallback((newMarks: HTMLElement[]) => {
    setMarks(newMarks)
    setCurrentIndex(0)
  }, [])
  const ref = useMark<T>(searchQuery, content, handleDone)

  useEffect(() => {
    const current = marks[currentIndex]
    if (!current) return
    current.classList.add('is-current')
    current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return () => current.classList.remove('is-current')
  }, [marks, currentIndex])

  const matches = useMemo((): ISearchMatches => {
    const matchCount = marks.length
    const move = (step: number) => {
      if (!matchCount) return
      setCurrentIndex((index) => (index + step + matchCount) % matchCount)
    }
    return {
      matchCount,
      currentIndex,
      goToNext: () => move(1),
      goToPrevious: () => move(-1),
    }
  }, [marks, currentIndex])

  return { ref, matches }
}
