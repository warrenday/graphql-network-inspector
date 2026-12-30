import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { chromeProvider } from '../services/chromeProvider'
import { getResponseData } from '@/graphql/getResponseData'
import type { INetworkRequest } from '@/capture/types'

interface IShareMessageContext {
  shareNetworkRequest: (networkRequest: INetworkRequest) => void
}

const ShareMessageContext = createContext<IShareMessageContext>(null!)

interface IShareMessageProviderProps {
  children: React.ReactNode
}

const prepareSharePayload = (networkRequest: INetworkRequest) => {
  const { response } = networkRequest
  // Something other than JSON is sent as text
  const responseBody =
    (response && (getResponseData(response) ?? response.body)) || {}

  const shareableNetworkRequest = {
    url: networkRequest.url,
    status: networkRequest.status,
    method: networkRequest.method,
    time: networkRequest.time,
    responseSize: networkRequest.response?.bodySize || 0,
    request: {
      headers: networkRequest.request.headers,
      body: networkRequest.request.body,
    },
    response: {
      headers: networkRequest.response?.headers,
      body: responseBody,
    },
  }

  return JSON.stringify(shareableNetworkRequest)
}

export const ShareMessageProvider = (props: IShareMessageProviderProps) => {
  const { children } = props

  // The sessionId ensures that given multiple instances of
  // graphql inspector, only the correct one will receive the
  // "ready" message.
  const [sessionId] = useState(() => crypto.randomUUID())
  // A ref, because the new tab can ask for the payload before React has
  // re-rendered.
  const payloadRef = useRef<string | null>(null)

  useEffect(() => {
    const chrome = chromeProvider()

    const listener = (
      request: any,
      sender: chrome.runtime.MessageSender,
      sendResponse: (response: any) => void
    ) => {
      if (request.message === 'ready' && request.sessionId === sessionId) {
        // Once the receiver is ready we can send the draft payload.
        //
        // Note: sendResponse will become invalid after first use.
        // Unless we return "true"
        sendResponse({ message: 'draft', payload: payloadRef.current })
      }
    }

    chrome.runtime.onMessage.addListener(listener)
    return () => {
      chrome.runtime.onMessage.removeListener(listener)
    }
  }, [sessionId])

  const shareNetworkRequest = (networkRequest: INetworkRequest) => {
    payloadRef.current = prepareSharePayload(networkRequest)

    // We start by creating a new tab. The new tab will send us
    // a ready message, which we are listening for above.
    window.open(
      `${import.meta.env.WXT_SHARE_TARGET_URL}/draft?sessionId=${sessionId}`,
      '_blank'
    )
  }

  return (
    <ShareMessageContext.Provider value={{ shareNetworkRequest }}>
      {children}
    </ShareMessageContext.Provider>
  )
}

export const useShareMessage = () => {
  const context = useContext(ShareMessageContext)

  if (!context) {
    throw new Error(
      'useShareMessage must be used within a ShareMessageProvider'
    )
  }

  return context
}
