import { Component, type ErrorInfo, type PropsWithChildren } from 'react'
import { Button, LinkButton } from '@/components/Button'
import { CopyButton } from '@/components/CopyButton'

/** GitHub refuses addresses that are much longer */
const MAX_STACK_LENGTH = 1500

const getIssueUrl = ({ message, stack = '' }: Error) => {
  const url = new URL(
    'https://github.com/warrenday/graphql-network-inspector/issues/new'
  )
  url.searchParams.set('title', `Bug report: ${message}`)
  url.searchParams.set(
    'body',
    [
      `I encountered an error: ${message}`,
      `Version: ${__APP_VERSION__}`,
      `\`\`\`\n${stack.slice(0, MAX_STACK_LENGTH)}\n\`\`\``,
    ].join('\n\n')
  )
  return url.href
}

interface IErrorScreenProps {
  error: Error
  onReload: () => void
}

const ErrorScreen = ({ error, onReload }: IErrorScreenProps) => {
  const details = error.stack || error.message

  return (
    <div role="alert" className="h-full overflow-auto p-6 space-y-6">
      <h2 className="font-bold">Something went wrong: {error.message}</h2>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onReload}>Try again</Button>
        <CopyButton label="Copy details" textToCopy={details} />
        <LinkButton href={getIssueUrl(error)}>Report on GitHub</LinkButton>
      </div>
      <pre className="overflow-x-auto p-4 rounded-panel bg-surface-raised text-danger-fg font-mono text-small">
        {details}
      </pre>
    </div>
  )
}

interface IErrorBoundaryProps {
  /** Try again when this changes, as other content may work */
  resetKey?: string
}

interface IErrorBoundaryState {
  error: Error | null
  resetKey?: string
}

/** Shows what went wrong in place of its children, and nothing else */
export class ErrorBoundary extends Component<
  PropsWithChildren<IErrorBoundaryProps>,
  IErrorBoundaryState
> {
  state: IErrorBoundaryState = { error: null, resetKey: this.props.resetKey }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  static getDerivedStateFromProps(
    { resetKey }: IErrorBoundaryProps,
    state: IErrorBoundaryState
  ) {
    return resetKey === state.resetKey ? null : { error: null, resetKey }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Error caught by ErrorBoundary:', error)
    console.error('Error details:', errorInfo)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <ErrorScreen
        error={error}
        onReload={() => this.setState({ error: null })}
      />
    )
  }
}
