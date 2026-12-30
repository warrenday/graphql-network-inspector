import { isRecord, parse } from '@/lib/safeJson'
import { isGraphqlQuery } from './parseRequest'

export interface ISubscriptionPayload {
  /** The whole message */
  message: unknown
  /** The GraphQL part of it, without what the protocol wraps around it */
  payload: unknown
}

const parseIfText = (value: unknown) =>
  typeof value === 'string' ? (parse<unknown>(value) ?? value) : value

/**
 * Rails ActionCable puts JSON inside its JSON. What is sent has a command, and
 * what arrives has a message.
 */
const parseRailsMessage = (
  { command, identifier, data, message }: Record<string, unknown>,
  direction: 'send' | 'receive'
): ISubscriptionPayload | null => {
  if (identifier === undefined) return null
  const channel = parseIfText(identifier)

  if (command !== undefined) {
    const payload = parseIfText(data)
    if (direction !== 'send') return null
    if (!isRecord(payload) || !isGraphqlQuery(payload.query)) return null
    return {
      message: { command, identifier: channel, data: payload },
      payload,
    }
  }

  if (!message) return null
  return { message: { identifier: channel, data: message }, payload: message }
}

/**
 * Read a WebSocket or EventSource message, or get null if it is not GraphQL,
 * such as a ping. Protocols like graphql-ws have the GraphQL in `payload`.
 */
export const parseSubscriptionMessage = (
  text: string,
  direction: 'send' | 'receive'
): ISubscriptionPayload | null => {
  const message = parse<unknown>(text)
  if (!isRecord(message)) return null
  if (!('payload' in message)) return parseRailsMessage(message, direction)

  const { payload } = message
  if (!isRecord(payload)) return null
  const isGraphql =
    direction === 'send' ? isGraphqlQuery(payload.query) : 'data' in payload
  return isGraphql ? { message, payload } : null
}
