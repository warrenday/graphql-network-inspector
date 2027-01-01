import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  Browser,
  computeExecutablePath,
  detectBrowserPlatform,
  install,
  resolveBuildId,
} from '@puppeteer/browsers'
import puppeteer from 'puppeteer-core'

// Pinned so a new Chrome release can never fail unrelated work. A weekly run
// sets CHROME_CHANNEL to beta, to hear early about what is coming.
const CHROME_VERSION = '159.0.8154.112'
const { CHROME_CHANNEL } = process.env

export const BUILD_DIR = fileURLToPath(
  new URL('../../.output/chrome-mv3', import.meta.url)
)

/** Download Chrome for Testing once, into the shared puppeteer cache */
export const getChromePath = async () => {
  const platform = detectBrowserPlatform()
  const buildId = CHROME_CHANNEL
    ? await resolveBuildId(Browser.CHROME, platform, CHROME_CHANNEL)
    : CHROME_VERSION
  const options = {
    browser: Browser.CHROME,
    buildId,
    platform,
    cacheDir: path.join(os.homedir(), '.cache', 'puppeteer'),
  }
  const executablePath = computeExecutablePath(options)
  if (!fs.existsSync(executablePath)) {
    console.log(`Downloading Chrome ${buildId}...`)
    await install(options)
  }
  return executablePath
}

/**
 * Tests stay on this machine. The extension opens our website when it is
 * installed, which would otherwise count as a visitor on every run.
 */
const createHostRules = (hosts) =>
  [...hosts, 'MAP * ~NOTFOUND', 'EXCLUDE 127.0.0.1', 'EXCLUDE localhost'].join(
    ', '
  )

export const launchChrome = async ({
  withExtension = false,
  hosts = [],
  args = [],
  ...options
} = {}) => {
  if (!fs.existsSync(path.join(BUILD_DIR, 'manifest.json'))) {
    throw new Error('No build found. Run "pnpm build" first.')
  }

  return puppeteer.launch({
    executablePath: await getChromePath(),
    headless: true,
    enableExtensions: withExtension ? [BUILD_DIR] : false,
    pipe: withExtension,
    // GitHub's Linux machines do not allow the Chrome sandbox
    args: [
      `--host-resolver-rules=${createHostRules(hosts)}`,
      ...(process.env.CI ? ['--no-sandbox'] : []),
      ...args,
    ],
    ...options,
  })
}

/** Devtools loses clicks on a panel for a moment after showing it */
const waitForMouse = async (panel) => {
  await panel.evaluate(() => {
    const onMouse = () => (window.hasMouse = true)
    window.addEventListener('mousemove', onMouse, { once: true })
  })
  const toolbar = await panel.$('[data-testid="toolbar"]')
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    await toolbar.hover()
    if (await panel.evaluate(() => window.hasMouse)) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error('The GraphQL panel never noticed the mouse')
}

/**
 * Open devtools for the page and return the frame holding our panel.
 *
 * There is no public API to select a devtools tab, so this imports a private
 * devtools module. If a Chrome update moves it, this is the only place to fix.
 */
export const openPanel = async (page) => {
  const devtools = await page.openDevTools()

  const showPanel = () =>
    devtools.evaluate(async () => {
      const UI = await import('devtools://devtools/bundled/ui/legacy/legacy.js')
      const tabIds =
        UI.InspectorView.InspectorView.instance().tabbedPane.tabIds()
      const id = tabIds.find((tabId) => /GraphQL/.test(tabId))
      if (id) await UI.ViewManager.ViewManager.instance().showView(id)
      return Boolean(id)
    })

  // The extension adds its tab a moment after devtools opens. This has to be
  // polled from here because waitForFunction cannot await the import.
  const deadline = Date.now() + 15_000
  let lastError
  while (Date.now() < deadline) {
    const isShown = await showPanel().catch((error) => {
      lastError = error
      return false
    })
    if (isShown) {
      const panel = await devtools.waitForFrame((frame) =>
        /^chrome-extension:.*panel\.html/.test(frame.url())
      )
      await panel.waitForSelector('[data-testid="toolbar"]')
      // It has no size at first, and then nothing in it can be clicked
      await panel.waitForFunction(() => window.innerHeight > 0)
      await waitForMouse(panel)
      return panel
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('The GraphQL panel never appeared in devtools', {
    cause: lastError,
  })
}
