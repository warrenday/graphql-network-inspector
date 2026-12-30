import { cn } from '@/helpers/cn'
import { ReactElement } from "react"

const baseStyle = `
  py-1.5 px-2.5 font-semibold rounded-md text-gray-600 dark:text-white z-10
`

const styles = {
  primary: `
    bg-gray-200 dark:bg-gray-700
    hover:bg-gray-300 dark:hover:bg-gray-600
  `,
  active: 'bg-blue-500 text-white',
  ghost: `hover:bg-gray-300 dark:hover:bg-gray-600 hover:text-gray-600 dark:hover:text-white z-10`,
}

interface IButtonProps {
  onClick?: () => void
  className?: string
  variant?: keyof typeof styles
  children?: React.ReactNode
  icon?: ReactElement
  testId?: string
}

export const Button = (props: IButtonProps) => {
  const {
    children,
    onClick,
    variant = "primary",
    className,
    icon,
    testId,
  } = props

  const computedClassName = cn(baseStyle, styles[variant], className)

  return (
    <button
      type="button"
      onClick={onClick}
      className={computedClassName}
      data-testid={testId}
    >
      <div className="flex items-center">
        {icon && <span className={children ? "pr-2" : ""}>{icon}</span>}
        {children}
      </div>
    </button>
  )
}
