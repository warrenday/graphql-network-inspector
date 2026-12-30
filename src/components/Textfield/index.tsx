import { cn } from '@/helpers/cn'
import React from "react"

type ITextfieldProps = React.DetailedHTMLProps<
  React.InputHTMLAttributes<HTMLInputElement>,
  HTMLInputElement
> & {
  testId?: string
}

const baseStyle =
  "dark:bg-gray-900 border border-gray-300 dark:border-gray-600 focus:border-blue-600 dark:focus:border-gray-600 px-3 py-1 leading-7 rounded-lg"

export const Textfield = React.forwardRef<HTMLInputElement, ITextfieldProps>(
  (props, ref) => {
    const { testId, className, ...rest } = props

    return (
      <input
        type="text"
        {...rest}
        ref={ref}
        className={cn(baseStyle, className)}
        data-testid={testId}
      />
    )
  }
)
