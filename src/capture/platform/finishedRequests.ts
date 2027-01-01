import type { IChromeApi } from '@/browser/chromeProvider'
import { binaryStringToBytes, decodeBody, decodeText } from '@/lib/decode'
import type { ICapturePlatform, IFinishedRequest } from './types'

type Entry = chrome.devtools.network.Request & {
  /** Only Chrome says this */
  response: { _fetchedViaServiceWorker?: boolean }
}

/**
 * Firefox does not pass on all of a response of more than about 1 MB. It fills
 * the end with zeros, or leaves it out if the response was compressed.
 */
const withoutMissingEnd = (content: string) => {
  let end = content.length
  while (content[end - 1] === '\0') end--
  return content.slice(0, end)
}

const toText = (content?: string | null, encoding?: string) => {
  // There is no content when the request failed
  if (!content) return ''
  return encoding === 'base64'
    ? decodeText(binaryStringToBytes(atob(content)))
    : withoutMissingEnd(content)
}

const getResponseBody = async (entry: Entry): Promise<string> => {
  // Firefox puts the text in the entry itself when it comes from getHAR
  if (!('getContent' in entry)) {
    const { text, encoding } = (entry as Entry).response.content
    return toText(text, encoding)
  }
  return new Promise((resolve) => {
    entry.getContent((content, encoding) => resolve(toText(content, encoding)))
  })
}

const GZIP_START = '\x1f\x8b'

/** Firefox leaves a compressed body as it was, with a byte in each character */
const getRequestBody = async ({ request: { postData, headers } }: Entry) => {
  const text = postData?.text
  if (!text?.startsWith(GZIP_START)) return text
  return decodeBody(binaryStringToBytes(text), headers).catch(() => text)
}

/** The size of the body as it was sent, without the headers */
const getBodySize = ({ response }: Entry) => {
  const { status, bodySize, headersSize, _transferSize } = response
  // Only Chrome says this
  if (typeof _transferSize === 'number') {
    return bodySize === -1 ? _transferSize : bodySize
  }
  // Firefox counts the headers too, and the request itself if it failed
  return status === 0 ? 0 : Math.max(bodySize - headersSize, 0)
}

const toFinishedRequest = async (entry: Entry): Promise<IFinishedRequest> => {
  const { startedDateTime, request, response, time } = entry
  return {
    startedAt: Date.parse(startedDateTime),
    url: request.url,
    method: request.method,
    headers: request.headers,
    headersSize: request.headersSize,
    body: await getRequestBody(entry),
    status: response.status,
    // -1 when the browser does not know
    time: time > 0 ? time : 0,
    isFromServiceWorker: Boolean(response._fetchedViaServiceWorker),
    response: {
      headers: response.headers,
      headersSize: response.headersSize,
      bodySize: getBodySize(entry),
    },
    getResponseBody: () => getResponseBody(entry),
  }
}

export const createFinishedRequests = ({
  devtools: { network },
}: IChromeApi): ICapturePlatform['responses'] => ({
  subscribe: (onFinished) => {
    let isStopped = false
    const handleFinished = async (entry: Entry) => {
      const finished = await toFinishedRequest(entry)
      if (!isStopped) onFinished(finished)
    }
    network.onRequestFinished.addListener(handleFinished)
    return () => {
      isStopped = true
      network.onRequestFinished.removeListener(handleFinished)
    }
  },
  getHistory: () =>
    new Promise((resolve) => {
      network.getHAR(({ entries }) =>
        resolve(
          Promise.all((entries as unknown as Entry[]).map(toFinishedRequest))
        )
      )
    }),
})
