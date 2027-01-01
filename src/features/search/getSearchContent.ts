import { stringify } from '@/lib/safeJson'
import type { INetworkRequest } from '@/capture/types'
import type { IHeader } from '@/lib/headers'

const stringifyHeaders = (headers: IHeader[] = []) => {
  return headers
    .map((header) => {
      return `${header.name}: ${header.value ?? ''}`
    })
    .join(', ')
}

export const getHeaderSearchContent = (
  networkRequest: INetworkRequest
): string => {
  const requestHeaderText = stringifyHeaders(networkRequest.request.headers)
  const responseHeaderText = stringifyHeaders(networkRequest.response?.headers)
  return [requestHeaderText, responseHeaderText].join(', ')
}

export const getRequestSearchContent = (
  networkRequest: INetworkRequest
): string => {
  return networkRequest.request.body
    .map(({ query, variables, operationName, documentId, extensions }) => {
      // A persisted query has no text, only what identifies it
      return [
        query,
        stringify(variables),
        operationName,
        documentId,
        stringify(extensions),
      ]
        .filter(Boolean)
        .join(' ')
    })
    .join(', ')
}

export const getResponseSearchContent = (
  networkRequest: INetworkRequest
): string => {
  return networkRequest.response?.body || ''
}
