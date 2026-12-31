import { isRecord, parse } from '@/lib/safeJson'
import { describeOperation, isGraphqlQuery } from './parseRequest'

export interface ISubscriptionPayload {
  /** The whole message */
  message: unknown
  /** The GraphQL part of it, without what the protocol wraps around it */
  payload: unknown
}

interface IParsedMessage extends ISubscriptionPayload {
  /** Tells the subscriptions on one connection apart */
  id?: string
  /** Of the operation, in the message that starts it */
  name?: string
}

/** The fields of a GraphQL result. Anything else is another kind of event */
const RESULT_FIELDS = ['data', 'errors', 'extensions', 'hasNext', 'incremental']

const isResult = (value: Record<string, unknown>) =>
  ('data' in value || 'errors' in value) &&
  Object.keys(value).every((key) => RESULT_FIELDS.includes(key))

const getId = (id: unknown) =>
  typeof id === 'string' || typeof id === 'number' ? String(id) : undefined

const parseIfText = (value: unknown) =>
  typeof value === 'string' ? (parse<unknown>(value) ?? value) : value

/**
 * Rails ActionCable puts JSON inside its JSON. What is sent has a command, and
 * what arrives has a message.
 */
const parseRailsMessage = (
  { command, identifier, data, message }: Record<string, unknown>,
  direction: 'send' | 'receive'
): IParsedMessage | null => {
  if (identifier === undefined) return null
  const id = getId(identifier)
  const channel = parseIfText(identifier)

  if (command !== undefined) {
    const payload = parseIfText(data)
    if (direction !== 'send') return null
    if (!isRecord(payload) || !isGraphqlQuery(payload.query)) return null
    return {
      id,
      name: describeOperation(payload)?.operationName,
      message: { command, identifier: channel, data: payload },
      payload,
    }
  }

  if (!message) return null
  return {
    id,
    message: { identifier: channel, data: message },
    payload: message,
  }
}

/**
 * Read a WebSocket or event stream message, or get null if it is not GraphQL,
 * such as a ping. Protocols like graphql-ws have the GraphQL in `payload`. An
 * event stream for a single subscription has it directly.
 */
export const parseSubscriptionMessage = (
  text: string,
  direction: 'send' | 'receive',
  { isEvent = false } = {}
): IParsedMessage | null => {
  const message = parse<unknown>(text)
  if (!isRecord(message)) return null
  if (!('payload' in message)) {
    if (isEvent && isResult(message)) return { message, payload: message }
    return parseRailsMessage(message, direction)
  }

  const { payload } = message
  if (!isRecord(payload)) return null
  const id = getId(message.id)
  if (direction === 'receive') {
    const hasResult = 'data' in payload || 'errors' in payload
    return hasResult ? { id, message, payload } : null
  }
  if (!isGraphqlQuery(payload.query)) return null
  const name = describeOperation(payload)?.operationName
  return { id, name, message, payload }
}
