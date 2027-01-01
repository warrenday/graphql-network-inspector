import { cn } from '@/lib/cn'
import React, { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/Button'
import { ChevronIcon } from '@/components/Icons/ChevronIcon'
import { Popover } from '@/components/Popover'

interface IOverflowPopoverProps {
  className?: string
  items: React.ReactNode[]
}

interface IItemProps {
  isVisible?: boolean
  children?: React.ReactNode
}

export const Item = React.forwardRef<HTMLDivElement, IItemProps>(
  (props, ref) => {
    const { children, isVisible = true } = props

    return (
      <div
        ref={ref}
        className={isVisible ? '' : 'invisible pointer-events-none'}
      >
        {children}
      </div>
    )
  }
)

const useVisibilityObserver = (
  refs: React.RefObject<(HTMLDivElement | null)[]>
) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [itemsOnScreen, setItemOnScreen] = useState<boolean[]>([])

  useEffect(() => {
    // Our own element is as wide as its items, so watch the toolbar around it
    const toolbar = containerRef.current?.parentElement
    if (!toolbar) {
      return
    }

    const measure = () => {
      const windowWidth = window.innerWidth - 30
      const elementVisibility = refs.current.map((element) => {
        const elementRightEdge = element?.getBoundingClientRect().right || 0

        return elementRightEdge < windowWidth
      })
      setItemOnScreen(elementVisibility)
    }

    // Also runs once at the start
    const observer = new ResizeObserver(measure)
    observer.observe(toolbar)
    return () => observer.disconnect()
  }, [refs])

  return { containerRef, itemsOnScreen }
}

export const OverflowPopover = (props: IOverflowPopoverProps) => {
  const { items, className } = props
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])
  const { containerRef, itemsOnScreen } = useVisibilityObserver(itemRefs)
  const isAnyItemOffScreen = itemsOnScreen.some((isOnScreen) => !isOnScreen)

  return (
    <div ref={containerRef} className={cn('flex items-center', className)}>
      {items.map((item, index) => {
        const isOnScreen = itemsOnScreen[index] ?? true

        return (
          <Item
            key={index}
            ref={(el) => {
              itemRefs.current[index] = el
            }}
            isVisible={isOnScreen}
          >
            {item}
          </Item>
        )
      })}

      {isAnyItemOffScreen && (
        <div className="absolute top-0 bottom-0 right-0 flex items-center">
          <div className="justify-center h-fit pr-2">
            <Popover button={<Button icon={<ChevronIcon />} />}>
              <div className="p-4 flex flex-col space-y-2">
                {items.map((item, index) => {
                  const isOnScreen = itemsOnScreen[index]
                  if (isOnScreen) {
                    return null
                  }

                  return <Item key={index}>{item}</Item>
                })}
              </div>
            </Popover>
          </div>
        </div>
      )}
    </div>
  )
}
