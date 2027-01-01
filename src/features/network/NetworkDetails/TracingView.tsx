import { useVirtualizer } from '@tanstack/react-virtual'
import { useMemo, useRef } from 'react'
import type { IApolloServerTracing } from '@/graphql/tracing'
import { cn } from '@/lib/cn'
import { nsToMs } from '@/lib/nsToMs'

/** In pixels */
const ROW_HEIGHT = 22

interface ITracingViewProps {
  tracing: IApolloServerTracing
}

interface ITracingRow {
  name: string
  /** Both in nanoseconds */
  startOffset: number
  duration: number
  color: string
}

const ROOT_TYPES = ['Query', 'Mutation', 'Subscription']

const getRows = ({ duration, execution }: IApolloServerTracing) => [
  { name: 'Total', startOffset: 0, duration, color: 'bg-ok' },
  ...execution.resolvers.map(
    ({ path, parentType, startOffset, duration }): ITracingRow => ({
      name: path.join('.'),
      startOffset,
      duration,
      color: ROOT_TYPES.includes(parentType) ? 'bg-op-mutation' : 'bg-accent',
    })
  ),
]

/** How long each resolver took, and when it ran */
export const TracingView = ({ tracing }: ITracingViewProps) => {
  const scrollRef = useRef<HTMLDivElement>(null)
  const rows = useMemo(() => getRows(tracing), [tracing])
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
  })
  const toPercent = (time: number) => (time / (tracing.duration || 1)) * 100

  return (
    <div
      ref={scrollRef}
      tabIndex={0}
      className="h-full overflow-y-auto py-2 bg-surface"
    >
      <ul className="relative" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(({ index, start, size }) => {
          const { name, startOffset, duration, color } = rows[index]

          return (
            <li
              key={index}
              title={`${name}: ${nsToMs(duration)} ms`}
              className="absolute inset-x-0 flex items-center gap-4 px-2 hover:bg-surface-hover"
              style={{ height: size, top: start }}
            >
              <span className="w-2/5 max-w-160 truncate">{name}</span>
              <span className="w-28 shrink-0 text-right tabular-nums">
                {nsToMs(duration)} ms
              </span>
              <div className="flex-1 relative h-2/3">
                <div
                  className={cn('absolute h-full min-w-0.5', color)}
                  style={{
                    left: `${Math.min(toPercent(startOffset), 99)}%`,
                    width: `${toPercent(duration)}%`,
                  }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
