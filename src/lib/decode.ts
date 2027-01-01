import { getHeader, type IHeader } from './headers'

export type Bytes = Uint8Array<ArrayBuffer>

/** Join pieces of a body. A character can be split between two of them */
export const joinBytes = (pieces: ArrayBuffer[]): Bytes => {
  const length = pieces.reduce((total, piece) => total + piece.byteLength, 0)
  const result = new Uint8Array(length)
  let offset = 0
  for (const piece of pieces) {
    result.set(new Uint8Array(piece), offset)
    offset += piece.byteLength
  }
  return result
}

/** Bytes from a string that holds one byte in each character */
export const binaryStringToBytes = (text: string): Bytes =>
  Uint8Array.from(text, (char) => char.charCodeAt(0))

export const decodeText = (bytes: Bytes): string =>
  new TextDecoder().decode(bytes)

const decompress = (bytes: Bytes, format: CompressionFormat) => {
  const stream = new Response(bytes).body!.pipeThrough(
    new DecompressionStream(format)
  )
  return new Response(stream).text()
}

/** The text of a body, decompressed if its headers say it needs it */
export const decodeBody = async (
  bytes: Bytes,
  headers: IHeader[]
): Promise<string> => {
  const encoding = getHeader(headers, 'content-encoding')
  if (encoding === 'gzip' || encoding === 'deflate') {
    return decompress(bytes, encoding)
  }
  return decodeText(bytes)
}
