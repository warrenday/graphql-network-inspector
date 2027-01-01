import type { INetworkRequest } from '@/capture/types'

// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\x00-\x1f\x7f]/g

/**
 * Text as one argument for a shell. Line breaks and other control characters
 * would not survive being pasted, so text with those is written as $'…', which
 * Bash and Zsh understand.
 */
const quote = (text: string) => {
  if (text.search(CONTROL_CHARACTERS) === -1) {
    return `'${text.replaceAll("'", `'\\''`)}'`
  }
  const escaped = text
    .replace(/[\\']/g, '\\$&')
    .replaceAll('\r', '\\r')
    .replaceAll('\n', '\\n')
    .replace(
      CONTROL_CHARACTERS,
      (character) =>
        `\\x${character.charCodeAt(0).toString(16).padStart(2, '0')}`
    )
  return `$'${escaped}'`
}

/** Worked out by curl itself, or untrue as the body is not compressed here */
const EXCLUDED_HEADERS = [
  ':authority',
  ':method',
  ':path',
  ':scheme',
  'content-length',
  'accept-encoding',
  'content-encoding',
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
    `curl ${quote(url)}`,
    // Brackets have a meaning to curl, and GraphQL in an address has many
    ...(/[[\]{}]/.test(url) ? ['--globoff'] : []),
    ...headers.map(({ name, value }) => `-H ${quote(`${name}: ${value}`)}`),
    ...(method === 'GET' ? [] : [`-X ${method}`]),
    ...(sent.body ? [`--data-raw ${quote(sent.body)}`] : []),
  ].join(' \\\n  ')
}
