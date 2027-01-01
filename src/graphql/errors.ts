import type { GraphQLError } from 'graphql'
import { parse } from '@/lib/safeJson'

/** The error messages in a GraphQL response, or in each one of a batch */
export const getErrorMessages = (body: string): string[] =>
  [parse<unknown>(body)].flat().flatMap((result) => {
    const errors = (result as { errors?: unknown } | null)?.errors
    if (!Array.isArray(errors)) return []
    return errors.map((error: GraphQLError | null) => error?.message || '')
  })
