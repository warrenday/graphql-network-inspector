// Test files run at the same time, so download the browsers before they start
import { getChromePath } from './lib/chrome.mjs'
import { getFirefoxPaths } from './lib/firefox.mjs'

await Promise.all([getChromePath(), getFirefoxPaths()])
