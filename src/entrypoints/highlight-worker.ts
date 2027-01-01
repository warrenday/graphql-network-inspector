import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script'
import { highlight, type IHighlightRequest } from '@/helpers/highlight'

// Built as its own file, because a worker served from the dev server freezes
// the devtools panel.
export default defineUnlistedScript(() => {
  self.onmessage = async (event: MessageEvent<IHighlightRequest>) => {
    self.postMessage(await highlight(event.data))
  }
})
