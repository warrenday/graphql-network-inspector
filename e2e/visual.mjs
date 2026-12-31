/**
 * Screenshots the built panel in every main state, in dark and light at three
 * widths, and compares them with a saved baseline.
 *
 *   pnpm build && pnpm test:visual --save   save the baseline
 *   pnpm build && pnpm test:visual          compare against it
 *
 * Images are git-ignored: text renders differently on each machine.
 */
import fs from 'node:fs'
import http from 'node:http'
import { stripTypeScriptTypes } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUILD_DIR, launchChrome } from './lib/chrome.mjs'
import { displayScenarios } from '../test/scenarios.ts'

const SCREENSHOT_DIR = fileURLToPath(new URL('./screenshots', import.meta.url))
const BASELINE_DIR = path.join(SCREENSHOT_DIR, 'baseline')
const CURRENT_DIR = path.join(SCREENSHOT_DIR, 'current')

const MIME_TYPES = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
}

const testId = (id) => `[data-testid="${id}"]`

const TEST_DIR = fileURLToPath(new URL('../test', import.meta.url))

/** Modules run in order, so this one goes in front of the app's */
const INSTALL_FAKE_CHROME = `<script type="module">
  import { installFakeChrome } from '/test/fakeChrome.ts'
  window.fakeChrome = installFakeChrome(window.fakeChromeOptions)
</script>`

/** Runs before anything on the page */
const prepare = (options) => {
  window.fakeChromeOptions = options
  // Freeze the clock, as subscription messages show the time they arrived
  const NOW = new Date(2026, 0, 1, 12).getTime()
  window.Date = class extends Date {
    constructor(...args) {
      super(...(args.length ? args : [NOW]))
    }
    static now() {
      return NOW
    }
  }
}

const server = http.createServer((request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost')
  if (pathname === '/') {
    const html = fs.readFileSync(path.join(BUILD_DIR, 'panel.html'), 'utf8')
    response.setHeader('content-type', 'text/html')
    response.end(html.replace('<head>', `<head>${INSTALL_FAKE_CHROME}`))
    return
  }
  if (/^\/test\/\w+\.ts$/.test(pathname)) {
    const code = fs.readFileSync(
      path.join(TEST_DIR, path.basename(pathname)),
      'utf8'
    )
    response.setHeader('content-type', 'text/javascript')
    response.end(stripTypeScriptTypes(code))
    return
  }
  const file = path.join(BUILD_DIR, pathname)
  if (!file.startsWith(BUILD_DIR) || !fs.existsSync(file)) {
    response.writeHead(404).end()
    return
  }
  response.setHeader(
    'content-type',
    MIME_TYPES[path.extname(file)] || 'text/plain'
  )
  fs.createReadStream(file).pipe(response)
})

