import type { ComponentPropsWithRef } from 'react'
import { cn } from '@/lib/cn'

interface ITextfieldProps extends ComponentPropsWithRef<'input'> {
  /** Read out by screen readers, as a placeholder goes away */
  label: string
  isInvalid?: boolean
  testId?: string
}

export const Textfield = (props: ITextfieldProps) => {
  const { label, isInvalid, testId, className, ...rest } = props

  return (
    <input
      type="text"
      {...rest}
      aria-label={label}
      aria-invalid={isInvalid}
      className={cn(
        'min-w-0 h-10 px-2.5 py-0 text-body rounded-control bg-surface text-fg placeholder:text-fg-muted border-line focus:border-accent-fg focus:ring-0 [&::-webkit-search-cancel-button]:hidden',
        isInvalid && 'border-danger-fg focus:border-danger-fg',
        className
      )}
      data-testid={testId}
    />
  )
}
