import {
  getOperationsText,
  parseGraphqlRequest,
  type IGraphqlRequest,
} from '@/graphql/parseRequest'
import { decodeBody } from '@/lib/decode'
import type { IHeader } from '@/lib/headers'
import { createResponse } from './createResponse'
import { createSnapshot } from './createSnapshot'
import type {
  ICapturePlatform,
  IFinishedRequest,
  IStartedRequest,
} from './platform'
import type { IClearOptions, INetworkRequest } from './types'

interface IEntry {
  started?: IStartedRequest
  /** What to match a finished request with, until one has been found */
  operationsText?: string
  /** Only once this is known to be a GraphQL request */
  row?: INetworkRequest
}

const describeRequest = (
  { primaryOperation, operations }: IGraphqlRequest,
  text: string,
  headers: IHeader[],
  headersSize: number
): INetworkRequest['request'] => ({
  primaryOperation,
  body: operations,
  bodySize: text.length,
  headers,
  headersSize,
})

const describeFinished = (finished: IFinishedRequest, body: string) => ({
  startedAt: finished.startedAt,
  url: finished.url,
  method: finished.method,
  status: finished.status,
  time: finished.time,
  response: createResponse(finished.response, body),
  sent: { headers: finished.headers, body: finished.body },
})

/**
 * Collects the GraphQL requests of the inspected page.
 *
 * No single browser API reports everything, so each row is put together from
 * three events: the start of a request, its headers and, some time later, its
 * end. The start and the end come from different APIs that share no ID.
 *
 * Any other request is forgotten as soon as it is recognised, and only a change
 * to a row reaches the listeners.
 */
export const createRequestStore = (platform: ICapturePlatform) => {
  let entries: IEntry[] = []
  let rowCount = 0
  const decoding = new Set<Promise<void>>()

  const rows = createSnapshot(() => entries.flatMap(({ row }) => row ?? []))
  const createId = () => `request-${++rowCount}`
  const forget = (entry: IEntry) => {
    entries = entries.filter((other) => other !== entry)
  }

  const handleStarted = (started: IStartedRequest) => {
    const isGraphqlPossible =
      started.method !== 'GET' ||
      getOperationsText({ ...started, headers: [], body: undefined })
    if (isGraphqlPossible) entries = [...entries, { started }]
  }

  const readOperations = async (entry: IEntry, headers: IHeader[]) => {
    const { startedAt, url, method, body } = entry.started!
    // Not needed any more, and an upload can be large
    entry.started = undefined

    // Fails when the body is not compressed the way its headers say
    const bodyText = body && (await decodeBody(body, headers).catch(() => ''))
    const text = getOperationsText({ url, method, headers, body: bodyText })
    const graphql = text ? parseGraphqlRequest(text) : null
    if (!text || !graphql) return forget(entry)

    const headersSize = headers.reduce(
      (total, { name, value = '' }) => total + name.length + value.length,
      0
    )
    entry.operationsText = text
    entry.row = {
      id: createId(),
      startedAt,
      url,
      method,
      status: -1,
      time: 0,
      request: describeRequest(graphql, text, headers, headersSize),
    }
    // It may have been cleared in the meantime
    if (entries.includes(entry)) rows.update()
  }

  const handleHeaders = (id: string, headers: IHeader[]) => {
    const entry = entries.find(({ started }) => started?.id === id)
    if (!entry) return
    const reading = readOperations(entry, headers).finally(() =>
      decoding.delete(reading)
    )
    decoding.add(reading)
  }

  const handleFinished = async (finished: IFinishedRequest) => {
    const text = getOperationsText(finished)
    if (!text) return

    await Promise.all(decoding)
    const entry = entries.find(
      ({ row, operationsText }) =>
        operationsText === text &&
        row?.method === finished.method &&
        row.url === finished.url
    )
    if (!entry?.row) return
    entry.operationsText = undefined

    const body = await finished.getResponseBody()
    if (!entries.includes(entry)) return
    entry.row = { ...entry.row, ...describeFinished(finished, body) }
    rows.update()
  }

  const readFinished = async (
    finished: IFinishedRequest
  ): Promise<IEntry | null> => {
    const text = getOperationsText(finished)
    const graphql = text ? parseGraphqlRequest(text) : null
    if (!text || !graphql) return null

    const { headers, headersSize } = finished
    return {
      row: {
        id: createId(),
        ...describeFinished(finished, await finished.getResponseBody()),
        request: describeRequest(graphql, text, headers, headersSize),
      },
    }
  }

  const loadHistory = async () => {
    const history = await platform.responses.getHistory()
    const finished = await Promise.all(history.map(readFinished))
    return finished.filter((entry) => entry !== null)
  }

  return {
    subscribe: rows.subscribe,
    getSnapshot: rows.getSnapshot,

    /** Start capturing. Returns a function that stops it */
    start: () => {
      let isStopped = false
      const unsubscribers = [
        platform.requests?.subscribe({
          onStarted: handleStarted,
          onHeaders: handleHeaders,
        }),
        platform.responses.subscribe(handleFinished),
      ]
      void loadHistory().then((history) => {
        if (isStopped) return
        entries = history
        rows.update()
      })

      return () => {
        isStopped = true
        unsubscribers.forEach((unsubscribe) => unsubscribe?.())
      }
    },

    clear: ({ keepFinished = false }: IClearOptions = {}) => {
      entries = keepFinished ? entries.filter(({ row }) => row?.response) : []
      rows.update()
    },
  }
}
