import { getHeader, type IHeader } from '@/lib/headers'

export const isEventStream = (headers: IHeader[]): boolean =>
  Boolean(getHeader(headers, 'content-type')?.includes('text/event-stream'))

/**
 * The data of each event in a finished text/event-stream response. Follows
 * https://github.com/enisdenjo/graphql-sse/blob/master/PROTOCOL.md, where
 * `complete` only marks the end. Events without a name are kept too.
 *
 * ```text
 * event: next
 * data: {"data":{"user":{"id":"1"}}}
 *
 * event: complete
 * data:
 * ```
 */
export const parseEventStream = (body: string): string[] =>
  body
    .replace(/\r\n?/g, '\n')
    .split(/\n\n+/)
    .flatMap((block) => {
      const lines = block.split('\n').map((line) => line.trimStart())
      const getValues = (field: string) =>
        lines
          .filter((line) => line.startsWith(field))
          .map((line) => line.slice(field.length).trimStart())

      const name = getValues('event:').at(-1)?.trim()
      const data = getValues('data:').join('\n')
      return name === 'complete' || !data ? [] : data
    })
