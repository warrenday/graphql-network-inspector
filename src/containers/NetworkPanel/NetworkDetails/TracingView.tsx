import { TracingVisualization } from '@/components/TracingVisualization'
import { config } from '@/config'
import { byteSize } from '@/helpers/byteSize'
import type { IApolloServerTracing } from '@/types'

interface ITracingViewProps {
  tracing?: IApolloServerTracing
  responseLength: number
}

export const TracingView = ({ tracing, responseLength }: ITracingViewProps) => {
  if (byteSize(responseLength) > config.maxUsableResponseSizeMb) {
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
