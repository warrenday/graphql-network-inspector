import {
  getOperationsText,
  parseGraphqlRequest,
  type IOperationDetails,
} from '@/graphql/parseRequest'
import { parseSubscriptionMessage } from '@/graphql/subscriptionMessage'
import { createSnapshot } from './createSnapshot'
import type { ConnectionEvent, ICapturePlatform } from './platform'
import type { IClearOptions, ISubscription } from './types'

type OpenedEvent = Extract<ConnectionEvent, { type: 'opened' }>

type Connection = Pick<
  ISubscription,
  'url' | 'method' | 'status' | 'request' | 'response' | 'isRequest'
> & {
  /** Known from the start when the connection is for a single operation */
  operation?: IOperationDetails
  startedAt: number
  /** The current subscription for each id the protocol uses */
  current: Map<string, { name?: string; rowId: string }>
}

interface IEntry {
  id: string
  connection: Connection
  name?: string
  startedAt: number
  messages: ISubscription['messages']
}

const DEFAULT_NAME = 'subscription'

const createConnection = (event: OpenedEvent): Connection => {
  const { url, method, status, startedAt, requestHeaders, body } = event
  const text = getOperationsText({ url, method, headers: requestHeaders, body })
  return {
    url,
    method,
    status,
    startedAt,
    isRequest: event.isRequest,
    request: { headers: requestHeaders },
    response: { headers: [] },
    operation: text ? parseGraphqlRequest(text)?.primaryOperation : undefined,
    current: new Map(),
  }
}

/**
 * Collects GraphQL subscriptions, which arrive over a WebSocket, an EventSource
 * or a response that stays open. One connection can carry several, told apart
 * by an id in each message.
 *
 * Seeing them needs a debugger, which shows a banner in the browser, so this
 * runs only while someone wants subscriptions.
 */
export const createSubscriptionStore = ({ connections }: ICapturePlatform) => {
  const openConnections = new Map<string, Connection>()
  const entries = new Map<string, IEntry>()
  let rowCount = 0

  const rows = createSnapshot(() =>
    [...entries.values()].map(
      ({ connection, name, ...entry }): ISubscription => ({
        ...entry,
        name: name ?? DEFAULT_NAME,
        url: connection.url,
        method: connection.method,
        status: connection.status,
        isRequest: connection.isRequest,
        request: connection.request,
        response: connection.response,
      })
    )
  )

  const addEntry = (
    connection: Connection,
    protocolId: string,
    name: string | undefined,
    startedAt: number
  ) => {
    const id = `subscription-${++rowCount}`
    connection.current.set(protocolId, { name, rowId: id })
    const entry = { id, connection, name, startedAt, messages: [] }
    entries.set(id, entry)
    return entry
  }

  const handleOpened = (event: OpenedEvent) => {
    const connection = createConnection(event)
    const { operation, isRequest, startedAt } = connection
    const isOther = operation && operation.operation !== 'subscription'
    // Queries can be answered as a stream too, and are listed as requests
    if (isRequest && isOther) return
    openConnections.set(event.id, connection)
    if (isRequest && operation?.operation === 'subscription') {
      addEntry(connection, '', operation.operationName, startedAt)
      rows.update()
    }
  }

  const handleAccepted = (
    connection: Connection,
    event: Extract<ConnectionEvent, { type: 'accepted' }>
  ) => {
    connection.status = event.status ?? connection.status
    connection.response = { headers: event.responseHeaders }
    if (event.requestHeaders) {
      connection.request = { headers: event.requestHeaders }
    }
    if (!event.isStream) {
      // An ordinary answer, such as an error, which is listed as a request
      openConnections.delete(event.id)
      for (const { rowId } of connection.current.values()) entries.delete(rowId)
    }
    rows.update()
  }

  const handleMessage = (
    connection: Connection,
    event: Extract<ConnectionEvent, { type: 'message' }>
  ) => {
    const { direction, text } = event
    const parsed = parseSubscriptionMessage(text, direction, {
      isEvent: event.isEvent,
    })
    if (!parsed) return
    const { id = '', name, message, payload } = parsed
    const now = Date.now()

    const current = connection.current.get(id)
    // Sending an operation starts another subscription, even with an old id
    const isNew =
      direction === 'send' || !current || !entries.has(current.rowId)
    const entry =
      (!isNew && entries.get(current.rowId)) ||
      addEntry(
        connection,
        id,
        name ?? current?.name ?? connection.operation?.operationName,
        now
      )
    const messages = [
      ...entry.messages,
      { type: direction, time: now, message, payload },
    ]
    entries.set(entry.id, { ...entry, messages })
    rows.update()
  }

  const handleEvent = (event: ConnectionEvent) => {
    if (event.type === 'opened') return handleOpened(event)
    const connection = openConnections.get(event.id)
    if (!connection) return
    if (event.type === 'accepted') return handleAccepted(connection, event)
    if (event.type === 'message') return handleMessage(connection, event)
    openConnections.delete(event.id)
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
      // Open connections are announced only once, so those are remembered
      for (const [id, { startedAt }] of entries) {
        if (startedAt <= before) entries.delete(id)
      }
      rows.update()
    },
  }
}
