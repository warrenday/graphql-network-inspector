import { cn } from '@/lib/cn'

interface IStatusDotProps {
  /** Sets the colour, such as bg-ok */
  className: string
}

/** Decoration only. Say the same in text next to it */
export const StatusDot = ({ className }: IStatusDotProps) => (
  <span
    aria-hidden
    className={cn('inline-block size-3 shrink-0 rounded-full', className)}
  />
)
