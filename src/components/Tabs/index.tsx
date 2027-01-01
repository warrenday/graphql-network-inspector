import { Tab, TabGroup, TabList, TabPanel, TabPanels } from '@headlessui/react'
import type { ReactNode } from 'react'
import { Bar } from '@/components/Bar'
import { cn } from '@/lib/cn'

export interface ITab {
  id: string
  title: string
  content: ReactNode
}

interface ITabsProps {
  /** What the tabs are about, for screen readers */
  label: string
  tabs: ITab[]
  activeTab: string
  /** Shown while there is no tab called activeTab */
  defaultTab?: string
  onTabChange: (id: string) => void
  leftContent?: ReactNode
  testId?: string
}

export const Tabs = (props: ITabsProps) => {
  const { label, tabs, activeTab, defaultTab, onTabChange } = props
  const { leftContent, testId } = props
  const ids = tabs.map(({ id }) => id)
  const active = [activeTab, defaultTab, ids[0]].find(
    (id) => id !== undefined && ids.includes(id)
  )

  return (
    <TabGroup
      selectedIndex={ids.indexOf(active!)}
      onChange={(index) => onTabChange(ids[index])}
      className="flex flex-col h-full"
      data-testid={testId}
    >
      <Bar className="gap-0 min-h-12 border-b">
        {leftContent}
        <TabList
          aria-label={label}
          className="flex self-stretch overflow-x-auto [scrollbar-width:none]"
        >
          {tabs.map(({ id, title }) => (
            <Tab
              key={id}
              className={cn(
                'shrink-0 px-4 font-bold whitespace-nowrap border-y-2 border-transparent text-fg-muted hover:text-fg hover:bg-control',
                id === active && 'border-b-accent-fg text-fg'
              )}
              data-testid={`tab-button-${id}`}
            >
              {title}
            </Tab>
          ))}
        </TabList>
      </Bar>
      <TabPanels className="flex-1 min-h-0">
        {tabs.map(({ id, content }) => (
          <TabPanel key={id} tabIndex={-1} className="h-full">
            {content}
          </TabPanel>
        ))}
      </TabPanels>
    </TabGroup>
  )
}
