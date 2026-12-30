import { chromeProvider } from '@/services/chromeProvider'
import { createConnections } from './connections'
import { createFinishedRequests } from './finishedRequests'
import { createStartedRequests } from './startedRequests'
import type { ICapturePlatform } from './types'

export type * from './types'

/** Uses whatever this browser offers, rather than checking which one it is */
export const createCapturePlatform = (): ICapturePlatform => {
  const chrome = chromeProvider()
  const { onNavigated } = chrome.devtools.network
  return {
    requests: chrome.webRequest ? createStartedRequests(chrome) : null,
    responses: createFinishedRequests(chrome),
    connections: chrome.debugger ? createConnections(chrome) : null,
    onNavigated: (callback) => {
      const handleNavigated = () => callback()
      onNavigated.addListener(handleNavigated)
      return () => onNavigated.removeListener(handleNavigated)
    },
  }
}
