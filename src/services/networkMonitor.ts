import { chromeProvider } from './chromeProvider'

export const getHAR = async (): Promise<HARFormatLog> => {
  const chrome = chromeProvider()
  return new Promise((resolve) => {
    chrome.devtools.network.getHAR((harLog) => {
      resolve(harLog)
    })
  })
}

export const onBeforeRequest = (
  cb: (e: chrome.webRequest.OnBeforeRequestDetails) => void
) => {
  const chrome = chromeProvider()
  const currentTabId = chrome.devtools.inspectedWindow.tabId
  const listener = (details: chrome.webRequest.OnBeforeRequestDetails) => {
    cb(details)
    return undefined
  }

  chrome.webRequest.onBeforeRequest.addListener(
    listener,
    { urls: ['<all_urls>'], tabId: currentTabId },
    ['requestBody']
  )
  return () => {
    chrome.webRequest.onBeforeRequest.removeListener(listener)
  }
}

export const onBeforeSendHeaders = (
  cb: (e: chrome.webRequest.OnBeforeSendHeadersDetails) => void
) => {
  const chrome = chromeProvider()
  const currentTabId = chrome.devtools.inspectedWindow.tabId
  const listener = (details: chrome.webRequest.OnBeforeSendHeadersDetails) => {
    cb(details)
    return undefined
  }

  chrome.webRequest.onBeforeSendHeaders.addListener(
    listener,
    { urls: ['<all_urls>'], tabId: currentTabId },
    ['requestHeaders']
  )
  return () => {
    chrome.webRequest.onBeforeSendHeaders.removeListener(listener)
  }
}

export const onRequestFinished = (
  cb: (e: chrome.devtools.network.Request) => void
) => {
  const chrome = chromeProvider()

  chrome.devtools.network.onRequestFinished.addListener(cb)
  return () => {
    chrome.devtools.network.onRequestFinished.removeListener(cb)
  }
}

export const onNavigate = (cb: () => void) => {
  const chrome = chromeProvider()
  chrome.devtools.network.onNavigated.addListener(cb)
  return () => {
    chrome.devtools.network.onNavigated.removeListener(cb)
  }
}

// Can I get request body in webrequest event?
// If so, can just match on headers, method, body.
// Just associate first response where match, is found.
