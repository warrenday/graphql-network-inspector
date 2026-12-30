import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script'
import { highlight, type IHighlightRequest } from '@/helpers/highlight'

// Built as its own file, because a worker served from the dev server freezes
// the devtools panel.
export default defineUnlistedScript(() => {
  self.onmessage = (event: MessageEvent<IHighlightRequest>) => {
    self.postMessage(highlight(event.data))
  }
})
