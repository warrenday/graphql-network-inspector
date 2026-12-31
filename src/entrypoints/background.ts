import { defineBackground } from 'wxt/utils/define-background'

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') {
      chrome.tabs.create({ url: 'https://www.overstacked.io/?install=true' })
    }
  })

  // The share page asks the panel for its payload. Firefox delivers a message
  // from a page to this script only, so it has to be passed on to the panels.
  if (import.meta.env.FIREFOX) {
    chrome.runtime.onMessage.addListener((message, _sender, respond) => {
      chrome.runtime.sendMessage(message, respond)
      // The answer comes later
      return true
    })
  }
})
