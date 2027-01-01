import type { IApolloServerTracing } from './tracing'

/**
 * Reads the traces of Apollo Server 4 and later, `extensions.ftv1`: a protobuf
 * message in base64. Only the fields the Tracing tab needs, from
 * https://www.npmjs.com/package/@apollo/usage-reporting-protobuf
 */

type Field =
  { number: number; value: number } | { number: number; bytes: Uint8Array }

/** How protobuf says what follows a field number */
const WIRE_TYPE = { varint: 0, fixed64: 1, bytes: 2, fixed32: 5 }

const readFields = (message: Uint8Array): Field[] => {
  const fields: Field[] = []
  let position = 0

  // Without bit operators, which would cut off anything over 32 bits
  const readVarint = () => {
    let value = 0
    let factor = 1
    for (;;) {
      if (position >= message.length) throw new Error('The message is cut off')
      const byte = message[position++]
      value += (byte % 128) * factor
      if (byte < 128) return value
      factor *= 128
    }
  }

  while (position < message.length) {
    const tag = readVarint()
    const number = Math.floor(tag / 8)
    switch (tag % 8) {
      case WIRE_TYPE.varint:
        fields.push({ number, value: readVarint() })
        break
      case WIRE_TYPE.bytes: {
        const length = readVarint()
        const bytes = message.subarray(position, position + length)
        fields.push({ number, bytes })
        position += length
        break
      }
      case WIRE_TYPE.fixed64:
        position += 8
        break
      case WIRE_TYPE.fixed32:
        position += 4
        break
      default:
        throw new Error('Not a protobuf message')
    }
  }
  return fields
}

const TRACE = { endTime: 3, startTime: 4, duration: 11, root: 14 }
const TIMESTAMP = { seconds: 1, nanos: 2 }
const NODE = {
  responseName: 1,
  index: 2,
  type: 3,
  startTime: 8,
  endTime: 9,
  child: 12,
  parentType: 13,
  originalFieldName: 14,
}

const readMessage = (bytes: Uint8Array) => {
  const fields = readFields(bytes)
  const getAllBytes = (number: number) =>
    fields.flatMap((field) =>
      field.number === number && 'bytes' in field ? [field.bytes] : []
    )
  return {
    getAllBytes,
    getNumber: (number: number) => {
      const field = fields.find((field) => field.number === number)
      return field && 'value' in field ? field.value : undefined
    },
    getText: (number: number) => {
      const [text] = getAllBytes(number)
      return text && new TextDecoder().decode(text)
    },
  }
}

type Resolver = IApolloServerTracing['execution']['resolvers'][number]

const readNode = (
  bytes: Uint8Array,
  parentPath: Resolver['path']
): Resolver[] => {
  const node = readMessage(bytes)
  const name = node.getText(NODE.responseName)
  const id = name ?? node.getNumber(NODE.index)
  const path = id === undefined ? parentPath : [...parentPath, id]
  const children = node
    .getAllBytes(NODE.child)
    .flatMap((child) => readNode(child, path))
  // The root and the items of a list are not resolved by themselves
  if (name === undefined) return children

  const startOffset = node.getNumber(NODE.startTime) ?? 0
  const endOffset = node.getNumber(NODE.endTime) ?? startOffset
  return [
    {
      path,
      parentType: node.getText(NODE.parentType) ?? '',
      fieldName: node.getText(NODE.originalFieldName) ?? name,
      returnType: node.getText(NODE.type) ?? '',
      startOffset,
      duration: endOffset - startOffset,
    },
    ...children,
  ]
}

const readTimestamp = (bytes: Uint8Array | undefined) => {
  if (!bytes) return ''
  const { getNumber } = readMessage(bytes)
  const seconds = getNumber(TIMESTAMP.seconds) ?? 0
  const nanos = getNumber(TIMESTAMP.nanos) ?? 0
  return new Date(seconds * 1_000 + nanos / 1_000_000).toISOString()
}

/** The trace, or undefined when it cannot be read */
export const decodeFtv1 = (text: string): IApolloServerTracing | undefined => {
  try {
    const bytes = Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
    const trace = readMessage(bytes)
    const [root] = trace.getAllBytes(TRACE.root)
    if (!root) return undefined
    return {
      version: 1,
      startTime: readTimestamp(trace.getAllBytes(TRACE.startTime)[0]),
      endTime: readTimestamp(trace.getAllBytes(TRACE.endTime)[0]),
      duration: trace.getNumber(TRACE.duration) ?? 0,
      execution: { resolvers: readNode(root, []) },
    }
  } catch {
    return undefined
  }
}
