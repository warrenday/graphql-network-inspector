import {
  parse as parseDocument,
  type DocumentNode,
  type FieldNode,
  type OperationDefinitionNode,
} from 'graphql'
import { decodeQueryParam } from '@/lib/decodeQueryParam'
import type { IHeader } from '@/lib/headers'
import { parse } from '@/lib/safeJson'
import { getMultipartBoundary, parseMultipartForm } from './multipart'

export type OperationType = 'query' | 'mutation' | 'subscription' | 'persisted'

/** One operation as it was sent */
export interface IGraphqlRequestBody {
  query?: string
  variables?: Record<string, unknown>
  operationName?: string
  extensions?: Record<string, unknown>
}

export interface IOperationDetails {
  operationName: string
  operation: OperationType
}

export interface IGraphqlRequest {
  /** The first operation, which the request is listed by */
  primaryOperation: IOperationDetails
  /** Every operation. More than one when the request is a batch */
  operations: IGraphqlRequestBody[]
}

interface IHttpRequest {
  method: string
  url: string
  headers: IHeader[]
  body?: string
}

/** An operation sent in the address, in the same form as one in a body */
const getBodyFromUrl = (url: string): string | undefined => {
  if (!URL.canParse(url)) return undefined
  const { searchParams } = new URL(url)
  const getParam = (name: string) => {
    const value = searchParams.get(name)
    return value ? decodeQueryParam(value) : undefined
  }

  const query = getParam('query')
  const extensions = parse<{ persistedQuery?: unknown }>(getParam('extensions'))
  if (!query && !extensions?.persistedQuery) return undefined

  return JSON.stringify({
    query: query ?? '',
    operationName: getParam('operationName'),
    variables: parse(getParam('variables')) ?? undefined,
    extensions: extensions ?? undefined,
  })
}

/**
 * The part of a request that could be GraphQL, as JSON. It can come from the
 * address, a form with file uploads, or the body.
 */
export const getOperationsText = ({
  method,
  url,
  headers,
  body,
}: IHttpRequest): string | undefined => {
  if (method === 'GET') return getBodyFromUrl(url)
  if (!body) return undefined

  const boundary = getMultipartBoundary(headers, 'multipart/form-data')
  if (boundary) return parseMultipartForm(body, boundary).operations
  return body
}

const tryParseDocument = (query: string): DocumentNode | undefined => {
  try {
    return parseDocument(query, { noLocation: true })
  } catch {
    return undefined
  }
}

export const isGraphqlQuery = (query: unknown): boolean =>
  typeof query === 'string' && Boolean(tryParseDocument(query))

const isGraphqlRequestBody = (value: unknown): value is IGraphqlRequestBody => {
  if (typeof value !== 'object' || value === null) return false
  const { query, variables, extensions } = value as IGraphqlRequestBody
  if (variables !== undefined && typeof variables !== 'object') return false
  return Boolean(extensions?.persistedQuery) || isGraphqlQuery(query)
}

const getFieldName = ({ selectionSet }: OperationDefinitionNode) =>
  selectionSet.selections.find(
    (selection): selection is FieldNode => selection.kind === 'Field'
  )?.name.value

const describeOperation = ({
  query,
  operationName,
}: IGraphqlRequestBody): IOperationDetails | undefined => {
  if (!query) {
    return {
      operationName: operationName || 'Persisted Query',
      operation: 'persisted',
    }
  }

  const operations =
    tryParseDocument(query)?.definitions.filter(
      (definition) => definition.kind === 'OperationDefinition'
    ) ?? []
  // With several in one document, operationName says which of them runs
  const operation =
    operations.find(({ name }) => name && name.value === operationName) ??
    operations[0]
  if (!operation) return undefined

  const name = operationName || operation.name?.value || getFieldName(operation)
  if (!name) return undefined
  return { operationName: name, operation: operation.operation }
}

/** The GraphQL operations in a request, or null for any other request */
export const parseGraphqlRequest = (text: string): IGraphqlRequest | null => {
  const payload = parse<unknown>(text)
  const operations = Array.isArray(payload) ? payload : [payload]
  if (!operations.every(isGraphqlRequestBody)) return null

  const [first] = operations
  const primaryOperation = first && describeOperation(first)
  return primaryOperation ? { primaryOperation, operations } : null
}
