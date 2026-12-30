import { decodeBody, decodeText, joinBytes } from './decode'

const encode = (text: string) => new TextEncoder().encode(text)

const compress = async (text: string, format: CompressionFormat) => {
  const stream = new Response(text).body!.pipeThrough(
    new CompressionStream(format)
  )
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

describe('joinBytes', () => {
  it('keeps a character that was split between two pieces', () => {
    const bytes = encode('é')

    const joined = joinBytes([bytes.slice(0, 1).buffer, bytes.slice(1).buffer])

    expect(decodeText(joined)).toBe('é')
  })
})

describe('decodeBody', () => {
  it('returns plain text', async () => {
    expect(await decodeBody(encode('žluť'), [])).toBe('žluť')
  })

  it.each<CompressionFormat>(['gzip', 'deflate'])(
    'decompresses %s',
    async (format) => {
      const headers = [{ name: 'Content-Encoding', value: format }]

      expect(await decodeBody(await compress('text', format), headers)).toBe(
        'text'
      )
    }
  )
})
