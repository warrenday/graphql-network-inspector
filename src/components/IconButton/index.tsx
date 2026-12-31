import type { ComponentPropsWithRef } from 'react'
import { Button } from '@/components/Button'
import type { IconName } from '@/components/Icon'
import { cn } from '@/lib/cn'

interface IIconButtonProps extends Omit<
  ComponentPropsWithRef<typeof Button>,
  'children' | 'aria-label' | 'title'
> {
  icon: IconName
  /** What it does. Shown as a tooltip, and read out by screen readers */
  label: string
}

export const IconButton = (props: IIconButtonProps) => {
  const { label, variant = 'ghost', className, ...rest } = props

  return (
    <Button
      {...rest}
      variant={variant}
      aria-label={label}
      title={label}
      className={cn('px-1.5', className)}
    />
  )
}
