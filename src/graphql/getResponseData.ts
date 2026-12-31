import { parse } from '@/lib/safeJson'
import { mergeEvents, mergeResponseParts } from './incremental'

/**
 * A response as one value, however many parts it arrived in. Null when it is
 * not JSON.
 */
export const getResponseData = ({
  body,
  stream,
}: {
  body: string
  stream?: { kind: 'incremental' | 'events'; parts: string[] }
}): unknown => {
  if (!stream?.parts.length) return parse<unknown>(body)
  return stream.kind === 'events'
    ? mergeEvents(stream.parts)
    : mergeResponseParts(stream.parts)
}
