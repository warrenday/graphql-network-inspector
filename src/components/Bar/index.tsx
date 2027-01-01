import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface IBarProps {
  children: ReactNode
  className?: string
  testId?: string
}

/** A row of controls. Add a border on the side that touches other content */
export const Bar = ({ children, className, testId }: IBarProps) => (
  <div
    className={cn(
      'flex shrink-0 items-center gap-2 min-h-[36px] px-2 bg-surface-raised border-line',
      className
    )}
    data-testid={testId}
  >
    {children}
  </div>
)
