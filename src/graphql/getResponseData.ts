import { isRecord, parse } from '@/lib/safeJson'
import { mergeResponseParts } from './incremental'

/**
 * A response as one value, however many parts it arrived in. Null when it is
 * not JSON.
 */
export const getResponseData = ({
  body,
  stream,
}: {
  body: string
  stream?: { parts: string[] }
}): unknown => {
  if (!stream?.parts.length) return parse<unknown>(body)

  const merged = mergeResponseParts(stream.parts)
  if (!isRecord(merged)) return merged
  // Only tells the client whether to expect another part
  const { hasNext, ...data } = merged
  return data
}
