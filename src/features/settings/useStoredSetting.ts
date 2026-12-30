import { useCallback, useEffect, useRef, useState } from 'react'
import { readStorage, writeStorage } from '@/browser/storage'
import { isRecord } from '@/lib/safeJson'

/** Some new values, or a function that works them out from the latest ones */
export type SettingChanges<T> = Partial<T> | ((latest: T) => Partial<T>)

/**
 * Like useState for an object that is remembered between visits. A change made
 * before the stored values have loaded wins over them, and is not lost.
 */
export const useStoredSetting = <T extends object>(
  key: string,
  defaults: T
) => {
  const [value, setValue] = useState(defaults)
  // Always the latest, even between two changes React has not rendered yet
  const latest = useRef(defaults)
  const isLoaded = useRef(false)
  const earlyChanges = useRef<Partial<T>>({})

  const update = useCallback(
    (changes: SettingChanges<T>) => {
      const newValues =
        typeof changes === 'function' ? changes(latest.current) : changes
      latest.current = { ...latest.current, ...newValues }
      setValue(latest.current)

      if (isLoaded.current) {
        writeStorage(key, latest.current)
      } else {
        earlyChanges.current = { ...earlyChanges.current, ...newValues }
      }
    },
    [key]
  )

  useEffect(() => {
    let isCurrent = true
    void readStorage(key).then((stored) => {
      if (!isCurrent) return
      isLoaded.current = true
      const changes = {
        ...(isRecord(stored) && stored),
        ...earlyChanges.current,
      }
      latest.current = { ...latest.current, ...changes }
      setValue(latest.current)
      if (Object.keys(earlyChanges.current).length > 0) {
        writeStorage(key, latest.current)
      }
    })
    return () => {
      isCurrent = false
    }
  }, [key])

  return [value, update] as const
}
