import type { ComponentPropsWithRef } from 'react'
import { Button } from '@/components/Button'
import { useCopy } from '@/hooks/useCopy'
import { cn } from '@/lib/cn'

interface ICopyButtonProps extends Pick<
  ComponentPropsWithRef<typeof Button>,
  'variant' | 'className'
> {
  label?: string
  /** What is copied, when the label alone does not say */
  description?: string
  /** A function when the text takes work to prepare */
  textToCopy: string | (() => string)
}

export const CopyButton = (props: ICopyButtonProps) => {
  const { label = 'Copy', description, textToCopy, className, ...rest } = props
  const { isCopied, copy } = useCopy()

  const handleClick = () =>
    copy(typeof textToCopy === 'function' ? textToCopy() : textToCopy)

  return (
    <Button
      {...rest}
      testId="copy-button"
      title={description}
      aria-label={isCopied ? undefined : description}
      onClick={handleClick}
      className={cn('min-w-22', className)}
    >
      {/* On top of each other, so nothing moves when the text changes */}
      <span className="grid justify-items-center *:col-start-1 *:row-start-1">
        <span className={cn(isCopied && 'invisible')}>{label}</span>
        <span aria-live="polite">{isCopied && 'Copied!'}</span>
      </span>
    </Button>
  )
}