const openApp = async (
  browser,
  { theme, width, storage, withRequests = true }
) => {
  // A context each, so pages do not throttle one another
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  await page.setViewport({ width, height: 560 })
  await page.emulateMediaFeatures([
    { name: 'prefers-reduced-motion', value: 'reduce' },
  ])
  await page.evaluateOnNewDocument(prepare, {
    theme: theme === 'light' ? 'default' : 'dark',
    storage,
    history: withRequests ? displayScenarios : [],
  })
  await page.goto(`http://127.0.0.1:${server.address().port}`)
  await page.addStyleTag({
    content:
      '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important }',
  })
  await page.waitForSelector(testId('network-table'))

  const shoot = async (name, { hover } = {}) => {
    // Otherwise move the pointer away so no hover style is caught
    if (hover) await page.hover(hover)
    else await page.mouse.move(0, 0)
    // Take pictures until two in a row match, rather than guessing a delay
    let previous
    for (let attempt = 0; attempt < 30; attempt++) {
      const image = Buffer.from(await page.screenshot())
      if (previous?.equals(image)) {
        fs.writeFileSync(
          path.join(CURRENT_DIR, `${name}-${theme}-${width}.png`),
          image
        )
        return
      }
      previous = image
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    throw new Error(`${name} (${theme}, ${width}px) never stopped changing`)
  }

  // Clicks through the DOM, because some controls are cut off at 400px
  const click = (selector) => page.$eval(selector, (element) => element.click())

  const selectRow = (name) =>
    page.$$eval(
      testId('column-operation'),
      (columns, text) => {
        const column = columns.find((element) =>
          element.textContent.includes(text)
        )
        if (!column) throw new Error(`No row called ${text}`)
        column.closest('td').click()
      },
      name
    )

  return { page, shoot, click, selectRow, close: () => context.close() }
}

const shootRequests = async (browser, options) => {
  const { page, shoot, click, selectRow, close } = await openApp(
    browser,
    options
  )
  const openTab = (name) => click(testId(`tab-button-${name}`))

  await page.waitForSelector(testId('column-operation'))
  await shoot('table')

  await selectRow('GetUser')
  await page.waitForSelector(testId('network-tabs'))
  for (const tab of ['headers', 'request', 'response', 'response-raw']) {
    await openTab(tab)
    await shoot(`tab-${tab}`)
  }

  await page.keyboard.down('MetaLeft')
  await page.keyboard.press('KeyF')
  await page.keyboard.up('MetaLeft')
  await page.waitForSelector(testId('local-search-input'))
  await page.type(testId('local-search-input'), 'post')
  await shoot('local-search')
  await click(testId('search-close'))

  await openTab('response')
  await selectRow('GetUserWithErrors')
  await shoot('errors')
  await selectRow('Incremental')
  await shoot('incremental')
  await openTab('request')
  await selectRow('BatchOne')
  await shoot('batch')
  await click(testId('expand-batch'))
  await selectRow('BatchTwo')
  await shoot('batch-expanded')
  await click(testId('expand-batch'))
  await selectRow('PersistedThing')
  await shoot('persisted')
  await selectRow('TracedQuery')
  await openTab('tracing')
  await shoot('tracing')

  await click(testId('close-side-panel'))
  await page.$$eval(testId('search-button'), (buttons) => buttons.pop().click())
  await page.waitForSelector(testId('search-input'))
  await page.type(testId('search-input'), 'ann')
  await page.waitForSelector(testId('search-results-0'))
  await shoot('search')
  await close()
}

const shootSubscriptions = async (browser, options) => {
  const { page, shoot, selectRow, close } = await openApp(browser, {
    ...options,
    withRequests: false,
    storage: { operationFilters: { subscription: true } },
  })
  await page.waitForSelector(testId('toolbar-websocket'))
  await page.evaluate(() => window.fakeChrome.openSocket('Ticks'))
  await page.waitForSelector(testId('column-operation'))
  await shoot('subscription-table')
  await selectRow('OnTick')
  await page.waitForSelector(testId('websocket-network-tabs'))
  await shoot('subscription-messages')
  await close()
}

const shootEmpty = async (browser, options) => {
  const { shoot, close } = await openApp(browser, {
    ...options,
    withRequests: false,
  })
  await shoot('empty')
  await close()
}

/** Everything that is there only some of the time */
const shootMessages = async (browser, options) => {
  const { page, shoot, click, selectRow, close } = await openApp(
    browser,
    options
  )
  await page.waitForSelector(testId('column-operation'))
  await click('[aria-label="More"]')
  await shoot('state-menu')
  await page.keyboard.press('Escape')

  await page.type(testId('filter-input'), 'nothing like this')
  await page.waitForFunction(() =>
    document.body.textContent.includes('Clear filter')
  )
  await shoot('state-all-filtered')
  await click(`${testId('regex-checkbox')} input`)
  await page.$eval(testId('filter-input'), (input) => input.select())
  await page.type(testId('filter-input'), '++')
  await page.waitForSelector(`${testId('filter-input')}[aria-invalid="true"]`)
  await shoot('state-invalid-regex')
  await click(`${testId('regex-checkbox')} input`)
  await page.$eval(testId('filter-input'), (input) => input.select())
  await page.keyboard.press('Backspace')

  await page.evaluate(() => {
    window.fakeChrome.start('HtmlError').finish()
    window.fakeChrome.start('Pending')
  })
  await page.waitForSelector('[title="HtmlError"]')
  await selectRow('HtmlError')
  await click(testId('tab-button-response'))
  await shoot('state-not-json')
  await close()
}

/** Hover, focus, checked and disabled styles */
const shootStates = async (browser, options) => {
  const { page, shoot, click, selectRow, close } = await openApp(
    browser,
    options
  )
  await page.waitForSelector(testId('column-operation'))
  await click(`${testId('inverted-checkbox')} input`)
  await click(`${testId('inverted-checkbox')} input`)
  await click(`${testId('preserve-log-checkbox')} input`)
  await page.focus(testId('filter-input'))
  await shoot('state-checked-and-focused')
  await shoot('state-row-hover', { hover: testId('column-operation') })

  await selectRow('GetUser')
  await page.waitForSelector(testId('network-tabs'))
  await click(testId('tab-button-response-raw'))
  await shoot('state-tab-hover', { hover: testId('tab-button-request') })
  await shoot('state-button-hover', { hover: testId('copy-button') })

  await page.keyboard.down('MetaLeft')
  await page.keyboard.press('KeyF')
  await page.keyboard.up('MetaLeft')
  await page.waitForSelector(testId('local-search-input'))
  await page.type(testId('local-search-input'), 'nothing matches this')
  await shoot('state-no-matches', { hover: testId('search-close') })
  await close()
}

/** Count the pixels that differ visibly, using the browser to decode the images */
const countChangedPixels = (page, baseline, current) =>
  page.evaluate(
    async (images) => {
      const [before, after] = await Promise.all(
        images.map(async (base64) => {
          const blob = await (
            await fetch(`data:image/png;base64,${base64}`)
          ).blob()
          const bitmap = await createImageBitmap(blob)
          const context = new OffscreenCanvas(
            bitmap.width,
            bitmap.height
          ).getContext('2d')
          context.drawImage(bitmap, 0, 0)
          return context.getImageData(0, 0, bitmap.width, bitmap.height)
        })
      )
      if (before.width !== after.width || before.height !== after.height)
        return Infinity
      let changed = 0
      for (let i = 0; i < before.data.length; i += 4) {
        const difference = [0, 1, 2].reduce(
          (sum, channel) =>
            sum + Math.abs(before.data[i + channel] - after.data[i + channel]),
          0
        )
        if (difference > 6) changed++
      }
      return changed
    },
    [baseline, current].map((image) => image.toString('base64'))
  )

const compareWithBaseline = async (browser) => {
  const page = await browser.newPage()
  const listImages = (dir) =>
    fs.readdirSync(dir).filter((name) => name.endsWith('.png'))
  const names = [
    ...new Set([...listImages(BASELINE_DIR), ...listImages(CURRENT_DIR)]),
  ].sort()
  const differences = []

  for (const name of names) {
    const files = [BASELINE_DIR, CURRENT_DIR].map((dir) => path.join(dir, name))
    if (!files.every((file) => fs.existsSync(file))) {
      differences.push(`${name}: only in one set`)
      continue
    }
    const [baseline, current] = files.map((file) => fs.readFileSync(file))
    if (baseline.equals(current)) continue
    const changed = await countChangedPixels(page, baseline, current)
    if (changed > 0) differences.push(`${name}: ${changed} pixels`)
  }

  console.log(
    `${names.length - differences.length} of ${names.length} screenshots match`
  )
  if (differences.length) {
    console.log(differences.join('\n'))
    console.log(`Compare the images in ${BASELINE_DIR} and ${CURRENT_DIR}`)
    process.exitCode = 1
  }
}

const isSaving = process.argv.includes('--save')
if (!isSaving && !fs.existsSync(BASELINE_DIR)) {
  throw new Error(
    'No baseline yet. Run "pnpm test:visual --save" on the version to compare with.'
  )
}

fs.rmSync(CURRENT_DIR, { recursive: true, force: true })
fs.mkdirSync(CURRENT_DIR, { recursive: true })
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const browser = await launchChrome()

try {
  const variants = ['dark', 'light'].flatMap((theme) =>
    [400, 700, 1400].map((width) => ({ theme, width }))
  )
  await Promise.all(
    variants.map(async (variant) => {
      await shootEmpty(browser, variant)
      await shootRequests(browser, variant)
      await shootSubscriptions(browser, variant)
      await shootStates(browser, variant)
      await shootMessages(browser, variant)
    })
  )

  if (isSaving) {
    fs.rmSync(BASELINE_DIR, { recursive: true, force: true })
    fs.renameSync(CURRENT_DIR, BASELINE_DIR)
    console.log(
      `Saved ${
        fs.readdirSync(BASELINE_DIR).length
      } screenshots to ${BASELINE_DIR}`
    )
  } else {
    await compareWithBaseline(browser)
  }
} finally {
  await browser.close()
  server.close()
}
