import { cn } from '@/helpers/cn'
import { useMemo, useState } from "react"
import * as safeJson from "@/lib/safeJson"
import { JsonView } from "@/components/CodeView"
import { CopyButton } from "../../../components/CopyButton"
import { ShareButton } from "../../../components/ShareButton"
import type { IResponseStream } from '@/capture/types'

interface IResponseViewProps {
  /** The response as one value, or null when it is not JSON */
  data: unknown
  collapsed?: number
  onShare?: () => void
  stream?: IResponseStream
}

const getToggleStyle = (isActive: boolean) =>
  cn(
    'py-1.5 px-2.5 font-semibold rounded-md',
    isActive
      ? 'bg-blue-500 text-white'
      : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-white'
  )

export const ResponseView = (props: IResponseViewProps) => {
  const { data, collapsed, onShare, stream } = props
  const [viewMode, setViewMode] = useState<'merged' | 'timeline'>('merged')

  const parsedResponse = data || {}
  const formattedJson = useMemo(() => safeJson.stringify(data || {}, 2), [data])
  const timeline = useMemo(
    () => stream?.parts.map((part) => safeJson.parse<object>(part) ?? {}) ?? [],
    [stream]
  )

  return (
    <div className="relative p-4">
      <div className="absolute right-3 top-3 z-10 flex gap-2">
        {timeline.length > 1 && (
          <>
            <button
              onClick={() => setViewMode('merged')}
              className={getToggleStyle(viewMode === 'merged')}
            >
              Merged
            </button>
            <button
              onClick={() => setViewMode('timeline')}
              className={getToggleStyle(viewMode === 'timeline')}
            >
              Timeline ({timeline.length} chunks)
            </button>
          </>
        )}
        {onShare && <ShareButton onClick={onShare} />}
        <CopyButton textToCopy={formattedJson} />
      </div>

      {stream && (
        <div className="mb-3 px-2 py-1 bg-blue-50 dark:bg-blue-900 border border-blue-200 dark:border-blue-700 rounded-sm text-xs text-blue-800 dark:text-blue-200 w-fit z-10 relative">
          Incremental Response (@defer/@stream) - {timeline.length} chunk(s)
        </div>
      )}

      {viewMode === 'merged' ? (
        <JsonView src={parsedResponse} collapsed={collapsed} />
      ) : (
        <div className="space-y-4">
          {timeline.map((item, index) => (
            <div key={index} className="border border-gray-200 dark:border-gray-700 rounded-sm p-3">
              <div className="flex justify-between items-center mb-2 text-xs text-gray-600 dark:text-gray-400">
                <span className="font-semibold">
                  Chunk {index + 1}
                  {index > 0 && (
                    <span className="ml-2 px-2 py-0.5 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded-sm">
                      Incremental
                    </span>
                  )}
                </span>
                <CopyButton
                  textToCopy={safeJson.stringify(item, 2)}
                  label="Copy"
                  className="shrink-0"
                />
              </div>
              <JsonView src={item} collapsed={1} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
