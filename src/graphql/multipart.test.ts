import dedent from 'dedent'
import {
  getMultipartBoundary,
  parseMultipartForm,
  parseMultipartMixed,
} from './multipart'

const contentType = (value: string) => [{ name: 'Content-Type', value }]

describe('getMultipartBoundary', () => {
  it.each([
    ['multipart/mixed; boundary=graphql; deferSpec=20220824', 'graphql'],
    ['multipart/mixed; boundary="graphql"', 'graphql'],
    ['multipart/mixed;boundary="-"', '-'],
    ['multipart/form-data; boundary=graphql', undefined],
    ['application/json', undefined],
  ])('reads %s', (value, expected) => {
    expect(getMultipartBoundary(contentType(value), 'multipart/mixed')).toBe(
      expected
    )
  })

  it('finds nothing without a content type', () => {
    expect(getMultipartBoundary([], 'multipart/mixed')).toBeUndefined()
  })
})

describe('parseMultipartMixed', () => {
  it('returns the body of each part', () => {
    const body = dedent`
      ---
      Content-Type: application/json; charset=utf-8
      Content-Length: 60

      {"data":{"user":{"id":"1"}},"hasNext":true}
      ---
      Content-Type: application/json; charset=utf-8

      {"incremental":[{"data":{"name":"Ann"},"path":["user"]}],"hasNext":false}
      -----
    `

    expect(parseMultipartMixed(body, '-')).toEqual([
      '{"data":{"user":{"id":"1"}},"hasNext":true}',
      '{"incremental":[{"data":{"name":"Ann"},"path":["user"]}],"hasNext":false}',
    ])
  })

  it('accepts Windows line endings', () => {
    const body =
      '---\r\nContent-Type: application/json\r\n\r\n{"data":1}\r\n-----\r\n'

    expect(parseMultipartMixed(body, '-')).toEqual(['{"data":1}'])
  })

  it('skips empty parts', () => {
    const body = dedent`
      ---
      Content-Type: application/json

      {"data":1}
      ---

      ---
      Content-Type: application/json

      {"data":2}
      -----
    `

    expect(parseMultipartMixed(body, '-')).toEqual(['{"data":1}', '{"data":2}'])
  })

  it('finds no parts in anything else', () => {
    expect(parseMultipartMixed('not multipart', '-')).toEqual([])
  })
})

describe('parseMultipartForm', () => {
  it('returns the text of each field', () => {
    const boundary = '----WebKitFormBoundaryfEJbArX25kAvAsQX'
    const body = [
      `--${boundary}\r\nContent-Disposition: form-data; name="operations"\r\n\r\n{"query":"{ a }"}\r\n`,
      `--${boundary}\r\nContent-Disposition: form-data; name="1"; filename="test.txt"\r\nContent-Type: text/plain\r\n\r\ntest\r\n`,
      `--${boundary}--\r\n`,
    ].join('')

    expect(parseMultipartForm(body, boundary)).toEqual({
      operations: '{"query":"{ a }"}',
      1: 'test',
    })
  })
})
