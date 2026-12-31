import type { INetworkRequest, ISubscription } from '@/capture/types'
import { getOperationErrors } from '@/graphql/errors'
import { getResponseData } from '@/graphql/getResponseData'
import type { INetworkTableDataRow } from './NetworkTable'

const NO_ERRORS: string[] = []

const SEPARATOR = '/'

/** The id of the row for one operation in a batch */
const getOperationRowId = (requestId: string, index: number) =>
  `${requestId}${SEPARATOR}${index}`

/** Which request a row is for and, in a batch, which operation */
export const parseRowId = (rowId: string | null) => {
  const [requestId, index] = rowId?.split(SEPARATOR) ?? []
  return { requestId, operationIndex: index ? Number(index) : undefined }
}

type ITimedRow = Omit<INetworkTableDataRow, 'timeline'> & {
  startedAt: number
  /** Unknown while it is still going */
  endedAt?: number
}

/** The clocks of the two browser APIs differ a little */
const CLOCK_MARGIN_MS = 100

/** A request answered as a stream is captured twice. The stream shows more */
export const withoutStreams = (
  networkRequests: INetworkRequest[],
  subscriptions: ISubscription[]
) => {
  const streams = subscriptions.filter(({ isRequest }) => isRequest)
  if (streams.length === 0) return networkRequests
  return networkRequests.filter(
    ({ url, startedAt, request }) =>
      request.primaryOperation.operation !== 'subscription' ||
      !streams.some(
        (stream) =>
          stream.url === url &&
          Math.abs(stream.startedAt - startedAt) <= CLOCK_MARGIN_MS
      )
  )
}

const createRequestRow = (networkRequest: INetworkRequest): ITimedRow => {
  const { id, startedAt, status, time, url, request, response } = networkRequest
  const { operationName, operation } = request.primaryOperation
  return {
    id,
    startedAt,
    endedAt: response && startedAt + time,
    type: operation,
    name: operationName,
    total: request.body.length,
    status,
    size: response?.bodySize,
    time: response && time,
    url,
    errors: response?.errors ?? NO_ERRORS,
  }
}

const createOperationRows = ({
  id,
  startedAt,
  status,
  url,
  request,
  response,
}: INetworkRequest): ITimedRow[] => {
  const results = response && getResponseData(response)
  return request.operations.map(({ operationName, operation }, index) => ({
    id: getOperationRowId(id, index),
    isPartOfBatch: true,
    startedAt,
    type: operation,
    name: operationName,
    total: 1,
    status,
    url,
    errors: Array.isArray(results)
      ? getOperationErrors(results[index])
      : NO_ERRORS,
  }))
}

const createSubscriptionRow = ({
  id,
  name,
  startedAt,
  status,
  url,
  messages,
}: ISubscription): ITimedRow => ({
  id,
  startedAt,
  endedAt: messages.at(-1)?.time ?? startedAt,
  type: 'subscription',
  name,
  total: 1,
  status,
  url,
  errors: NO_ERRORS,
})

/** Where each row is between the start of the first and the end of the last */
const addTimeline = (rows: ITimedRow[]): INetworkTableDataRow[] => {
  const from = rows[0]?.startedAt ?? 0
  const to = rows.reduce(
    (latest, { startedAt, endedAt = startedAt }) => Math.max(latest, endedAt),
    from + 1
  )
  const toPercent = (time: number) => ((time - from) / (to - from)) * 100

  return rows.map(({ startedAt, endedAt = to, ...row }) => {
    if (row.isPartOfBatch) return row
    const start = toPercent(startedAt)
    return { ...row, timeline: { start, length: toPercent(endedAt) - start } }
  })
}

/** Everything in the table, in the order it started */
export const createTableRows = (
  networkRequests: INetworkRequest[],
  subscriptions: ISubscription[],
  expandedIds: ReadonlySet<string>
): INetworkTableDataRow[] => {
  const requestsById = new Map(
    networkRequests.map((request) => [request.id, request])
  )
  const rows = [
    ...networkRequests.map(createRequestRow),
    ...subscriptions.map(createSubscriptionRow),
  ].sort((a, b) => a.startedAt - b.startedAt)

  return addTimeline(rows).flatMap((row) => {
    if (row.total === 1) return row
    const isExpanded = expandedIds.has(row.id)
    const request = isExpanded && requestsById.get(row.id)
    if (!request) return { ...row, isExpanded }
    return [
      { ...row, isExpanded },
      ...addTimeline(createOperationRows(request)),
    ]
  })
}
