import { useCallback, useState } from 'react'
import { Textfield } from '@/components/Textfield'
import { useDebouncedEffect } from '@/hooks/useDebouncedEffect'

interface ISearchInputProps {
  className?: string
  initialQuery: string
  onSearch: (query: string) => void
}

export const SearchInput = (props: ISearchInputProps) => {
  const { initialQuery, onSearch, className } = props
  const [value, setValue] = useState(initialQuery)

  const runSearch = useCallback(() => onSearch(value), [onSearch, value])
  useDebouncedEffect(runSearch)

  return (
    <Textfield
      type="search"
      label="Search headers, requests and responses"
      placeholder="Search full request"
      className={className}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={runSearch}
      onKeyDown={(event) => {
        if (event.key === 'Enter') runSearch()
      }}
      testId="search-input"
      autoFocus
    />
  )
}
