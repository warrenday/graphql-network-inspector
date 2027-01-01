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

/** Apollo Server's timings, when a response has them */
export const getTracing = (data: unknown): IApolloServerTracing | undefined => {
  if (!isRecord(data) || !isRecord(data.extensions)) return undefined
  const { tracing, ftv1 } = data.extensions
  if (typeof ftv1 === 'string') return decodeFtv1(ftv1)
  return tracing as IApolloServerTracing | undefined
}
