import { Button } from '@/components/Button'
import { CodeView } from '@/components/CodeView'
import { CopyButton } from '@/components/CopyButton'
import type { INetworkRequest } from '@/capture/types'
import { DetailsLayout } from '@/features/network/DetailsLayout'
import { DetailsSection } from '@/features/network/DetailsSection'
import type { IGraphqlRequestBody } from '@/graphql/parseRequest'
import { toCurl } from '@/lib/curl'
import * as safeJson from '@/lib/safeJson'
import { ShareButton } from './ShareButton'

const isVariablesPopulated = (variables: Record<string, unknown> | null) => {
  return Object.keys(variables || {}).length > 0
}

const isExtensionsPopulated = (request: IGraphqlRequestBody) => {
  return Object.keys(request.extensions || {}).length > 0
}

const getVariables = ({ variables, extensions }: IGraphqlRequestBody) => {
  if (variables && isVariablesPopulated(variables)) {
    return variables
  }

  if (
    extensions &&
    'variables' in extensions &&
    typeof extensions.variables == 'string'
  ) {
    try {
      return JSON.parse(atob(extensions.variables))
    } catch (e) {
      return null
    }
  }

  return null
}

interface IRequestViewProps {
  autoFormat: boolean
  onAutoFormatChange: (autoFormat: boolean) => void
  onShare?: () => void
  networkRequest: INetworkRequest
  /** Show only this operation of a batch */
  operationIndex?: number
}

export const RequestView = (props: IRequestViewProps) => {
  const { autoFormat, onAutoFormatChange, networkRequest, onShare } = props
  const { operationIndex } = props
  const { body } = networkRequest.request
  const operations =
    operationIndex === undefined ? body : [body[operationIndex]]

  return (
    <DetailsLayout
      toolbar={
        <>
          <Button
            variant="ghost"
            icon="code"
            isPressed={autoFormat}
            className="mr-auto"
            onClick={() => onAutoFormatChange(!autoFormat)}
            testId="auto-format-toggle-button"
          >
            Auto Format
          </Button>
          <CopyButton
            label="Copy as cURL"
            textToCopy={() => toCurl(networkRequest)}
          />
          <ShareButton onShare={onShare} isPending={!networkRequest.response} />
        </>
      }
    >
      {operations.length === 1 ? (
        <Operation
          operation={operations[0]}
          autoFormat={autoFormat}
          idSuffix="0"
        />
      ) : (
        <div className="divide-y divide-line">
          {operations.map((operation, index) => (
            <DetailsSection
              key={index}
              id={`request-${index + 1}`}
              title={`Request (${index + 1}/${operations.length})`}
            >
              <div className="pl-4">
                <Operation
                  operation={operation}
                  autoFormat={autoFormat}
                  idSuffix={`${index + 1}`}
                />
              </div>
            </DetailsSection>
          ))}
        </div>
      )}
    </DetailsLayout>
  )
}

interface IOperationProps {
  operation: IGraphqlRequestBody
  autoFormat: boolean
  idSuffix: string
}

const Operation = ({ operation, autoFormat, idSuffix }: IOperationProps) => {
  const { query, extensions } = operation
  const variables = getVariables(operation)
  const sections = [
    query && { title: 'Query', text: query, language: 'graphql' as const },
    isVariablesPopulated(variables) && {
      title: 'Variables',
      text: safeJson.stringify(variables, 2),
      language: 'json' as const,
    },
    isExtensionsPopulated(operation) && {
      title: 'Extensions',
      text: safeJson.stringify(extensions, 2),
      language: 'json' as const,
    },
  ].filter((section) => !!section)

  return (
    <>
      {sections.map(({ title, text, language }) => (
        <DetailsSection
          key={title}
          id={`${title}-${idSuffix}`}
          title={title}
          actions={
            <CopyButton
              description={`Copy ${title.toLowerCase()}`}
              textToCopy={text}
            />
          }
        >
          <CodeView
            text={text}
            language={language}
            autoFormat={autoFormat}
            className="px-8 pb-3"
          />
        </DetailsSection>
      ))}
    </>
  )
}
