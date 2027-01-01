import { cn } from '@/helpers/cn'
import { PropsWithChildren } from "react"
import { Button } from "../Button"
import { CloseIcon } from "../Icons/CloseIcon"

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
