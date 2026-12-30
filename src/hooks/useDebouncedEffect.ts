import { useEffect } from 'react'

/** Run the latest callback once it has not changed for a while */
export const useDebouncedEffect = (callback: () => void, delay = 300) => {
  useEffect(() => {
    const timeout = setTimeout(callback, delay)
    return () => clearTimeout(timeout)
  }, [callback, delay])
}
