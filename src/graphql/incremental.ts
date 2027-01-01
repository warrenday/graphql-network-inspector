import { isRecord, parse } from '@/lib/safeJson'

type Path = (string | number)[]

/** A later part of a response, which adds to what is at its path */
export interface IIncrementalChunk {
  data?: unknown
  /** More items for a list, from @stream */
  items?: unknown[] | null
  path?: Path
  errors?: unknown[]
  extensions?: object
}

/** Lists are joined, objects combined, and any other value replaced */
const deepMerge = (target: unknown, source: unknown): unknown => {
  if (target === undefined || target === null) return source ?? target
  if (source === undefined || source === null) return target
  if (Array.isArray(target) && Array.isArray(source)) {
    return [...target, ...source]
  }
  if (!isRecord(target) || !isRecord(source)) return source

  const result = { ...target }
  for (const [key, value] of Object.entries(source)) {
    result[key] = key in result ? deepMerge(result[key], value) : value
  }
  return result
}

/** Merge a value in at a path, creating whatever is missing on the way */
const mergeAtPath = (
  target: unknown,
  [key, ...rest]: Path,
  value: unknown
): unknown => {
  if (key === undefined) return deepMerge(target, value)
  if (typeof key === 'number') {
    const list = Array.isArray(target) ? [...target] : []
    list[key] = mergeAtPath(list[key], rest, value)
    return list
  }
  const record = isRecord(target) ? target : {}
  return { ...record, [key]: mergeAtPath(record[key], rest, value) }
}

/**
 * Add one chunk to a response.
 *
 * @example
 * mergeIncrementalChunk(
 *   { data: { user: { id: '1' } } },
 *   { data: { name: 'John' }, path: ['user'] }
 * )
 * // { data: { user: { id: '1', name: 'John' } } }
 */
export const mergeIncrementalChunk = (
  response: unknown,
  { data, items, path, errors, extensions }: IIncrementalChunk
): Record<string, unknown> => {
  const result = isRecord(response) ? { ...response } : {}
  if (path && data !== undefined) {
    result.data = mergeAtPath(result.data, path, data)
  }
  if (path && items) {
    // The older format says where the first item goes
    const listPath = typeof path.at(-1) === 'number' ? path.slice(0, -1) : path
    result.data = mergeAtPath(result.data, listPath, items)
  }
  if (errors) result.errors = deepMerge(result.errors, errors)
  if (extensions) {
    result.extensions = { ...(result.extensions as object), ...extensions }
  }
  return result
}

/**
 * What the newer format says about a part that is still to come. Later messages
 * only give its id.
 */
interface IPendingPart {
  id: string
  path: Path
}

interface IIdentifiedChunk extends IIncrementalChunk {
  id?: string
  /** From the path of the pending part */
  subPath?: Path
}

interface IResponsePart extends IIncrementalChunk {
  pending?: IPendingPart[]
  incremental?: IIdentifiedChunk[]
  completed?: { id: string; errors?: unknown[] }[]
}

const isPart = (value: unknown): value is IResponsePart => isRecord(value)

const mergePart = (
  response: unknown,
  part: IResponsePart,
  paths: Map<string, Path>
): unknown => {
  // Servers send either a list of chunks, or one chunk by itself
  if (!part.incremental && !part.completed) {
    if ('path' in part) return mergeIncrementalChunk(response, part)
    return deepMerge(response, part)
  }

  const chunks = (part.incremental ?? []).map(({ id, subPath, ...chunk }) => {
    const path = id === undefined ? undefined : paths.get(id)
    // Only @defer has more to add. A list goes on where it left off
    return path ? { ...chunk, path: [...path, ...(subPath ?? [])] } : chunk
  })
  // A part can also end because it failed
  const failures = (part.completed ?? []).filter(({ errors }) => errors)
  return [...chunks, ...failures].reduce<unknown>(
    (result, chunk) => mergeIncrementalChunk(result, chunk),
    response
  )
}

/** Fields that only tell the client which parts to expect */
const withoutProtocol = ({
  pending: _pending,
  completed: _completed,
  hasNext: _hasNext,
  ...rest
}: Record<string, unknown>) => rest

/** The complete response, from the parts it was sent in */
export const mergeResponseParts = (parts: string[]): unknown => {
  const paths = new Map<string, Path>()
  const merged = parts.reduce<unknown>((response, text, index) => {
    const part = parse<unknown>(text)
    if (!isPart(part)) return index === 0 ? (part ?? {}) : response
    part.pending?.forEach(({ id, path }) => paths.set(id, path))
    return index === 0 ? part : mergePart(response, part, paths)
  }, {})
  return isRecord(merged) ? withoutProtocol(merged) : merged
}

/** Whether an event adds to the one before it, rather than being a new result */
const isContinuation = (text: string) => {
  const part = parse<unknown>(text)
  return (
    isRecord(part) &&
    ['incremental', 'completed', 'path'].some((key) => key in part)
  )
}

/**
 * The results in an event stream: a list, or the result itself when there is
 * only one. One result can take several events, if it uses @defer.
 */
export const mergeEvents = (events: string[]): unknown => {
  const groups: string[][] = []
  for (const event of events) {
    const group = groups.at(-1)
    if (group && isContinuation(event)) group.push(event)
    else groups.push([event])
  }
  const results = groups.map(mergeResponseParts)
  return results.length === 1 ? results[0] : results
}
