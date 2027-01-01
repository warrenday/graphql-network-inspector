import { execFileSync } from 'node:child_process'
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
import { download as downloadDriver } from 'geckodriver'
import { Builder } from 'selenium-webdriver'
import firefox from 'selenium-webdriver/firefox.js'

// Pinned for the same reason as Chrome
const FIREFOX_VERSION = 'stable_162.0.2'
// Such as beta, or one version such as esr_140.0esr
const { FIREFOX_CHANNEL } = process.env
const DRIVER_VERSION = '0.37.0'

const CACHE_DIR = path.join(os.homedir(), '.cache', 'puppeteer')

const BUILD_DIR = fileURLToPath(
  new URL('../../.output/firefox-mv3', import.meta.url)
)

/** Download Firefox and its driver once, into the shared cache */
export const getFirefoxPaths = async () => {
  const platform = detectBrowserPlatform()
  const buildId = FIREFOX_CHANNEL
    ? await resolveBuildId(Browser.FIREFOX, platform, FIREFOX_CHANNEL)
    : FIREFOX_VERSION
  const options = {
    browser: Browser.FIREFOX,
    buildId,
    platform,
    cacheDir: CACHE_DIR,
  }
  const executablePath = computeExecutablePath(options)
  if (!fs.existsSync(executablePath)) {
    console.log(`Downloading Firefox ${buildId}...`)
    await install(options)
  }
  const driverPath = await downloadDriver(
    DRIVER_VERSION,
    path.join(CACHE_DIR, `geckodriver-${DRIVER_VERSION}`)
  )
  return { executablePath, driverPath }
}

const packExtension = (directory) => {
  if (!fs.existsSync(path.join(BUILD_DIR, 'manifest.json'))) {
    throw new Error('No build found. Run "pnpm build:firefox" first.')
  }
  const file = path.join(directory, 'extension.xpi')
  execFileSync('zip', ['-qr', file, '.'], { cwd: BUILD_DIR })
  return file
}

