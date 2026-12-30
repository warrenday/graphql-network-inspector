import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { ICapturePlatform } from './platform'
import { createSubscriptionStore } from './subscriptionStore'

interface IOptions {
  isEnabled: boolean
  /** Only show connections whose address contains this */
  urlFilter: string
}

/** The page's WebSocket and EventSource connections that carry GraphQL */
export const useGraphqlSubscriptions = (
  platform: ICapturePlatform,
  { isEnabled, urlFilter }: IOptions
) => {
  const [store] = useState(() => createSubscriptionStore(platform))
  const subscriptions = useSyncExternalStore(store.subscribe, store.getSnapshot)

  useEffect(() => {
    if (isEnabled) return store.start()
  }, [store, isEnabled])

  const filtered = useMemo(
    () => subscriptions.filter(({ url }) => url.includes(urlFilter)),
    [subscriptions, urlFilter]
  )

  return [filtered, store.clear] as const
}
