import { useEffect } from 'react'
import { CloseButton } from '@/components/CloseButton'
import { Tabs } from '@/components/Tabs'
import { NetworkTabs, useNetworkTabs } from '@/features/network/useNetworkTabs'
import type { ISubscription } from '@/capture/types'
import { HeaderView } from '@/features/network/HeaderView'
import { MessageView } from './MessageView'

interface ISubscriptionDetailsProps {
  data: ISubscription
  onClose: () => void
  showFullMessage: boolean
  newestFirst: boolean
}

export const SubscriptionDetails = (props: ISubscriptionDetailsProps) => {
  const { data, onClose, showFullMessage, newestFirst } = props
  const { activeTab, setActiveTab } = useNetworkTabs()
  const requestHeaders = data.request.headers
  const responseHeaders = data.response?.headers || []

  // Ensure we reset tab position if out of range for
  // websocket view.
  useEffect(() => {
    if (activeTab !== NetworkTabs.HEADER && activeTab !== NetworkTabs.REQUEST) {
      setActiveTab(NetworkTabs.REQUEST)
    }
  }, [activeTab, setActiveTab])

  return (
    <Tabs
      testId="websocket-network-tabs"
      activeTab={activeTab}
      onTabClick={setActiveTab}
      leftContent={
        <div className="flex mr-1 h-full">
          <CloseButton onClick={onClose} testId="close-side-panel" />
        </div>
      }
      tabs={[
        {
          id: 'headers',
          title: 'Headers',
          component: (
            <HeaderView
              requestHeaders={requestHeaders}
              responseHeaders={responseHeaders}
            />
          ),
        },
        {
          id: 'messages',
          title: 'Messages',
          component: (
            <MessageView
              showFullMessage={showFullMessage}
              newestFirst={newestFirst}
              messages={data.messages}
            />
          ),
        },
      ]}
    />
  )
}
