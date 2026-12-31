import type { IChromeApi } from '@/browser/chromeProvider'
import { joinBytes } from '@/lib/decode'
import type { ICapturePlatform } from './types'

const getBody = ({ requestBody }: chrome.webRequest.OnBeforeRequestDetails) => {
  const pieces = requestBody?.raw?.flatMap(({ bytes }) => bytes ?? [])
  return pieces?.length ? joinBytes(pieces) : undefined
}

export const createStartedRequests = (
  chrome: IChromeApi
): NonNullable<ICapturePlatform['requests']> => ({
  subscribe: ({ onStarted, onHeaders }) => {
    const { onBeforeRequest, onBeforeSendHeaders } = chrome.webRequest
    const filter = {
      urls: ['<all_urls>'],
      tabId: chrome.devtools.inspectedWindow.tabId,
    }

    const handleRequest = (
      details: chrome.webRequest.OnBeforeRequestDetails
    ) => {
      onStarted({
        id: details.requestId,
        startedAt: details.timeStamp,
        url: details.url,
        method: details.method,
        body: getBody(details),
      })
      return undefined
    }
    const handleHeaders = (
      details: chrome.webRequest.OnBeforeSendHeadersDetails
    ) => {
      onHeaders(details.requestId, details.requestHeaders ?? [])
      return undefined
    }

    onBeforeRequest.addListener(handleRequest, filter, ['requestBody'])
    onBeforeSendHeaders.addListener(handleHeaders, filter, ['requestHeaders'])
    return () => {
      onBeforeRequest.removeListener(handleRequest)
      onBeforeSendHeaders.removeListener(handleHeaders)
    }
  },
})
