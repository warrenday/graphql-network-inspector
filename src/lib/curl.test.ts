// @ts-expect-error The app has no Node types, so it cannot use Node by mistake
import { execFileSync } from 'node:child_process'
import { toBrowserEvents } from '@test/browserEvents'
import { aCompleteRequest } from '@test/requests'
import { getScenario, type ScenarioName } from '@test/scenarios'
import type { IHeader } from '@/lib/headers'
import { toCurl } from './curl'

const createCurl = ({
  headers = [],
  body,
  ...request
}: {
  url?: string
  method?: string
  headers?: IHeader[]
  body?: string
}) => toCurl(aCompleteRequest({ ...request, sent: { headers, body } }))

const scenarioToCurl = (name: ScenarioName) => {
  const [, entry] = toBrowserEvents(getScenario(name)).at(-1)!
  const { request } = entry as chrome.devtools.network.Request
  return createCurl({ ...request, body: request.postData?.text })
}

/** What curl would receive when the command is pasted into a shell */
const runInShell = (command: string) =>
  execFileSync(
    '/bin/sh',
    ['-c', `curl() { printf '%s\\0' "$@"; }\n${command}`],
    { stdio: ['ignore', 'pipe', 'ignore'] }
  )
    .toString()
    .split('\0')
    .slice(0, -1)

const getArgument = (args: string[], flag: string) =>
  args[args.indexOf(flag) + 1]

describe('toCurl', () => {
  it('writes the URL, headers, method and body', () => {
    const curl = createCurl({
      headers: [{ name: 'authorization', value: 'Bearer token123' }],
      body: '{"query":"{ test }"}',
    })

    expect(curl).toBe(
      [
        "curl 'https://api.example.com/graphql'",
        "-H 'authorization: Bearer token123'",
        '-X POST',
        `--data-raw '{"query":"{ test }"}'`,
      ].join(' \\\n  ')
    )
  })

  it('leaves out the method and body of a GET request', () => {
    const url = 'https://api.example.com/graphql?a=1&b=2'

    expect(createCurl({ url, method: 'GET' })).toBe(`curl '${url}'`)
  })

  it('leaves out headers that curl works out for itself', () => {
    const curl = createCurl({
      headers: [
        { name: ':authority', value: 'api.example.com' },
        { name: 'Content-Length', value: '100' },
        { name: 'accept-encoding', value: 'gzip' },
        { name: 'x-kept', value: 'yes' },
      ],
    })

    expect(curl.match(/-H '[^']*'/g)).toEqual(["-H 'x-kept: yes'"])
  })

  it('returns nothing until the request has finished', () => {
    expect(toCurl(aCompleteRequest({ response: null }))).toBe('')
  })

  it('encodes a binary body without Node, which browsers do not have', () => {
    vi.stubGlobal('Buffer', undefined)

    const curl = createCurl({
      body: '\u0001\u0002é',
    })

    vi.unstubAllGlobals()
    expect(curl).toContain("--data-raw 'AQLDqQ=='")
  })

  describe('when pasted into a shell', () => {
    it.each<ScenarioName>(['GetUser', 'NonEnglish'])(
      'sends the same body: %s',
      (name) => {
        const args = runInShell(scenarioToCurl(name))

        expect(JSON.parse(getArgument(args, '--data-raw'))).toEqual(
          JSON.parse(getScenario(name).body as string)
        )
      }
    )

    // Quotes are not escaped. Fixed in phase 8
    it.fails('sends the same body: Quotes', () => {
      const args = runInShell(scenarioToCurl('Quotes'))

      expect(JSON.parse(getArgument(args, '--data-raw'))).toEqual(
        JSON.parse(getScenario('Quotes').body as string)
      )
    })

    it.fails('sends the same header when it has quotes', () => {
      const value = `it's "quoted"`
      const args = runInShell(
        createCurl({ headers: [{ name: 'x-custom', value }] })
      )

      expect(getArgument(args, '-H')).toBe(`x-custom: ${value}`)
    })
  })
})
