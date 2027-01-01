import { chromeProvider } from '@/browser/chromeProvider'
import { createConnections } from './connections'
import { createFinishedRequests } from './finishedRequests'
import { createNavigation } from './navigation'
import { createStartedRequests } from './startedRequests'
import type { ICapturePlatform } from './types'

export type * from './types'

/** Uses whatever this browser offers, rather than checking which one it is */
export const createCapturePlatform = (): ICapturePlatform => {
  const chrome = chromeProvider()
  return {
    requests: chrome.webRequest ? createStartedRequests(chrome) : null,
    responses: createFinishedRequests(chrome),
    connections: chrome.debugger ? createConnections(chrome) : null,
    onNavigated: createNavigation(chrome),
  }
}
