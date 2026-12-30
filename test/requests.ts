import type { ICompleteNetworkRequest } from '@/helpers/networkHelpers'

interface IOverrides extends Partial<
  Omit<ICompleteNetworkRequest, 'request' | 'response'>
> {
  request?: Partial<ICompleteNetworkRequest['request']>
  /** null for a request still waiting for its response */
  response?: Partial<NonNullable<ICompleteNetworkRequest['response']>> | null
}

let count = 0

/** A finished request as components receive it. Pass only what the test needs */
export const aCompleteRequest = ({
  request,
  response,
  ...rest
}: IOverrides = {}): ICompleteNetworkRequest => ({
  id: `request-${++count}`,
  url: 'https://api.example.com/graphql',
  method: 'POST',
  status: response === null ? -1 : 200,
  time: 100,
  native: {},
  ...rest,
  request: {
    primaryOperation: { operationName: 'GetUser', operation: 'query' },
    headers: [],
    headersSize: 0,
    body: [{ query: 'query GetUser { user { id } }' }],
    bodySize: 0,
    ...request,
  },
  response:
    response === null
      ? undefined
      : { headers: [], headersSize: 0, body: '{}', bodySize: 2, ...response },
})
