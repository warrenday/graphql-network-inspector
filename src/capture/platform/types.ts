import type { Bytes } from '@/lib/decode'
import type { IHeader } from '@/lib/headers'

/**
 * What capturing needs from the browser, as plain data. Only the files next to
 * this one know which browser API it comes from.
 */

/** A request as it leaves. Its headers are reported separately, just after */
export interface IStartedRequest {
  /** Redirects report the same id again */
  id: string
  /** In milliseconds, as from Date.now() */
  startedAt: number
  url: string
  method: string
  body?: Bytes
}

export interface IFinishedRequest {
  /** In milliseconds, as from Date.now() */
  startedAt: number
  url: string
  method: string
  headers: IHeader[]
  headersSize: number
  /** The text of the body, already decompressed */
  body?: string
  status: number
  /** In milliseconds */
  time: number
  /** Answered by a service worker. It may have made a request of its own */
  isFromServiceWorker: boolean
  response: { headers: IHeader[]; headersSize: number; bodySize: number }
  /** The text of the response. Read it only for requests worth showing */
  getResponseBody(): Promise<string>
}

/** One thing happening on a WebSocket or an event stream */
export type ConnectionEvent =
  | {
      type: 'opened'
      id: string
      url: string
      method: string
      status: number
      /** In milliseconds, as from Date.now() */
      startedAt: number
      requestHeaders: IHeader[]
      body?: string
      /** Also reported as an ordinary request */
      isRequest: boolean
    }
  | {
      type: 'accepted'
      id: string
      status?: number
      requestHeaders?: IHeader[]
      responseHeaders: IHeader[]
      /** False for an ordinary response, which carries no messages */
      isStream: boolean
    }
  | {
      type: 'message'
      id: string
      direction: 'send' | 'receive'
      text: string
      /** From an event stream, rather than a WebSocket */
      isEvent: boolean
    }
  | { type: 'closed'; id: string }

export type Unsubscribe = () => void

export interface ICapturePlatform {
  /** Requests as they start. Panels in Firefox cannot see them */
  requests: {
    subscribe(handlers: {
      onStarted: (request: IStartedRequest) => void
      onHeaders: (id: string, headers: IHeader[]) => void
    }): Unsubscribe
  } | null
  responses: {
    subscribe(onFinished: (request: IFinishedRequest) => void): Unsubscribe
    /** Requests that finished before the panel opened */
    getHistory(): Promise<IFinishedRequest[]>
  }
  /** Live connections. Only available where extensions can use a debugger */
  connections: {
    subscribe(onEvent: (event: ConnectionEvent) => void): Unsubscribe
  } | null
  /**
   * The inspected page was replaced or reloaded, and when that began. Not
   * called when a page only changes its own address.
   */
  onNavigated(callback: (startedAt: number) => void): Unsubscribe
}
