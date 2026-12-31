import type { ReactNode } from 'react'

interface IEmptyStateProps {
  message: string
  /** A button that helps to get out of here */
  action?: ReactNode
}

/** Says why there is nothing to see */
export const EmptyState = ({ message, action }: IEmptyStateProps) => (
  <div
    role="status"
    className="h-full flex flex-col items-center justify-center gap-4 p-6 text-center text-fg-muted wrap-anywhere"
  >
    {message}
    {action}
  </div>
)
