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
  /** The same for the start and the end of one request, and for its repeats */
  key: string
  operationsText: string
  startedAt: number
  /** The browser's id. Only the start of a request has one */
  requestId?: string
  finished?: IFinishedRequest
  /** Made by, or answered by, a service worker, and already paired */
  isPaired?: boolean
  /** From the history, and not reported by an event as well so far */
  isFromHistory?: boolean
  /** Not there until the response has been read, if the start was not seen */
  row?: INetworkRequest
}

/** Different browser APIs were seen to disagree by 3 ms. This leaves room */
const CLOCK_MARGIN_MS = 10

const createKey = (
  { method, url }: Pick<IStartedRequest, 'method' | 'url'>,
  operationsText: string
) => [method, url.split('#')[0], operationsText].join(' ')

const describeRequest = (
  { primaryOperation, operations, details }: IGraphqlRequest,
  text: string,
  headers: IHeader[],
  headersSize: number
): INetworkRequest['request'] => ({
  primaryOperation,
  operations: details,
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

/** Whether the browser goes on to send the same operation somewhere else */
const isRedirect = ({ status, method }: IFinishedRequest) =>
  [307, 308].includes(status) ||
  (method === 'GET' && [301, 302, 303].includes(status))

/** Whether a service worker made this request while it answered another */
const isMadeFor = (inner: IFinishedRequest, outer: IFinishedRequest) =>
  !inner.isFromServiceWorker &&
  outer.isFromServiceWorker &&
  inner.startedAt >= outer.startedAt - CLOCK_MARGIN_MS &&
  inner.startedAt + inner.time <= outer.startedAt + outer.time + CLOCK_MARGIN_MS

/** What the page received, with what only the real request can tell */
const joinWorkerRequest = (
  inner: IFinishedRequest,
  outer: IFinishedRequest
): IFinishedRequest => ({
  ...outer,
  headers: inner.headers,
  headersSize: inner.headersSize,
  response: { ...outer.response, bodySize: inner.response.bodySize },
})

/**
 * Collects the GraphQL requests of the inspected page.
 *
 * No single browser API reports everything, so each row is put together from
 * three events: the start of a request, its headers and, some time later, its
 * end. The start and the end come from different APIs that share no ID, so they
 * are matched by what was sent, and then by the nearest time.
 *
 * The start can be missing, such as when a service worker answers, or its body
 * unreadable. The end has everything, so it then makes a row by itself.
 *
 * Any other request is forgotten as soon as it is recognised, and only a change
 * to a row reaches the listeners.
 */
export const createRequestStore = (platform: ICapturePlatform) => {
  let entries: IEntry[] = []
  let rowCount = 0
  // Whatever started before these must not come back when it finishes
  let clearedAt = -Infinity
  let pendingClearedAt = -Infinity
  /** Requests waiting for their headers, by the browser's id */
  const starting = new Map<string, IStartedRequest>()
  const decoding = new Set<Promise<void>>()

  const rows = createSnapshot(() =>
    entries
      .flatMap(({ row }) => row ?? [])
      .sort((a, b) => a.startedAt - b.startedAt)
  )
  const createId = () => `request-${++rowCount}`

  const readOperations = async (
    started: IStartedRequest,
    headers: IHeader[]
  ) => {
    const { id: requestId, startedAt, url, method, body } = started
    // Fails when the body is not compressed the way its headers say
    const bodyText = body && (await decodeBody(body, headers).catch(() => ''))
    const text = getOperationsText({ url, method, headers, body: bodyText })
    const graphql = text ? parseGraphqlRequest(text) : null
    if (!text || !graphql || startedAt <= pendingClearedAt) return

    const key = createKey(started, text)
    const headersSize = headers.reduce(
      (total, { name, value = '' }) => total + name.length + value.length,
      0
    )
    const request = describeRequest(graphql, text, headers, headersSize)
    const pending = { url, method, status: -1, time: 0, request }

    const redirected = entries.find(
      (entry) => entry.requestId === requestId && entry.operationsText === text
    )
    if (redirected?.row) {
      const { id, startedAt } = redirected.row
      Object.assign(redirected, { key, finished: undefined })
      redirected.row = { id, startedAt, ...pending }
      return rows.update()
    }

    // The end can be reported first when the answer is very quick
    const early = entries.find(
      (entry) =>
        !entry.requestId &&
        entry.key === key &&
        !entry.finished?.isFromServiceWorker &&
        Math.abs(entry.startedAt - startedAt) <= CLOCK_MARGIN_MS
    )
    if (early) {
      early.requestId = requestId
      return
    }

    const row = { id: createId(), startedAt, ...pending }
    entries = [
      ...entries,
      { key, operationsText: text, startedAt, requestId, row },
    ]
    rows.update()
  }

  const handleHeaders = (id: string, headers: IHeader[]) => {
    const started = starting.get(id)
    if (!started) return
    // Not needed any more, and an upload can be large
    starting.delete(id)
    const reading = readOperations(started, headers).finally(() =>
      decoding.delete(reading)
    )
    decoding.add(reading)
  }

  const findPending = (key: string, { startedAt, time }: IFinishedRequest) => {
    const endedAt = startedAt + time + CLOCK_MARGIN_MS
    const getDistance = (entry: IEntry) => Math.abs(entry.startedAt - startedAt)
    return entries
      .filter(
        (entry) =>
          entry.key === key && !entry.finished && entry.startedAt <= endedAt
      )
      .sort((a, b) => getDistance(a) - getDistance(b))
      .at(0)
  }

  /** Fill in an entry, once its response has been read */
  const finish = async (
    entry: IEntry,
    finished: IFinishedRequest,
    createRequest: () => INetworkRequest['request']
  ) => {
    entry.finished = finished
    const body = await finished.getResponseBody()
    // It may have been cleared, or something better may have been found
    if (!entries.includes(entry) || entry.finished !== finished) return
    entry.row = {
      id: entry.row?.id ?? createId(),
      request: entry.row?.request ?? createRequest(),
      ...describeFinished(finished, body),
    }
    rows.update()
  }

  const handleFinished = async (
    finished: IFinishedRequest,
    isFromHistory = false
  ) => {
    const text = getOperationsText(finished)
    const graphql = text ? parseGraphqlRequest(text) : null
    if (!text || !graphql) return

    await Promise.all(decoding)
    const key = createKey(finished, text)
    const { headers, headersSize, isFromServiceWorker } = finished
    const createRequest = () =>
      describeRequest(graphql, text, headers, headersSize)

    // Nothing announces the start of what a service worker answers
    const pending = isFromServiceWorker ? undefined : findPending(key, finished)
    if (pending) return finish(pending, finished, createRequest)

    if (isRedirect(finished) || finished.startedAt <= clearedAt) return

    // The history of Firefox can have a request that is still being received.
    // It is reported again, in full, when it ends
    const listed = entries.find(
      (entry) =>
        !isFromHistory &&
        entry.isFromHistory &&
        entry.key === key &&
        entry.startedAt === finished.startedAt
    )
    if (listed) {
      listed.isFromHistory = false
      return finish(listed, finished, createRequest)
    }

    // A service worker that passes a request on makes the browser report two
    for (const entry of entries) {
      const other = entry.finished
      if (!other || entry.isPaired || entry.key !== key) continue
      const isInner = isMadeFor(finished, other)
      if (!isInner && !isMadeFor(other, finished)) continue
      entry.isPaired = true
      const joined = isInner
        ? joinWorkerRequest(finished, other)
        : joinWorkerRequest(other, finished)
      return finish(entry, joined, createRequest)
    }

    const { startedAt } = finished
    const entry: IEntry = {
      key,
      operationsText: text,
      startedAt,
      isFromHistory,
    }
    entries = [...entries, entry]
    return finish(entry, finished, createRequest)
  }

  const loadHistory = async (getIsStopped: () => boolean) => {
    const history = await platform.responses.getHistory()
    if (getIsStopped()) return
    // Some may have been reported as they happened as well
    const known = entries.flatMap(({ finished }) => finished ?? [])
    for (const finished of history) {
      const index = known.findIndex(
        ({ url, method, body, startedAt }) =>
          url === finished.url &&
          method === finished.method &&
          body === finished.body &&
          startedAt === finished.startedAt
      )
      if (index === -1) void handleFinished(finished, true)
      else known.splice(index, 1)
    }
  }

  return {
    subscribe: rows.subscribe,
    getSnapshot: rows.getSnapshot,

    /** Start capturing. Returns a function that stops it */
    start: () => {
      let isStopped = false
      const unsubscribers = [
        platform.requests?.subscribe({
          onStarted: (started) => starting.set(started.id, started),
          onHeaders: handleHeaders,
        }),
        platform.responses.subscribe(handleFinished),
      ]
      void loadHistory(() => isStopped)

      return () => {
        isStopped = true
        unsubscribers.forEach((unsubscribe) => unsubscribe?.())
      }
    },

    clear: ({
      keepFinished = false,
      before = Date.now(),
    }: IClearOptions = {}) => {
      pendingClearedAt = before
      if (!keepFinished) clearedAt = before
      entries = entries.filter(
        ({ startedAt, finished }) =>
          startedAt > before || (keepFinished && finished)
      )
      for (const [id, { startedAt }] of starting) {
        if (startedAt <= before) starting.delete(id)
      }
      rows.update()
    },
  }
}
