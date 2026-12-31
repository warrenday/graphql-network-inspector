import { parseSubscriptionMessage } from '@/graphql/subscriptionMessage'
import { createSnapshot } from './createSnapshot'
import type { ConnectionEvent, ICapturePlatform } from './platform'
import type { IClearOptions, ISubscription } from './types'

/**
 * Collects the GraphQL messages of live connections, whether WebSocket or
 * EventSource. Seeing them needs a debugger, which shows a banner in the
 * browser, so this runs only while someone wants subscriptions.
 */
export const createSubscriptionStore = ({ connections }: ICapturePlatform) => {
  const subscriptions = new Map<string, ISubscription>()
  const openIds = new Set<string>()

  const rows = createSnapshot(() =>
    [...subscriptions.values()].filter(({ messages }) => messages.length > 0)
  )

  const change = (id: string, changes: Partial<ISubscription>) => {
    const subscription = subscriptions.get(id)
    if (!subscription) return
    subscriptions.set(id, { ...subscription, ...changes })
    if (subscriptions.get(id)!.messages.length > 0) rows.update()
  }

  const handleEvent = (event: ConnectionEvent) => {
    const { id } = event
    if (event.type === 'opened') {
      const { url, method, status, requestHeaders } = event
      openIds.add(id)
      subscriptions.set(id, {
        id,
        url,
        method,
        status,
        startedAt: Date.now(),
        messages: [],
        request: { headers: requestHeaders },
        response: { headers: [] },
      })
      return
    }

    const subscription = subscriptions.get(id)
    if (!subscription) return

    if (event.type === 'accepted') {
      change(id, {
        status: event.status ?? subscription.status,
        request: {
          headers: event.requestHeaders ?? subscription.request.headers,
        },
        response: { headers: event.responseHeaders },
      })
    }
    if (event.type === 'message') {
      const { direction, text } = event
      const parsed = parseSubscriptionMessage(text, direction)
      if (!parsed) return
      const message = { type: direction, time: Date.now(), ...parsed }
      change(id, { messages: [...subscription.messages, message] })
    }
    if (event.type === 'closed') {
      openIds.delete(id)
      // Without a message there is nothing to show, now or later
      if (subscription.messages.length === 0) subscriptions.delete(id)
    }
  }

  return {
    subscribe: rows.subscribe,
    getSnapshot: rows.getSnapshot,

    /** Start capturing. Returns a function that stops it */
    start: () => connections?.subscribe(handleEvent),

    clear: ({
      keepFinished = false,
      before = Infinity,
    }: IClearOptions = {}) => {
      if (keepFinished) return
      for (const [id, subscription] of subscriptions) {
        if (subscription.startedAt > before) continue
        // An open connection is announced once, so it has to be remembered
        if (openIds.has(id)) {
          subscriptions.set(id, { ...subscription, messages: [] })
        } else {
          subscriptions.delete(id)
        }
      }
      rows.update()
    },
  }
}
