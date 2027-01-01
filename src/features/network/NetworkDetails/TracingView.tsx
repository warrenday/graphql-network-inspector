import { TracingVisualization } from '@/components/TracingVisualization'
import { config } from '@/lib/config'
import { toMegabytes } from '@/lib/toMegabytes'
import type { IApolloServerTracing } from '@/graphql/tracing'

interface ITracingViewProps {
  tracing?: IApolloServerTracing
  responseLength: number
}

export const TracingView = ({ tracing, responseLength }: ITracingViewProps) => {
  if (toMegabytes(responseLength) > config.maxUsableResponseSizeMb) {
    return (
      <div className="p-4 dark:text-white">
        The output is too large to display.
      </div>
    )
  }

  return (
    <div className="relative h-full">
      {tracing ? (
        <TracingVisualization tracing={tracing} />
      ) : (
        <p>No tracing found.</p>
      )}
    </div>
  )
}