/** Runs in the browser itself. Opens devtools for the tab, on our panel or not */
const openToolbox = async (isPanelShown) => {
  const { setTimeout } = ChromeUtils.importESModule(
    'resource://gre/modules/Timer.sys.mjs'
  )
  const { require } = ChromeUtils.importESModule(
    'resource://devtools/shared/loader/Loader.sys.mjs'
  )
  const { gDevTools } = require('devtools/client/framework/devtools')
  const window = Services.wm.getMostRecentWindow('navigator:browser')
  const toolbox = await gDevTools.showToolboxForTab(
    window.gBrowser.selectedTab,
    { toolId: 'webconsole' }
  )

  const findPanelBrowser = (element) => {
    for (const child of element.querySelectorAll('browser, iframe')) {
      if (child.currentURI?.spec.endsWith('/panel.html')) return child
      const found =
        child.contentDocument && findPanelBrowser(child.contentDocument)
      if (found) return found
    }
    return undefined
  }

  // The extension adds its tab a moment after devtools opens
  for (let attempt = 0; attempt < 100; attempt++) {
    const tool = toolbox
      .getAdditionalTools()
      .find(({ label }) => /GraphQL/.test(label))
    if (tool && !isPanelShown) return
    if (tool && toolbox.currentToolId !== tool.id) {
      await toolbox.selectTool(tool.id)
    }
    const panel = tool && findPanelBrowser(toolbox.doc)
    if (panel) {
      window.graphqlPanel = panel
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('The GraphQL panel never appeared in devtools')
}

/** Runs in the browser itself. Runs code in the panel, in another process */
const runInPanel = (code) => {
  const window = Services.wm.getMostRecentWindow('navigator:browser')
  const { messageManager } = window.graphqlPanel
  const name = `result-${Math.random()}`
  return new Promise((resolve, reject) => {
    const listener = ({ data }) => {
      messageManager.removeMessageListener(name, listener)
      if (data.error) reject(new Error(data.error))
      else resolve(data.value)
    }
    messageManager.addMessageListener(name, listener)
    const script = `(async () => {
      try {
        sendAsyncMessage('${name}', { value: await (${code}) })
      } catch (error) {
        sendAsyncMessage('${name}', { error: String(error) })
      }
    })()`
    messageManager.loadFrameScript(`data:,${encodeURIComponent(script)}`, false)
  })
}

/**
 * Runs in the browser itself. Answers requests for a site with an empty page,
 * so a test can open it without leaving this machine.
 */
const answerForSite = (origin) => {
  const observer = {
    observe: (subject) => {
      const channel = subject.QueryInterface(Ci.nsIHttpChannel)
      if (channel.URI.prePath !== origin) return
      const response = Cc[
        '@mozilla.org/network/replaced-http-response;1'
      ].createInstance(Ci.nsIReplacedHttpResponse)
      response.responseStatus = 200
      response.responseStatusText = 'OK'
      response.responseBody = '<title>Test page</title>'
      response.setResponseHeader('content-type', 'text/html', false)
      channel
        .QueryInterface(Ci.nsIHttpChannelInternal)
        .setResponseOverride(response)
    },
  }
  Services.obs.addObserver(observer, 'http-on-before-connect')
}

/** Runs in the browser itself */
const setDevtoolsTheme = (theme) =>
  Services.prefs.setCharPref('devtools.theme', theme)

export const launchFirefox = async () => {
  const { executablePath, driverPath } = await getFirefoxPaths()
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'graphql-firefox-'))
  const driver = await new Builder()
    .forBrowser('firefox')
    .setFirefoxOptions(
      new firefox.Options()
        .setBinary(executablePath)
        .addArguments('-headless')
        // Tests stay on this machine. Nothing listens at this proxy, and
        // Firefox never uses one for local addresses
        .setPreference('network.proxy.type', 1)
        .setPreference('network.proxy.http', '127.0.0.1')
        .setPreference('network.proxy.http_port', 9)
        .setPreference('network.proxy.ssl', '127.0.0.1')
        .setPreference('network.proxy.ssl_port', 9)
    )
    .setFirefoxService(
      // Devtools are part of the browser, which tests may not touch by default
      new firefox.ServiceBuilder(driverPath)
        .addArguments('--allow-system-access')
        .setEnvironment({ ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' })
    )
    .build()
  await driver.manage().setTimeouts({ script: 30_000 })
  await driver.installAddon(packExtension(directory), true)

  // The extension opens our website in a new tab when it is installed
  const mainTab = await driver.getWindowHandle()
  const getOtherTab = async () =>
    (await driver.getAllWindowHandles()).find((tab) => tab !== mainTab)
  await driver.switchTo().window(await driver.wait(getOtherTab, 10_000))
  await driver.close()
  await driver.switchTo().window(mainTab)

  const evaluateIn = async (context, fn, args) => {
    await driver.setContext(context)
    const result = await driver.executeAsyncScript(
      `const done = arguments[arguments.length - 1]
      const args = [...arguments].slice(0, -1)
      Promise.resolve((${fn})(...args)).then(
        (value) => done({ value }),
        (error) => done({ error: String(error) })
      )`,
      ...args
    )
    if (result.error) throw new Error(result.error)
    return result.value
  }
  const { CONTENT, CHROME } = firefox.Context

  return {
    goto: async (url) => {
      await driver.setContext(CONTENT)
      await driver.get(url)
    },
    reload: async () => {
      await driver.setContext(CONTENT)
      await driver.navigate().refresh()
    },
    evaluate: (fn, ...args) => evaluateIn(CONTENT, fn, args),
    answerForSite: (origin) => evaluateIn(CHROME, answerForSite, [origin]),
    setDevtoolsTheme: (theme) => evaluateIn(CHROME, setDevtoolsTheme, [theme]),
    /** Run a function in the tab that the panel opened, then close that tab */
    evaluateInNewTab: async (fn) => {
      await driver.setContext(CONTENT)
      await driver.switchTo().window(await driver.wait(getOtherTab, 5_000))
      try {
        // It starts out blank
        await driver.wait(
          async () => /^http/.test(await driver.getCurrentUrl()),
          5_000
        )
        return await evaluateIn(CONTENT, fn, [])
      } finally {
        await driver.close()
        await driver.switchTo().window(mainTab)
      }
    },
    openDevtools: () => evaluateIn(CHROME, openToolbox, [false]),
    openPanel: async () => {
      await evaluateIn(CHROME, openToolbox, [true])
      /** The function gets the window of the panel, then the arguments */
      const evaluate = (fn, ...args) => {
        const list = ['content', ...args.map((arg) => JSON.stringify(arg))]
        return evaluateIn(CHROME, runInPanel, [`(${fn})(${list.join(', ')})`])
      }
      const isDrawn = () =>
        evaluate(({ document }) =>
          Boolean(document.querySelector('[data-testid="table-scroll"]'))
        )
      await driver.wait(isDrawn, 15_000, 'The GraphQL panel stayed empty')
      return { evaluate }
    },
    close: async () => {
      await driver.quit()
      fs.rmSync(directory, { recursive: true })
    },
  }
}
