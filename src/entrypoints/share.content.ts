// This file is injected into a page by chrome's content script. See:
// https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts
//
// It runs on the share page set by WXT_SHARE_TARGET_URL, which is
// graphdev.app in production.
//
// On page load we send a message which will be received by the
// running chrome extension. The extension will then send back
// a message with the current draft payload.
//
// We then insert the payload into the page dom so that the
// webpage can read it out.

import { defineContentScript } from 'wxt/utils/define-content-script'

// Match patterns cover every port, and Firefox rejects ones that name a port
const { protocol, hostname } = new URL(import.meta.env.WXT_SHARE_TARGET_URL)

// Inject the payload into the page dom. The page can poll this
// element to get the payload.
const insertDraftPayload = (payload: string) => {
  const div = document.createElement('div')
  div.id = 'graphDev__draftPayload'
  div.style.display = 'none'
  div.textContent = payload
  const elem = document.body || document.documentElement
  elem.appendChild(div)
}

export default defineContentScript({
  matches: [`${protocol}//${hostname}/draft?*`],
  runAt: 'document_idle',
  main() {
    // Pick up the sessionId from the url.
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('sessionId')

    // Send ready status and receive draft payload from the extension.
    chrome.runtime.sendMessage({ message: 'ready', sessionId }, (response) => {
      if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError.message)
        return
      }

      // Nothing answers when the panel has been closed
      if (response?.message === 'draft') {
        insertDraftPayload(response.payload)
      }
    })
  },
})
