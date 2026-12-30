import { cn } from '@/lib/cn'
import { PropsWithChildren, ReactNode } from 'react'

interface IHeaderProps {
  leftContent?: ReactNode
  rightContent?: ReactNode
  className?: string
}

export const Header = (props: PropsWithChildren<IHeaderProps>) => {
  const { rightContent, leftContent, children, className } = props

  return (
    <div
      className={cn(
        'flex dark:bg-gray-800 border-b border-gray-300 dark:border-gray-600',
        className
      )}
    >
      {leftContent && leftContent}
      {children}
      {rightContent && (
        <div className="ml-auto flex items-center">{rightContent}</div>
      )}
    </div>
  )
}
