import { useMemo, useState } from 'react'
import type { INetworkResponse } from '@/capture/types'
import { Button } from '@/components/Button'
import { JsonView } from '@/components/CodeView'
import { CopyButton } from '@/components/CopyButton'
import { EmptyState } from '@/components/EmptyState'
import { DetailsLayout } from '@/features/network/DetailsLayout'
import * as safeJson from '@/lib/safeJson'
import { ShareButton } from './ShareButton'

interface IResponseViewProps {
  /** Undefined until it arrives */
  response?: INetworkResponse
  /** The response as one value, or null when it is not JSON */
  data: unknown
  /** How many levels of the tree to open */
  collapsed?: number
  onShare?: () => void
  onShowRaw: () => void
}

export const ResponseView = (props: IResponseViewProps) => {
  const { response, data, collapsed, onShare, onShowRaw } = props
  const [isTimeline, setIsTimeline] = useState(false)
  const parts = useMemo(
    () =>
      response?.stream?.parts.map(
        (part) => safeJson.parse<object>(part) ?? {}
      ) ?? [],
    [response]
  )

  const isEvents = response?.stream?.kind === 'events'
  const partName = isEvents ? 'Event' : 'Chunk'

  if (!response) return <EmptyState message="Waiting for the response" />
  if (!response.body) return <EmptyState message="The response is empty" />
  if (typeof data !== 'object' || data === null) {
    const isCutShort = /^\s*[{[]/.test(response.body)
    return (
      <EmptyState
        message={
          isCutShort
            ? 'The response is not valid JSON. The browser may have left out its end'
            : 'The response is not a JSON object'
        }
        action={<Button onClick={onShowRaw}>Show raw response</Button>}
      />
    )
  }

  return (
    <DetailsLayout
      toolbar={
        <>
          <div className="flex gap-2 mr-auto">
            {parts.length > 1 && (
              <>
                <Button
                  variant="ghost"
                  isPressed={!isTimeline}
                  onClick={() => setIsTimeline(false)}
                >
                  {isEvents ? 'All' : 'Merged'}
                </Button>
                <Button
                  variant="ghost"
                  isPressed={isTimeline}
                  onClick={() => setIsTimeline(true)}
                >
                  Timeline ({parts.length} {partName.toLowerCase()}s)
                </Button>
              </>
            )}
          </div>
          <CopyButton
            description="Copy response"
            textToCopy={() => safeJson.stringify(data, 2)}
          />
          <ShareButton onShare={onShare} />
        </>
      }
    >
      {isTimeline ? (
        <ol className="divide-y divide-line">
          {parts.map((part, index) => (
            <li key={index}>
              <div className="flex items-center justify-between pt-2 pl-4 pr-2 font-semibold text-fg-muted">
                {partName} {index + 1}
                <CopyButton
                  description={`Copy ${partName.toLowerCase()} ${index + 1}`}
                  textToCopy={() => safeJson.stringify(part, 2)}
                />
              </div>
              <JsonView src={part} collapsed={1} />
            </li>
          ))}
        </ol>
      ) : (
        <JsonView src={data} collapsed={collapsed} />
      )}
    </DetailsLayout>
  )
}
