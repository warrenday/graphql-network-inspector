import { useMemo } from 'react'
import { searchString } from '@/lib/searchString'

interface IHighlightedTextProps {
  text: string
  highlight: string
}

export const HighlightedText = (props: IHighlightedTextProps) => {
  const { text, highlight } = props
  const { start, match, end } = useMemo(
    () => searchString({ text, search: highlight }),
    [text, highlight]
  )

  return (
    <>
      {start}
      <mark className="font-bold">{match}</mark>
      {end}
    </>
  )
}
