import {
  Popover,
  PopoverBackdrop,
  PopoverButton,
  PopoverPanel,
} from '@headlessui/react'
import { useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import { IconButton } from '@/components/IconButton'
import { cn } from '@/lib/cn'

interface IOverflowPopoverProps {
  /** Shown in a row, as far as they fit. Each needs a key */
  items: ReactElement[]
  /** Always behind the "more" button */
  menuItems?: ReactElement[]
}

/** How many of the children are on the first line */
const countOnFirstLine = (row: HTMLElement) => {
  const tops = Array.from(row.children, (child) =>
    child instanceof HTMLElement ? child.offsetTop : 0
  )
  return tops.filter((top) => top === tops[0]).length
}

export const OverflowPopover = (props: IOverflowPopoverProps) => {
  const { items, menuItems = [] } = props
  const rowRef = useRef<HTMLDivElement>(null)
  const [visibleCount, setVisibleCount] = useState(items.length)
  const hiddenItems = [...items.slice(visibleCount), ...menuItems]

  useLayoutEffect(() => {
    const row = rowRef.current
    if (!row) return

    const measure = () => setVisibleCount(countOnFirstLine(row))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      {/* What does not fit wraps to the next line, which is out of sight */}
      <div
        ref={rowRef}
        className="flex-1 min-w-0 h-14 flex flex-wrap gap-x-6 overflow-hidden"
      >
        {items.map((item, index) => (
          <div
            key={item.key}
            className={cn(
              'h-14 flex items-center',
              index >= visibleCount && 'invisible'
            )}
          >
            {item}
          </div>
        ))}
      </div>
      {hiddenItems.length > 0 && (
        <Popover className="relative">
          <PopoverButton as={IconButton} icon="more" label="More" />
          <PopoverBackdrop className="fixed z-50 inset-0 bg-[#0004]" />
          <PopoverPanel className="absolute z-50 right-0 mt-1 flex flex-col items-start gap-4 p-4 rounded-panel border border-line bg-surface-raised shadow-lg">
            {hiddenItems}
          </PopoverPanel>
        </Popover>
      )}
    </>
  )
}
