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

    let previousTop = scrollElement.scrollTop
    const handleScroll = () => {
      const { scrollTop } = scrollElement
      const isUp = scrollTop < previousTop
      previousTop = scrollTop
      if (!isScrollable(scrollElement)) return
      // More rows can arrive before our own scroll to the bottom is reported.
      // Only the user moves the list up
      if (isScrollBottom(scrollElement)) isFollowingRef.current = true
      else if (isUp) isFollowingRef.current = false
    }

    scrollElement.addEventListener('scroll', handleScroll)
    return () => scrollElement.removeEventListener('scroll', handleScroll)
  }, [])

  // Devtools gives the panel no size until it is shown, and a list without a
  // size cannot scroll
  useEffect(() => {
    const scrollElement = scrollRef.current
    if (!isActive || !scrollElement) return
    let previousHeight = scrollElement.clientHeight
    const observer = new ResizeObserver(() => {
      const { clientHeight, scrollHeight } = scrollElement
      const isShown = previousHeight === 0 && clientHeight > 0
      previousHeight = clientHeight
      if (isShown && isFollowingRef.current) {
        scrollElement.scrollTop = scrollHeight
      }
    })
    observer.observe(scrollElement)
    return () => observer.disconnect()
  }, [isActive])

  useLayoutEffect(() => {
    const scrollElement = scrollRef.current
    if (isActive && isFollowingRef.current && scrollElement) {
      scrollElement.scrollTop = scrollElement.scrollHeight
    }
  }, [totalEntries, isActive])

  return scrollRef
}
