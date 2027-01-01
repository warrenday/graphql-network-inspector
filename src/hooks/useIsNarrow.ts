import { useLayoutEffect, useState, type RefObject } from 'react'

/** Whether an element is narrower than this many pixels, also as it changes */
export const useIsNarrow = (
  ref: RefObject<HTMLElement | null>,
  limit: number
) => {
  const [isNarrow, setIsNarrow] = useState(false)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return

    const measure = () => {
      // No width at all means it is not on screen
      if (element.offsetWidth) setIsNarrow(element.offsetWidth < limit)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, limit])

  return isNarrow
}
