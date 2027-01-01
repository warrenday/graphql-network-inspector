import { useEffect } from 'react'

interface IOptions {
  /** Answer before anything else on the page that listens for it */
  isFirst?: boolean
}

/** Run a callback on Ctrl+F or Cmd+F, in place of the browser's own search */
export const useFindShortcut = (
  callback: () => void,
  { isFirst = false }: IOptions = {}
) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'KeyF' || !(event.metaKey || event.ctrlKey)) return
      event.preventDefault()
      event.stopPropagation()
      callback()
    }

    // The devtools listen on the document, so it has to be stopped before that
    const { body } = document
    body.addEventListener('keydown', handleKeyDown, isFirst)
    return () => body.removeEventListener('keydown', handleKeyDown, isFirst)
  }, [callback, isFirst])
}
