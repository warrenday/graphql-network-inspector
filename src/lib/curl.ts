import type { INetworkRequest } from '@/capture/types'

const toBase64 = (text: string) => {
  const bytes = Array.from(new TextEncoder().encode(text))
  return btoa(bytes.map((byte) => String.fromCharCode(byte)).join(''))
}

/**
 * Formats request body with proper escaping and unicode handling
 * @param text - Raw request body text
 * @returns Formatted body string with proper escaping
 */
const formatBody = (text: string): string => {
  // Handle multipart form data
  if (text.includes('Content-Type: multipart/form-data')) {
    return text
      .split('\r\n')
      .map((line) => line.replace(/'/g, "'\\''"))
      .join('\\r\\n')
  }

  // Handle binary data using character codes
  const hasBinaryData = Array.from(text).some((char) => {
    const code = char.charCodeAt(0)
    return code <= 8 || (code >= 14 && code <= 31)
  })

  if (hasBinaryData) {
    return toBase64(text)
  }

  // Normal JSON handling
  try {
    const body = JSON.parse(text)
    return JSON.stringify(body).replace(
      /[^\x20-\x7E]/g,
      (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
    )
  } catch {
    return text
  }
}

/** Chrome's devtools leave these out, as curl works them out itself */
const EXCLUDED_HEADERS = [
  ':authority',
  ':method',
  ':path',
  ':scheme',
  'content-length',
  'accept-encoding',
]

/**
 * The request as a cURL command, in the format Chrome's devtools use. Empty
 * while it is pending, because the browser may still add headers.
 *
 * @example
 * // curl 'https://api.example.com/graphql' \
 * //   -H 'content-type: application/json' \
 * //   -X POST \
 * //   --data-raw '{"query":"{ test }"}'
 */
export const toCurl = (request: INetworkRequest): string => {
  const { url, method, sent } = request
  if (!sent) return ''

  const headers = sent.headers.filter(
    ({ name }) => !EXCLUDED_HEADERS.includes(name.toLowerCase())
  )
  return [
    `curl '${url}'`,
    ...headers.map(({ name, value }) => `-H '${name}: ${value}'`),
    ...(method === 'GET' ? [] : [`-X ${method}`]),
    ...(sent.body ? [`--data-raw '${formatBody(sent.body)}'`] : []),
  ].join(' \\\n  ')
}
