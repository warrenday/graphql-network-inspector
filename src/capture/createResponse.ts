import { getErrorMessages } from '@/graphql/errors'
import { getMultipartBoundary, parseMultipartMixed } from '@/graphql/multipart'
import { isEventStream, parseEventStream } from '@/graphql/sse'
import type { IHeader } from '@/lib/headers'
import type { IFinishedRequest } from './platform'
import type { INetworkResponse, IResponseStream } from './types'

const getStream = (
  headers: IHeader[],
  body: string
): IResponseStream | undefined => {
  const boundary = getMultipartBoundary(headers, 'multipart/mixed')
  if (boundary) {
    return { kind: 'incremental', parts: parseMultipartMixed(body, boundary) }
  }
  if (isEventStream(headers)) {
    return { kind: 'events', parts: parseEventStream(body) }
  }
  return undefined
}

export const createResponse = (
  response: IFinishedRequest['response'],
  body: string
): INetworkResponse => {
  const stream = getStream(response.headers, body)
  return {
    ...response,
    body,
    stream,
    errors: (stream?.parts ?? [body]).flatMap(getErrorMessages),
  }
}
