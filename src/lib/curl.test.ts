// @ts-expect-error The app has no Node types, so it cannot use Node by mistake
import { execFileSync } from 'node:child_process'
import { toBrowserEvents } from '@test/browserEvents'
import { aCompleteRequest } from '@test/requests'
import { getScenario, type ScenarioName } from '@test/scenarios'
import type { IHeader } from './headers'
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
    '/bin/bash',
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

  it('turns off the meaning of brackets in an address', () => {
    expect(
      createCurl({ url: 'https://a.example/?query={a}', method: 'GET' })
    ).toContain('--globoff')
  })

  describe('when pasted into a shell', () => {
    it.each<ScenarioName>(['GetUser', 'NonEnglish', 'Quotes'])(
      'sends the same body: %s',
      (name) => {
        const args = runInShell(scenarioToCurl(name))

        expect(JSON.parse(getArgument(args, '--data-raw'))).toEqual(
          JSON.parse(getScenario(name).body as string)
        )
      }
    )

    it.each([
      'line\r\nbreaks\n',
      "\u0001 control's \\ \\n é 🚀",
      '$HOME `id` !! "a"',
    ])('sends exactly the same text: %j', (body) => {
      const args = runInShell(createCurl({ body }))

      expect(getArgument(args, '--data-raw')).toBe(body)
    })

    it('sends the same form', () => {
      const [, entry] = toBrowserEvents(getScenario('Upload')).at(-1)!
      const { request } = entry as chrome.devtools.network.Request

      expect(
        getArgument(runInShell(scenarioToCurl('Upload')), '--data-raw')
      ).toBe(request.postData?.text)
    })

    it('sends the same header when it has quotes', () => {
      const value = `it's "quoted"`
      const args = runInShell(
        createCurl({ headers: [{ name: 'x-custom', value }] })
      )

      expect(getArgument(args, '-H')).toBe(`x-custom: ${value}`)
    })
  })
})
