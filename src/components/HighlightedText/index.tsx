import { useMemo } from "react"
import { searchString } from "../../helpers/searchString"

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
      <span className="dark:bg-blue-600 bg-blue-200 font-bold">{match}</span>
      {end}
    </>
  )
}
