import type { IChromeApi } from '@/browser/chromeProvider'
import { binaryStringToBytes, decodeText } from '@/lib/decode'
import type { ICapturePlatform, IFinishedRequest } from './types'

type Entry = chrome.devtools.network.Request & {
  /** Only Chrome says this */
  response: { _fetchedViaServiceWorker?: boolean }
}

const getResponseBody = (entry: Entry): Promise<string> =>
  new Promise((resolve) => {
    entry.getContent((content, encoding) => {
      // There is no content when the request failed
      if (!content) return resolve('')
      resolve(
        encoding === 'base64'
          ? decodeText(binaryStringToBytes(atob(content)))
          : content
      )
    })
  })

const toFinishedRequest = (entry: Entry): IFinishedRequest => {
  const { startedDateTime, request, response, time } = entry
  return {
    startedAt: Date.parse(startedDateTime),
    url: request.url,
    method: request.method,
    headers: request.headers,
    headersSize: request.headersSize,
    body: request.postData?.text,
    status: response.status,
    // -1 when the browser does not know
    time: time > 0 ? time : 0,
    isFromServiceWorker: Boolean(response._fetchedViaServiceWorker),
    response: {
      headers: response.headers,
      headersSize: response.headersSize,
      bodySize:
        response.bodySize === -1
          ? (response._transferSize ?? 0)
          : response.bodySize,
    },
    getResponseBody: () => getResponseBody(entry),
  }
}

export const createFinishedRequests = ({
  devtools: { network },
}: IChromeApi): ICapturePlatform['responses'] => ({
  subscribe: (onFinished) => {
    const handleFinished = (entry: Entry) =>
      onFinished(toFinishedRequest(entry))
    network.onRequestFinished.addListener(handleFinished)
    return () => network.onRequestFinished.removeListener(handleFinished)
  },
  getHistory: () =>
    new Promise((resolve) => {
      network.getHAR(({ entries }) =>
        resolve(
          (entries as unknown as Entry[])
            .filter((entry) => 'getContent' in entry)
            .map(toFinishedRequest)
        )
      )
    }),
})
