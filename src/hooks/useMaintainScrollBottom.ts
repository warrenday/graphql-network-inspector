import { useEffect, useLayoutEffect, useRef } from 'react'

interface IUseMaintainScrollBottomArgs {
  isActive?: boolean
  totalEntries: number
}

/** How close to the bottom still counts as being there */
const BOTTOM_THRESHOLD_PX = 50

const isScrollable = ({ scrollHeight, clientHeight }: HTMLElement) =>
  scrollHeight > clientHeight

const isScrollBottom = (element: HTMLElement) => {
  const { scrollHeight, clientHeight, scrollTop } = element
  return (
    scrollTop > 0 &&
    Math.ceil(scrollTop + clientHeight) >= scrollHeight - BOTTOM_THRESHOLD_PX
  )
}

/**
 * Keep a list scrolled to the bottom as entries are added, until the user
 * scrolls away from the bottom.
 */
export const useMaintainScrollBottom = (args: IUseMaintainScrollBottomArgs) => {
  const { totalEntries, isActive } = args
  const scrollRef = useRef<HTMLDivElement>(null)
  const isFollowingRef = useRef(true)

  useEffect(() => {
    const scrollElement = scrollRef.current
    if (!scrollElement) {
      return
    }

    const handleScroll = () => {
      if (isScrollable(scrollElement)) {
        isFollowingRef.current = isScrollBottom(scrollElement)
      }
    }

    scrollElement.addEventListener('scroll', handleScroll)
    return () => scrollElement.removeEventListener('scroll', handleScroll)
  }, [])

  useLayoutEffect(() => {
    const scrollElement = scrollRef.current
    if (isActive && isFollowingRef.current && scrollElement) {
      scrollElement.scrollTop = scrollElement.scrollHeight
    }
  }, [totalEntries, isActive])

  return scrollRef
}
