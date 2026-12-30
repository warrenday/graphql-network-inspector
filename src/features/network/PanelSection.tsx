import { PropsWithChildren } from "react"

export const Panels = (props: PropsWithChildren) => {
  const { children } = props

  return (
    <div className="h-full flex flex-col divide-y divide-solid divide-gray-200 dark:divide-gray-600">
      {children}
    </div>
  )
}

interface IPanelSectionProps {
  title?: string
  className?: string
}

export const PanelSection = (props: PropsWithChildren<IPanelSectionProps>) => {
  const { title, children, className } = props

  return (
    <div className={className}>
      {title && <div className="font-bold mb-4">{title}</div>}
      <div>{children}</div>
    </div>
  )
}
