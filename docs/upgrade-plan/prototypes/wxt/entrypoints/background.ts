import { defineBackground } from 'wxt/utils/define-background'
import { PORT_NAME } from '@/portName'
export default defineBackground({
  type: 'module',
  main() {
    chrome.runtime.onInstalled.addListener((d) => { console.log('installed', d.reason) })
    chrome.runtime.onConnect.addListener((p) => { if (p.name === PORT_NAME) p.postMessage('hello from ts background') })
  },
})
