import { useId, type ReactNode } from 'react'
import { Icon } from '@/components/Icon'
import { cn } from '@/lib/cn'

interface ICollapsibleSectionProps {
  title: string
  isCollapsed: boolean
  onToggle: () => void
  /** Buttons at the end of the title row */
  actions?: ReactNode
  children: ReactNode
  className?: string
}

export const CollapsibleSection = (props: ICollapsibleSectionProps) => {
  const { title, isCollapsed, onToggle, actions, children, className } = props
  const contentId = useId()

  return (
    <section className={className}>
      <div className="flex items-center gap-2 pr-2">
        <h3 className="flex-1 min-w-0">
          <button
            type="button"
            aria-expanded={!isCollapsed}
            aria-controls={contentId}
            onClick={onToggle}
            className="flex w-full items-center gap-1 px-2 py-2.5 font-semibold text-fg-muted hover:text-fg select-none"
          >
            <Icon
              name="collapsed"
              className={cn('size-5', !isCollapsed && 'rotate-90')}
            />
            {title}
          </button>
        </h3>
        {!isCollapsed && actions}
      </div>
      <div id={contentId}>{!isCollapsed && children}</div>
    </section>
  )
}
