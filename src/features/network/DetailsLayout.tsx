import type { ReactNode } from 'react'
import { Bar } from '@/components/Bar'

interface IDetailsLayoutProps {
  toolbar?: ReactNode
  footer?: ReactNode
  children: ReactNode
}

/** One tab of the details: buttons at the top, and content that scrolls */
export const DetailsLayout = (props: IDetailsLayoutProps) => {
  const { toolbar, footer, children } = props

  return (
    <div className="h-full flex flex-col bg-surface">
      {toolbar && (
        <Bar className="flex-wrap py-1.5 bg-surface border-b">{toolbar}</Bar>
      )}
      {/* Can have focus, so the arrow keys scroll it */}
      <div tabIndex={0} className="flex-1 min-h-0 overflow-auto">
        {children}
      </div>
      {footer}
    </div>
  )
}
