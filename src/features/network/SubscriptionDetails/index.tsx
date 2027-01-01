import type { ISubscription } from '@/capture/types'
import { IconButton } from '@/components/IconButton'
import { Tabs } from '@/components/Tabs'
import { HeaderView } from '@/features/network/HeaderView'
import {
  useNetworkTabs,
  type NetworkTab,
} from '@/features/network/useNetworkTabs'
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

  return (
    <Tabs
      label="Subscription details"
      testId="websocket-network-tabs"
      activeTab={activeTab}
      defaultTab="messages"
      onTabChange={(id) => setActiveTab(id as NetworkTab)}
      leftContent={
        <IconButton
          icon="close"
          label="Close details (Esc)"
          onClick={onClose}
          testId="close-side-panel"
        />
      }
      tabs={[
        {
          id: 'headers',
          title: 'Headers',
          content: (
            <HeaderView
              requestHeaders={data.request.headers}
              responseHeaders={data.response.headers}
            />
          ),
        },
        {
          id: 'messages',
          title: 'Messages',
          content: (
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
