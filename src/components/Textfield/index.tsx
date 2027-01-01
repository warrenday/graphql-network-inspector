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
        'min-w-0 px-2.5 py-1 leading-8 text-body rounded-control bg-surface text-fg placeholder:text-fg-muted border-pending focus:border-accent focus:ring-accent',
        isInvalid &&
          'border-danger-fg focus:border-danger-fg focus:ring-danger-fg',
        className
      )}
      data-testid={testId}
    />
  )
}
