import type { KeyboardEvent } from 'react'
import { Bar } from '@/components/Bar'
import { IconButton } from '@/components/IconButton'
import { Textfield } from '@/components/Textfield'
import type { ISearchMatches } from '@/hooks/useMark'

interface ILocalSearchInputProps extends ISearchMatches {
  searchQuery: string
  onSearchChange: (query: string) => void
  onClose: () => void
}

export const LocalSearchInput = (props: ILocalSearchInputProps) => {
  const { searchQuery, onSearchChange, onClose } = props
  const { matchCount, currentIndex, goToNext, goToPrevious } = props
  const hasMatches = matchCount > 0

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (event.shiftKey) goToPrevious()
      else goToNext()
    }
    if (event.key === 'Escape') {
      // Otherwise Chrome opens the console
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }
  }

  return (
    <Bar className="border-t">
      <Textfield
        type="search"
        label="Find in response"
        placeholder="Find in response"
        className="flex-1 max-w-120"
        value={searchQuery}
        onChange={(event) => onSearchChange(event.target.value)}
        onKeyDown={handleKeyDown}
        testId="local-search-input"
        autoFocus
      />
      <span aria-live="polite" className="min-w-26 text-fg-muted">
        {searchQuery &&
          (hasMatches ? `${currentIndex + 1} of ${matchCount}` : 'No matches')}
      </span>
      <div className="flex ml-auto">
        <IconButton
          icon="up"
          label="Previous match (Shift+Enter)"
          disabled={!hasMatches}
          onClick={goToPrevious}
          testId="search-previous"
        />
        <IconButton
          icon="down"
          label="Next match (Enter)"
          disabled={!hasMatches}
          onClick={goToNext}
          testId="search-next"
        />
        <IconButton
          icon="close"
          label="Close (Esc)"
          onClick={onClose}
          testId="search-close"
        />
      </div>
    </Bar>
  )
}
