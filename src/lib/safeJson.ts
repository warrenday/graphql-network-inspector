export const stringify = (value: unknown, space?: number): string => {
  if (!value) return ''
  try {
    return JSON.stringify(value, null, space)
  } catch {
    return '{}'
  }
}

/** The parsed value, or null when the text is not JSON */
export const parse = <T>(text: string | undefined | null): T | null => {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
