import { cn } from '@/lib/cn'
import { PropsWithChildren } from "react"
import { Button } from '@/components/Button'
import { CloseIcon } from '@/components/Icons/CloseIcon'

interface ICloseButtonProps {
  onClick: () => void
  testId?: string
  className?: string
}

export const CloseButton = (props: PropsWithChildren<ICloseButtonProps>) => {
  const { children, onClick, className, testId } = props
  return (
    <Button
      icon={<CloseIcon />}
      onClick={onClick}
      className={cn('w-10 dark:text-gray-400 dark:hover:text-white', className)}
      testId={testId}
      variant="ghost"
    >
      {children}
    </Button>
  )
}
