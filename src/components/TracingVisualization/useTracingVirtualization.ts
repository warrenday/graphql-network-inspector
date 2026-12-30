import { useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import type { IApolloServerTracing } from '@/graphql/tracing'

const ROW_HEIGHT_PX = 20

export const useTracingVirtualization = (tracing: IApolloServerTracing) => {
  const ref = useRef<HTMLDivElement>(null)
  const resolvers = tracing.execution.resolvers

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
