import type {
  IGraphqlRequestBody,
  IOperationDetails,
} from '@/graphql/parseRequest'
import type { ISubscriptionPayload } from '@/graphql/subscriptionMessage'
import type { IHeader } from '@/lib/headers'

/** How a response that arrived in parts fits together */
export interface IResponseStream {
  /** `@defer` and `@stream` add to the first part. Each event stands alone */
  kind: 'incremental' | 'events'
  parts: string[]
}

export interface INetworkResponse {
  headers: IHeader[]
  headersSize: number
  /** Everything the server sent, exactly as it arrived */
  body: string
  bodySize: number
  /** GraphQL error messages, from every part and every batched operation */
  errors: string[]
  stream?: IResponseStream
}

/** A GraphQL request, with its response once that has arrived */
export interface INetworkRequest {
  id: string
  url: string
  method: string
  /** In milliseconds, as from Date.now() */
  startedAt: number
  /** -1 while pending, and 0 when the request failed */
  status: number
  time: number
  request: {
    primaryOperation: IOperationDetails
    /** The name and type of every operation. Several in a batch */
    operations: IOperationDetails[]
    headers: IHeader[]
    headersSize: number
    body: IGraphqlRequestBody[]
    bodySize: number
  }
  response?: INetworkResponse
  /** The request as it was finally sent, for copying. Known once finished */
  sent?: { headers: IHeader[]; body?: string }
}

export interface IClearOptions {
  /** Drop only what can no longer finish, such as when the page changes */
  keepFinished?: boolean
  /** Leave what started after this alone. In milliseconds, as from Date.now() */
  before?: number
}

export interface ISubscriptionMessage extends ISubscriptionPayload {
  type: 'send' | 'receive'
  /** In milliseconds, as from Date.now() */
  time: number
}

/** A subscription, and the messages of the connection that belong to it */
export interface ISubscription {
  id: string
  name: string
  /** An ordinary request that is answered bit by bit, so it is listed twice */
  isRequest: boolean
  url: string
  method: string
  status: number
  startedAt: number
  messages: ISubscriptionMessage[]
  request: { headers: IHeader[] }
  response: { headers: IHeader[] }
}
