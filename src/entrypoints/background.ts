import { defineBackground } from 'wxt/utils/define-background'

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') {
      chrome.tabs.create({ url: 'https://www.overstacked.io/?install=true' })
    }
  })
})
