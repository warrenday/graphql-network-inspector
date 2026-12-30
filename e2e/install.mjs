// Test files run at the same time, so download Chrome before they start
import { getChromePath } from './lib/chrome.mjs'

await getChromePath()
