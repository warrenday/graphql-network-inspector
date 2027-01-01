import assert from 'node:assert/strict'
import http from 'node:http'
import { after, before, beforeEach, afterEach, test } from 'node:test'
import { launchChrome, openPanel } from './lib/chrome.mjs'

const testId = (id) => `[data-testid="${id}"]`

// Over 500 characters, so highlighting it goes through the web worker
const longValue = 'lorem ipsum '.repeat(100)

const server = http.createServer((request, response) => {
  if (request.url !== '/graphql') {
    response.setHeader('content-type', 'text/html')
    response.end('<title>Smoke test</title>')
    return
  }
  let body = ''
  request.on('data', (chunk) => (body += chunk))
  request.on('end', () => {
    const { operationName } = JSON.parse(body)
    const isLong = operationName === 'LongQuery'
    response.setHeader('content-type', 'application/json')
    response.end(
      JSON.stringify({
        data: {
          reply: `Hello ${operationName}`,
          extra: isLong ? longValue : '',
        },
      })
    )
  })
})

let browser
let page
let panel

const sendQuery = (operationName) =>
  page.evaluate(async (name) => {
    const response = await fetch('/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: `query ${name} { reply }`,
        operationName: name,
      }),
    })
    await response.text()
  }, operationName)

// Locators wait for the element to exist and stop moving before clicking
const click = (selector) => panel.locator(selector).setTimeout(5_000).click()

const getRows = () =>
  panel.$$eval(testId('column-operation'), (columns) =>
    columns.map((column) =>
      [
        column,
        column.closest('tr').querySelector('[data-testid="column-status"]'),
      ]
        .map((element) => element.textContent.trim())
        .join(' ')
    )
  )

const waitForRows = async (expected) => {
  const deadline = Date.now() + 5_000
  let rows
  do {
    rows = await getRows()
    if (rows.join() === expected.join()) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  } while (Date.now() < deadline)
  assert.deepEqual(rows, expected)
}

/**
 * Reload, and wait until the panel has been told about it. Chrome can report
 * the navigation after the new page's first request, and the panel then drops
 * that request (#205, phase 8). Remove the wait once that is fixed.
 */
const reload = async () => {
  await panel.evaluate(() => {
    window.navigated = new Promise((resolve) => {
      const listener = () => {
        chrome.devtools.network.onNavigated.removeListener(listener)
        resolve()
      }
      chrome.devtools.network.onNavigated.addListener(listener)
    })
  })
  await page.reload()
  await panel.evaluate(() => window.navigated)
}

const waitForText = (text) =>
  panel.waitForFunction(
    (value) => document.body.textContent.includes(value),
    { timeout: 5_000 },
    text
  )

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  browser = await launchChrome({ withExtension: true })
})

after(async () => {
  await browser?.close()
  server.close()
})

beforeEach(async () => {
  page = await browser.newPage()
  await page.goto(`http://127.0.0.1:${server.address().port}`)
  panel = await openPanel(page)
})

afterEach(async () => {
  await page?.close()
})

test('shows a live query with its status and response body', async () => {
  await sendQuery('SmokeQuery')
  await waitForRows(['QSmokeQuery 200'])

  await click(testId('column-operation'))
  await click(testId('tab-button-response-raw'))
  await waitForText('Hello SmokeQuery')
})

test('highlights a large response', async () => {
  await sendQuery('LongQuery')
  await waitForRows(['QLongQuery 200'])

  await click(testId('column-operation'))
  await click(testId('tab-button-response-raw'))
  await waitForText('Hello LongQuery')
  await panel.waitForSelector('code .hljs-string', { timeout: 5_000 })
})

test('clears on reload unless preserve log is on', async () => {
  await sendQuery('BeforeReload')
  await waitForRows(['QBeforeReload 200'])
  await reload()
  await waitForRows([])

  await sendQuery('KeepMe')
  await waitForRows(['QKeepMe 200'])
  await click('#preserveLog')
  await reload()
  await sendQuery('AfterReload')
  await waitForRows(['QKeepMe 200', 'QAfterReload 200'])
})
