import { parseEventStream } from '@/graphql/sse'
import { binaryStringToBytes } from '@/lib/decode'

export interface IStreamReader {
  /** Add what arrived, in base64 */
  add(data: string | undefined): void
}

/** A blank line ends an event */
const END_OF_EVENT = /\r\n\r\n|\n\n|\r\r/g

/** Reads an event stream piece by piece. Pieces can end anywhere */
export const createStreamReader = (
  onEvent: (data: string) => void
): IStreamReader => {
  const decoder = new TextDecoder()
  let unread = ''

  return {
    add: (data) => {
      if (!data) return
      unread += decoder.decode(binaryStringToBytes(atob(data)), {
        stream: true,
      })
      const lastEnd = [...unread.matchAll(END_OF_EVENT)].at(-1)
      if (!lastEnd) return
      const end = lastEnd.index + lastEnd[0].length
      const complete = unread.slice(0, end)
      unread = unread.slice(end)
      parseEventStream(complete).forEach(onEvent)
    },
  }
}
