import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface IBadgeProps {
  title?: string
  className?: string
  children: ReactNode
}

export const Badge = ({ title, className, children }: IBadgeProps) => (
  <span
    title={title}
    className={cn(
      'inline-flex shrink-0 items-center justify-center size-[19px] rounded-control font-bold bg-surface dark:bg-control shadow-xs',
      className
    )}
  >
    {children}
  </span>
)
