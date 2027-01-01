import {
  createContext,
  useContext,
  useState,
  type PropsWithChildren,
} from 'react'

/** Requests and subscriptions share these. Not every one has every tab */
export type NetworkTab =
  'headers' | 'request' | 'response' | 'response-raw' | 'tracing' | 'messages'

interface INetworkTabsContext {
  activeTab: NetworkTab
  setActiveTab: (tab: NetworkTab) => void
}

const NetworkTabsContext = createContext<INetworkTabsContext>({
  activeTab: 'request',
  setActiveTab: () => {},
})

export const NetworkTabsProvider = ({ children }: PropsWithChildren) => {
  const [activeTab, setActiveTab] = useState<NetworkTab>('request')

  return (
    <NetworkTabsContext.Provider value={{ activeTab, setActiveTab }}>
      {children}
    </NetworkTabsContext.Provider>
  )
}

export const useNetworkTabs = () => useContext(NetworkTabsContext)
