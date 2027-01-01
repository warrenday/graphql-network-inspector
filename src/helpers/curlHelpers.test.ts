// @ts-expect-error The app has no Node types, so it cannot use Node by mistake
import { execFileSync } from 'node:child_process'
import { toBrowserEvents } from '@test/browserEvents'
import { aCompleteRequest } from '@test/requests'
import { getScenario, type ScenarioName } from '@test/scenarios'
import { getNetworkCurl } from './curlHelpers'

type HarRequest = chrome.devtools.network.Request['request']

const toCurl = (request: Partial<HarRequest>) =>
  getNetworkCurl(
    aCompleteRequest({
      native: {
        networkRequest: {
          request: {
            url: 'https://api.example.com/graphql',
            method: 'POST',
            headers: [],
            ...request,
          },
        } as unknown as chrome.devtools.network.Request,
      },
    })
  )

const scenarioToCurl = (name: ScenarioName) => {
  const [, entry] = toBrowserEvents(getScenario(name)).at(-1)!
  return toCurl((entry as chrome.devtools.network.Request).request)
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

describe('getNetworkCurl', () => {
  it('writes the URL, headers, method and body', async () => {
    const curl = await toCurl({
      headers: [{ name: 'authorization', value: 'Bearer token123' }],
      postData: { mimeType: 'application/json', text: '{"query":"{ test }"}' },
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

  it('leaves out the method and body of a GET request', async () => {
    const url = 'https://api.example.com/graphql?a=1&b=2'

    expect(await toCurl({ url, method: 'GET' })).toBe(`curl '${url}'`)
  })

  it('leaves out headers that curl works out for itself', async () => {
    const curl = await toCurl({
      headers: [
        { name: ':authority', value: 'api.example.com' },
        { name: 'Content-Length', value: '100' },
        { name: 'accept-encoding', value: 'gzip' },
        { name: 'x-kept', value: 'yes' },
      ],
    })

    expect(curl.match(/-H '[^']*'/g)).toEqual(["-H 'x-kept: yes'"])
  })

  it('returns nothing without data from the devtools', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(await getNetworkCurl(aCompleteRequest())).toBe('')
    expect(warn).toHaveBeenCalledWith('No Chrome request data available')
  })

  it('encodes a binary body without Node, which browsers do not have', async () => {
    vi.stubGlobal('Buffer', undefined)

    const curl = await toCurl({
      postData: { mimeType: '', text: '\u0001\u0002é' },
    })

    vi.unstubAllGlobals()
    expect(curl).toContain("--data-raw 'AQLDqQ=='")
  })

  describe('when pasted into a shell', () => {
    it.each<ScenarioName>(['GetUser', 'NonEnglish'])(
      'sends the same body: %s',
      async (name) => {
        const args = runInShell(await scenarioToCurl(name))

        expect(JSON.parse(getArgument(args, '--data-raw'))).toEqual(
          JSON.parse(getScenario(name).body as string)
        )
      }
    )

    // Quotes are not escaped. Fixed in phase 8
    it.fails('sends the same body: Quotes', async () => {
      const args = runInShell(await scenarioToCurl('Quotes'))

      expect(JSON.parse(getArgument(args, '--data-raw'))).toEqual(
        JSON.parse(getScenario('Quotes').body as string)
      )
    })

    it.fails('sends the same header when it has quotes', async () => {
      const value = `it's "quoted"`
      const args = runInShell(
        await toCurl({ headers: [{ name: 'x-custom', value }] })
      )

      expect(getArgument(args, '-H')).toBe(`x-custom: ${value}`)
    })
  })
})
