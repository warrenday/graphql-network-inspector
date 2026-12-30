import { isRecord, parse } from '@/lib/safeJson'

type Path = (string | number)[]

/** A later part of a response, which adds to what is at its path */
export interface IIncrementalChunk {
  data?: unknown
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
  { data, path, errors, extensions }: IIncrementalChunk
): Record<string, unknown> => {
  const result = isRecord(response) ? { ...response } : {}
  if (path && data !== undefined) {
    result.data = mergeAtPath(result.data, path, data)
  }
  if (errors) result.errors = deepMerge(result.errors, errors)
  if (extensions) {
    result.extensions = { ...(result.extensions as object), ...extensions }
  }
  return result
}

const mergePart = (response: unknown, part: unknown): unknown => {
  if (!isRecord(part)) return response
  // Servers send either a list of chunks, or one chunk by itself
  if (Array.isArray(part.incremental)) {
    return part.incremental.reduce(mergeIncrementalChunk, response)
  }
  if ('path' in part) return mergeIncrementalChunk(response, part)
  return deepMerge(response, part)
}

/** The complete response, from the parts it was sent in */
export const mergeResponseParts = (parts: string[]): unknown => {
  const [first, ...rest] = parts.map((part) => parse<unknown>(part))
  return rest.reduce(mergePart, first ?? {})
}
