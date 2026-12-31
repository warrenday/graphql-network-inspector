import { useMemo, useState } from 'react'
import type { INetworkRequest } from '@/capture/types'
import { IconButton } from '@/components/IconButton'
import { Tabs, type ITab } from '@/components/Tabs'
import { HeaderView } from '@/features/network/HeaderView'
import {
  useNetworkTabs,
  type NetworkTab,
} from '@/features/network/useNetworkTabs'
import { useShareMessage } from '@/features/share/useShareMessage'
import { getResponseData } from '@/graphql/getResponseData'
import { getTracing } from '@/graphql/tracing'
import type { IHeader } from '@/lib/headers'
import { RequestView } from './RequestView'
import { ResponseRawView } from './ResponseRawView'
import { ResponseView } from './ResponseView'
import { TracingView } from './TracingView'

interface INetworkDetailsProps {
  data: INetworkRequest
  onClose: () => void
}

const NO_HEADERS: IHeader[] = []

export const NetworkDetails = ({ data, onClose }: INetworkDetailsProps) => {
  const { activeTab, setActiveTab } = useNetworkTabs()
  const [autoFormat, setAutoFormat] = useState(true)
  const { shareNetworkRequest } = useShareMessage()

  const { request, response } = data
  const responseData = useMemo(
    () => (response ? getResponseData(response) : null),
    [response]
  )
  const tracing = getTracing(responseData)
  const isShareable = ['query', 'mutation'].includes(
    request.primaryOperation.operation
  )
  const handleShare = isShareable ? () => shareNetworkRequest(data) : undefined

  const tabs: (ITab & { id: NetworkTab })[] = [
    {
      id: 'headers',
      title: 'Headers',
      content: (
        <HeaderView
          requestHeaders={request.headers}
          responseHeaders={response?.headers ?? NO_HEADERS}
        />
      ),
    },
    {
      id: 'request',
      title: 'Request',
      content: (
        <RequestView
          onShare={handleShare}
          autoFormat={autoFormat}
          onAutoFormatChange={setAutoFormat}
          networkRequest={data}
        />
      ),
    },
    {
      id: 'response',
      title: 'Response',
      content: (
        <ResponseView
          onShare={handleShare}
          response={response}
          data={responseData}
          collapsed={request.body.length > 1 ? 3 : 2}
          onShowRaw={() => setActiveTab('response-raw')}
        />
      ),
    },
    {
      id: 'response-raw',
      title: 'Response (Raw)',
      content: (
        <ResponseRawView
          onShare={handleShare}
          response={response?.body}
          autoFormat={autoFormat}
          onAutoFormatChange={setAutoFormat}
        />
      ),
    },
  ]
  if (tracing) {
    tabs.push({
      id: 'tracing',
      title: 'Tracing',
      content: <TracingView tracing={tracing} />,
    })
  }

  return (
    <Tabs
      key={data.id}
      label="Request details"
      testId="network-tabs"
      activeTab={activeTab}
      defaultTab="request"
      onTabChange={(id) => setActiveTab(id as NetworkTab)}
      leftContent={
        <IconButton
          icon="close"
          label="Close details (Esc)"
          onClick={onClose}
          testId="close-side-panel"
        />
      }
      tabs={tabs}
    />
  )
}
