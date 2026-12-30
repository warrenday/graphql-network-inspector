import React from "react"
import { CodeView } from "../../../components/CodeView"
import { CopyButton } from "../../../components/CopyButton"
import type { ISubscriptionMessage } from '@/capture/types'
import { PanelSection, Panels } from "../PanelSection"

interface IMessageViewProps {
  messages: ISubscriptionMessage[]
  showFullMessage: boolean
  newestFirst: boolean
}

/**
 * Returns the time the message was sent in a human readable format
 *
 * @param time time in milliseconds
 * @returns
 */
const getReadableTime = (time: number): string => {
  const date = new Date(time * 1000)
  return date.toLocaleTimeString()
}

const MessageView = React.memo((props: IMessageViewProps) => {
  const { messages, showFullMessage, newestFirst } = props
  const orderedMessages = newestFirst ? [...messages].reverse() : messages

  return (
    <Panels>
      {orderedMessages.map((message, i) => {
        const text = JSON.stringify(
          showFullMessage ? message.message : message.payload,
          null,
          2
        )

        return (
          <PanelSection key={i} className="relative p-4">
            <CopyButton
              textToCopy={text}
              className="absolute right-3 top-3 z-10"
            />
            <div className="text-gray-500 dark:text-gray-400">
              {getReadableTime(message.time)} | {message.type}
            </div>

            <CodeView text={text} language="json" className="p-4" />
          </PanelSection>
        )
      })}
    </Panels>
  )
})

export default MessageView
