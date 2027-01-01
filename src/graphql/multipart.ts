import { getHeader, type IHeader } from '@/lib/headers'

/**
 * The boundary from a content-type header such as
 * `multipart/mixed; boundary="graphql"`, if it is of the given type.
 */
export const getMultipartBoundary = (
  headers: IHeader[],
  type: 'multipart/mixed' | 'multipart/form-data'
): string | undefined => {
  const contentType = getHeader(headers, 'content-type')
  if (!contentType?.includes(type)) return undefined
  return contentType.match(/boundary="?([^";,]+)"?/)?.[1]
}

/**
 * The fields of a multipart/form-data body, as text.
 *
 * ```text
 * --boundary
 * Content-Disposition: form-data; name="operations"
 *
 * {"query":"mutation($file: Upload!) { upload(file: $file) { id } }"}
 * --boundary--
 * ```
 */
export const parseMultipartForm = (
  body: string,
  boundary: string
): Record<string, string> => {
  const fields: Record<string, string> = {}
  for (const part of splitParts(body, boundary)) {
    const name = part.headers.match(/name="([^"]*)"/)?.[1]
    if (name) fields[name] = part.body
  }
  return fields
}

/**
 * The parts of a multipart/mixed response, which servers use for `@defer` and
 * `@stream`. The first is the initial response and the others add to it.
 *
 * ```text
 * --graphql
 * Content-Type: application/json
 *
 * {"data":{"user":{"id":"1"}},"hasNext":true}
 * --graphql
 * Content-Type: application/json
 *
 * {"incremental":[{"data":{"name":"John"},"path":["user"]}],"hasNext":false}
 * --graphql--
 * ```
 */
export const parseMultipartMixed = (body: string, boundary: string): string[] =>
  splitParts(body, boundary)
    .map((part) => part.body)
    .filter(Boolean)

const splitParts = (body: string, boundary: string) =>
  body.split(`--${boundary}`).flatMap((part) => {
    const text = part.replace(/\r\n?/g, '\n')
    const headersEnd = text.indexOf('\n\n')
    // Text before the first boundary and after the last has no headers
    if (headersEnd === -1) return []
    return {
      headers: text.slice(0, headersEnd),
      body: text.slice(headersEnd).trim(),
    }
  })
