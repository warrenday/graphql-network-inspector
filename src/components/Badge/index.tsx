import { PropsWithChildren } from 'react'

export const Badge = (props: PropsWithChildren) => {
  const { children } = props

  return (
    <span className="px-2 py-0.5 bg-white dark:bg-gray-700 rounded-md font-bold shadow-xs">
      {children}
    </span>
  )
}
