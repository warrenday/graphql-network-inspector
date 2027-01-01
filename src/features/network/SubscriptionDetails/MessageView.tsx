import { memo } from 'react'
import type { ISubscriptionMessage } from '@/capture/types'
import { CodeView } from '@/components/CodeView'
import { CopyButton } from '@/components/CopyButton'
import { EmptyState } from '@/components/EmptyState'
import { DetailsLayout } from '@/features/network/DetailsLayout'

interface IMessageViewProps {
  messages: ISubscriptionMessage[]
  showFullMessage: boolean
  newestFirst: boolean
}

const DIRECTIONS = {
  send: { arrow: '↑', name: 'Sent' },
  receive: { arrow: '↓', name: 'Received' },
}

/** To the millisecond, as messages often arrive within the same second */
const formatTime = (time: number) =>
  new Date(time).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
  })

export const MessageView = memo((props: IMessageViewProps) => {
  const { messages, showFullMessage, newestFirst } = props
  const orderedMessages = messages.map((message, index) => ({
    ...message,
    index,
  }))
  if (newestFirst) orderedMessages.reverse()

  if (messages.length === 0) {
    return <EmptyState message="Waiting for the first message" />
  }

  return (
    <DetailsLayout>
      <ol className="divide-y divide-line">
        {orderedMessages.map(({ index, type, time, message, payload }) => {
          const { arrow, name } = DIRECTIONS[type]
          const text = JSON.stringify(
            showFullMessage ? message : payload,
            null,
            2
          )

          return (
            <li key={index} className="pb-3">
              <div className="flex items-center gap-2 pt-2 pl-4 pr-2 text-fg-muted">
                <span aria-hidden>{arrow}</span>
                <span className="font-semibold">{name}</span>
                <time>{formatTime(time)}</time>
                <CopyButton
                  description="Copy message"
                  textToCopy={text}
                  className="ml-auto"
                />
              </div>
              <CodeView text={text} language="json" className="px-8" />
            </li>
          )
        })}
      </ol>
    </DetailsLayout>
  )
})
