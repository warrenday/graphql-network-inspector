import type { ComponentProps } from 'react'
import { CollapsibleSection } from '@/components/CollapsibleSection'
import { useRequestViewSections } from './useRequestViewSections'

interface IDetailsSectionProps extends Omit<
  ComponentProps<typeof CollapsibleSection>,
  'isCollapsed' | 'onToggle'
> {
  /** Sections with the same id open and close together in every request */
  id: string
}

export const DetailsSection = ({ id, ...rest }: IDetailsSectionProps) => {
  const { collapsedSections, setIsSectionCollapsed } = useRequestViewSections()
  const isCollapsed = Boolean(collapsedSections[id])

  return (
    <CollapsibleSection
      {...rest}
      isCollapsed={isCollapsed}
      onToggle={() => setIsSectionCollapsed(id, !isCollapsed)}
    />
  )
}
