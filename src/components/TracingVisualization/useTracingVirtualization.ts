import { useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import {
  IApolloServerTracing,
  IApolloServerTracingResolvers,
  Maybe,
} from '@/types'

const ROW_HEIGHT_PX = 20

const EMPTY_ARRAY: IApolloServerTracingResolvers[] = []

export const useTracingVirtualization = (
  tracing: Maybe<IApolloServerTracing>
) => {
  const ref = useRef<HTMLDivElement>(null)
  const resolvers = tracing?.execution.resolvers || EMPTY_ARRAY

  const virtualizer = useVirtualizer({
    count: resolvers.length,
    getScrollElement: () => ref.current,
    estimateSize: () => ROW_HEIGHT_PX,
    overscan: 5,
    paddingEnd: ROW_HEIGHT_PX,
  })

  return {
    ref,
    resolvers,
    totalSize: virtualizer.getTotalSize(),
    virtualItems: virtualizer.getVirtualItems(),
  }
}
