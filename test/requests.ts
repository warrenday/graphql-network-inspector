import type { INetworkRequest } from '@/capture/types'

interface IOverrides extends Partial<
  Omit<INetworkRequest, 'request' | 'response'>
> {
  request?: Partial<INetworkRequest['request']>
  /** null for a request still waiting for its response */
  response?: Partial<NonNullable<INetworkRequest['response']>> | null
}

let count = 0

/** A finished request as components receive it. Pass only what the test needs */
export const aCompleteRequest = ({
  request,
  response,
  ...rest
}: IOverrides = {}): INetworkRequest => ({
  id: `request-${++count}`,
  url: 'https://api.example.com/graphql',
  method: 'POST',
  startedAt: 0,
  status: response === null ? -1 : 200,
  time: 100,
  ...rest,
  request: {
    primaryOperation: { operationName: 'GetUser', operation: 'query' },
    headers: [],
    headersSize: 0,
    operations: [
      request?.primaryOperation ?? {
        operationName: 'GetUser',
        operation: 'query',
      },
    ],
    body: [{ query: 'query GetUser { user { id } }' }],
    bodySize: 0,
    ...request,
  },
  response:
    response === null
      ? undefined
      : {
          headers: [],
          headersSize: 0,
          body: '{}',
          bodySize: 2,
          errors: [],
          ...response,
        },
})
