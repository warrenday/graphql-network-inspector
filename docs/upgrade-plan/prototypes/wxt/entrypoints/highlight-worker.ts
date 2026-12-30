import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script'
import hljs from 'highlight.js'
export default defineUnlistedScript(() => {
  self.onmessage = (e) => { self.postMessage(hljs.highlight(e.data.code, { language: e.data.language }).value) }
})
