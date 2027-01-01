import { useEffect, useState, useSyncExternalStore } from 'react'
import type { ICapturePlatform } from './platform'
import { createRequestStore } from './requestStore'

/** The page's GraphQL requests, from its history and as they happen */
export const useNetworkMonitor = (platform: ICapturePlatform) => {
  const [store] = useState(() => createRequestStore(platform))
  const requests = useSyncExternalStore(store.subscribe, store.getSnapshot)

  useEffect(() => store.start(), [store])

  return [requests, store.clear] as const
}
