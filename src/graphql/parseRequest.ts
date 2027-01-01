import {
  parse as parseDocument,
  type DocumentNode,
  type OperationDefinitionNode,
} from 'graphql'
import { decodeQueryParam } from '@/lib/decodeQueryParam'
import { getHeader, type IHeader } from '@/lib/headers'
import { isRecord, parse } from '@/lib/safeJson'
import { getMultipartBoundary, parseMultipartForm } from './multipart'

export type OperationType = 'query' | 'mutation' | 'subscription' | 'persisted'

/** One operation as it was sent */
export interface IGraphqlRequestBody {
  query?: string
  variables?: Record<string, unknown>
  operationName?: string
  extensions?: Record<string, unknown>
  /** Names an operation the server already has */
  documentId?: string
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
  /** The name and type of each one */
  details: IOperationDetails[]
}

interface IHttpRequest {
  method: string
  url: string
  headers: IHeader[]
  body?: string
}

const HASH = /^(sha256:)?[\da-f]{8,}$/i
const NAME = /^[_a-z]\w*$/i

const acceptsGraphql = (headers: IHeader[]) =>
  Boolean(getHeader(headers, 'accept')?.includes('graphql-response+json'))

/**
 * An operation the server already has, named by the end of the address:
 * `/graphql/<hash>/<operationName>`. Other addresses can look like that too, so
 * something else about the request has to say it is GraphQL.
 */
const getOperationFromPath = (
  { pathname, searchParams }: URL,
  headers: IHeader[]
) => {
  const [operationName, hash = '', parent = ''] = pathname.split('/').reverse()
  if (!HASH.test(hash) || !NAME.test(operationName)) return undefined
  const isGraphql =
    acceptsGraphql(headers) ||
    (/graphql/i.test(parent) && searchParams.has('variables'))
  return isGraphql ? { documentId: hash, operationName } : undefined
}

/** An operation sent in the address, in the same form as one in a body */
const getBodyFromUrl = (
  address: string,
  headers: IHeader[]
): string | undefined => {
  if (!URL.canParse(address)) return undefined
  const url = new URL(address)
  const { searchParams } = url
  const getParam = (name: string) => {
    const value = searchParams.get(name)
    return value ? decodeQueryParam(value) : undefined
  }

  const query = getParam('query')
  const extensions = parse<{ persistedQuery?: unknown }>(getParam('extensions'))
  const fromPath = getOperationFromPath(url, headers)
  const documentId = getParam('documentId') ?? fromPath?.documentId
  if (!query && !extensions?.persistedQuery && !documentId) return undefined

  return JSON.stringify({
    query,
    documentId,
    operationName: getParam('operationName') ?? fromPath?.operationName,
    variables: parse(getParam('variables')) ?? undefined,
    extensions: extensions ?? undefined,
  })
}

/** Add what the address says to a body that only has the variables */
const addOperationFromPath = (
  body: string,
  address: string,
  headers: IHeader[]
) => {
  const operation =
    URL.canParse(address) && getOperationFromPath(new URL(address), headers)
  const payload = operation && parse<IGraphqlRequestBody>(body)
  if (!isRecord(payload) || payload.query || payload.documentId) return body
  return JSON.stringify({ ...operation, ...payload })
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
  if (method === 'GET') return getBodyFromUrl(url, headers)
  if (!body) return undefined

  const boundary = getMultipartBoundary(headers, 'multipart/form-data')
  if (boundary) return parseMultipartForm(body, boundary).operations
  return addOperationFromPath(body, url, headers)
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
  const { query, variables, extensions, documentId, operationName } =
    value as IGraphqlRequestBody
  if (variables !== undefined && typeof variables !== 'object') return false
  if (extensions?.persistedQuery || isGraphqlQuery(query)) return true
  // An id alone could be anything
  return Boolean(
    documentId && typeof documentId === 'string' && (variables || operationName)
  )
}

/** What an operation without a name is listed as */
const getFallbackName = ({
  operation,
  selectionSet,
}: OperationDefinitionNode) => {
  const { selections } = selectionSet
  const named =
    selections.find(({ kind }) => kind === 'Field') ??
    selections.find(({ kind }) => kind === 'FragmentSpread')
  return named && 'name' in named ? named.name.value : `Unnamed ${operation}`
}

export const describeOperation = ({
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

  return {
    operationName:
      operationName || operation.name?.value || getFallbackName(operation),
    operation: operation.operation,
  }
}

/** For a document with nothing to run, sent along in a batch */
const UNKNOWN_OPERATION: IOperationDetails = {
  operationName: 'Unnamed query',
  operation: 'query',
}

/** The GraphQL operations in a request, or null for any other request */
export const parseGraphqlRequest = (text: string): IGraphqlRequest | null => {
  const payload = parse<unknown>(text)
  const operations = Array.isArray(payload) ? payload : [payload]
  if (!operations.every(isGraphqlRequestBody)) return null

  const details = operations.map(describeOperation)
  const [primaryOperation] = details
  if (!primaryOperation) return null
  return {
    primaryOperation,
    operations,
    details: details.map((detail) => detail ?? UNKNOWN_OPERATION),
  }
}
