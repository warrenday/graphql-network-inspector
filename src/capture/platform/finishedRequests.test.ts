import { installFakeChrome } from '@test/fakeChrome'
import { chromeProvider } from '@/browser/chromeProvider'
import { createFinishedRequests } from './finishedRequests'

interface IEntryOptions {
  requestBody?: string
  requestHeaders?: { name: string; value: string }[]
  response?: object
  content?: string
  hasGetContent?: boolean
}

/** What Firefox 162 was seen to report for one request */
const createFirefoxEntry = (options: IEntryOptions = {}) => ({
  startedDateTime: '2026-01-01T00:00:00.000+00:00',
  time: 1,
  request: {
    url: 'http://localhost/graphql',
    method: 'POST',
    headers: options.requestHeaders ?? [],
    headersSize: 100,
    postData: { mimeType: 'application/json', text: options.requestBody },
  },
  response: {
    status: 200,
    headers: [],
    headersSize: 188,
    bodySize: 208,
    ...options.response,
  },
  ...(options.hasGetContent !== false && {
    getContent: (callback: (content: string, encoding: string) => void) =>
      callback(options.content ?? '{}', 'application/json'),
  }),
})

const getFinished = async (options?: IEntryOptions) => {
  installFakeChrome({ isLimited: true })
  const chrome = chromeProvider()
  chrome.devtools.network.getHAR = ((callback: (har: object) => void) =>
    callback({ entries: [createFirefoxEntry(options)] })) as never
  const [finished] = await createFinishedRequests(chrome).getHistory()
  return finished
}

describe('createFinishedRequests, in Firefox', () => {
  it('unpacks a compressed request body', async () => {
    const stream = new Response('{"query":"{ a }"}').body!.pipeThrough(
      new CompressionStream('gzip')
    )
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer())

    const { body } = await getFinished({
      requestBody: String.fromCharCode(...bytes),
      requestHeaders: [{ name: 'Content-Encoding', value: 'gzip' }],
    })

    expect(body).toBe('{"query":"{ a }"}')
  })

  it.each([
    ['takes the headers off the size', {}, 20],
    ['has no size for a failed request', { status: 0, bodySize: 688 }, 0],
  ])('%s', async (_, response, expected) => {
    const finished = await getFinished({ response })

    expect(finished.response.bodySize).toBe(expected)
  })

  it('removes the zeros that stand for the missing end', async () => {
    const { getResponseBody } = await getFinished({
      content: `{"data":"x${'\0'.repeat(1000)}`,
    })

    await expect(getResponseBody()).resolves.toBe('{"data":"x')
  })

  it('reads a response from the entry itself, as getHAR gives it', async () => {
    const { getResponseBody } = await getFinished({
      response: { content: { text: '{"data":1}', mimeType: '' } },
      hasGetContent: false,
    })

    await expect(getResponseBody()).resolves.toBe('{"data":1}')
  })
})
