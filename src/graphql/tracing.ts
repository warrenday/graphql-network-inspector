import { isRecord } from '@/lib/safeJson'
import { decodeFtv1 } from './ftv1'

export interface IApolloServerTracing {
  version: number
  startTime: string
  endTime: string
  duration: number
  execution: {
    resolvers: IApolloServerTracingResolvers[]
  }
}

export interface IApolloServerTracingResolvers {
  path: Array<string | number>
  parentType: string
  fieldName: string
  returnType: string
  startOffset: number
  duration: number
}

/** Other servers can put something else there, such as an ID */
const isTracing = (value: unknown): value is IApolloServerTracing =>
  isRecord(value) &&
  typeof value.duration === 'number' &&
  isRecord(value.execution) &&
  Array.isArray(value.execution.resolvers) &&
  value.execution.resolvers.every(
    (resolver) => isRecord(resolver) && Array.isArray(resolver.path)
  )

/** Apollo Server's timings, when a response has them */
export const getTracing = (data: unknown): IApolloServerTracing | undefined => {
  if (!isRecord(data) || !isRecord(data.extensions)) return undefined
  const { tracing, ftv1 } = data.extensions
  if (typeof ftv1 === 'string') return decodeFtv1(ftv1)
  return isTracing(tracing) ? tracing : undefined
}
