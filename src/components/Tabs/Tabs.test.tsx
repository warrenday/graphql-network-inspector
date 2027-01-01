import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { Tabs, type ITab } from './index'

const tabs: ITab[] = [
  { id: 'one', title: 'Tab One', content: <div>I am tab one</div> },
  { id: 'two', title: 'Tab Two', content: <div>I am tab two</div> },
]

const ControlledTabs = ({ initialTab }: { initialTab: string }) => {
  const [activeTab, setActiveTab] = useState(initialTab)
  return (
    <Tabs
      label="Test"
      tabs={tabs}
      activeTab={activeTab}
      defaultTab="two"
      onTabChange={setActiveTab}
    />
  )
}

describe('Tabs', () => {
  it('shows only the active tab, and changes it with a click', () => {
    render(<ControlledTabs initialTab="one" />)
    expect(screen.getByText('I am tab one')).toBeInTheDocument()
    expect(screen.queryByText('I am tab two')).not.toBeInTheDocument()

    fireEvent.click(screen.getByText('Tab Two'))

    expect(screen.queryByText('I am tab one')).not.toBeInTheDocument()
    expect(screen.getByText('I am tab two')).toBeInTheDocument()
  })

  it('falls back to the default when the active tab is not there', () => {
    render(<ControlledTabs initialTab="tracing" />)

    expect(screen.getByText('I am tab two')).toBeInTheDocument()
    expect(screen.getByText('Tab Two')).toHaveAttribute('aria-selected', 'true')
  })
})
