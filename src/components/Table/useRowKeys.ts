import { useEffect, type RefObject } from 'react'

interface IArgs {
  tableRef: RefObject<HTMLElement | null>
  rowCount: number
  /** -1 for no selection */
  selectedIndex: number
  onSelect: (index: number) => void
  onUnselect: () => void
  onExpand: (index: number, isExpanded: boolean) => void
}

const getNextIndex = (key: string, index: number, rowCount: number) => {
  switch (key) {
    case 'ArrowUp':
      return index - 1
    case 'ArrowDown':
      return index + 1
    case 'Home':
      return 0
    case 'End':
      return rowCount - 1
    default:
      return undefined
  }
}

/**
 * Move through the rows with the keyboard. Works while the table has focus, and
 * while nothing has, so the keys keep their meaning in fields and other panes.
 */
export const useRowKeys = (args: IArgs) => {
  const { tableRef, rowCount, selectedIndex } = args
  const { onSelect, onUnselect, onExpand } = args

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const { target, key } = event
      const isOurs =
        target === document.body || tableRef.current?.contains(target as Node)
      const hasModifier =
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
      if (!isOurs || hasModifier) return

      if (key === 'Escape' && selectedIndex !== -1) {
        // Otherwise Chrome opens the console
        event.preventDefault()
        event.stopPropagation()
        return onUnselect()
      }
      const isSideways = key === 'ArrowLeft' || key === 'ArrowRight'
      if (isSideways && selectedIndex !== -1) {
        return onExpand(selectedIndex, key === 'ArrowRight')
      }
      const index = getNextIndex(key, selectedIndex, rowCount)
      if (index === undefined) return
      event.preventDefault()
      if (index >= 0 && index < rowCount) onSelect(index)
    }

    const { body } = document
    body.addEventListener('keydown', handleKeyDown)
    return () => body.removeEventListener('keydown', handleKeyDown)
  }, [tableRef, rowCount, selectedIndex, onSelect, onUnselect, onExpand])
}
