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
      'shrink-0 px-2 py-0.5 rounded-control font-bold bg-surface dark:bg-control shadow-xs',
      className
    )}
  >
    {children}
  </span>
)
