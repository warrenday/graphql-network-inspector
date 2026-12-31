import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import http from 'node:http'
import https from 'node:https'
import { after, before, beforeEach, afterEach, test } from 'node:test'
import { launchChrome, openPanel } from './lib/chrome.mjs'

const testId = (id) => `[data-testid="${id}"]`

// Over 500 characters, so highlighting it goes through the web worker
const longValue = 'lorem ipsum '.repeat(100)
const HUNDRED_KB = 100_000

let sendSecond

const server = http.createServer((request, response) => {
  if (request.url !== '/graphql') {
    response.setHeader('content-type', 'text/html')
    response.end('<title>Smoke test</title>')
    return
  }
  // Sends one message at once, and the other when the test asks for it
  if (request.headers.accept === 'text/event-stream') {
    const send = (tick) =>
      response.write(`event: next\ndata: {"data":{"tick":"${tick}"}}\n\n`)
    response.setHeader('content-type', 'text/event-stream')
    send('first é')
    sendSecond = () => {
      send('second')
      response.end('event: complete\ndata: \n\n')
    }
    return
  }
  let body = ''
  request.on('data', (chunk) => (body += chunk))
  request.on('end', () => {
    const { operationName } = JSON.parse(body)
    const extras = {
      LongQuery: longValue,
      BigQuery: 'x'.repeat(HUNDRED_KB),
    }
    response.setHeader('content-type', 'application/json')
    response.end(
      JSON.stringify({
        data: {
          reply: `Hello ${operationName}`,
          extra: extras[operationName] ?? '',
        },
      })
    )
  })
})

// Stands in for graphdev.app, so the share test never leaves this machine
const createShareServer = () => {
  const pem = execFileSync(
    'openssl',
    'req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost -keyout - -out -'.split(
      ' '
    ),
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
  )
  return https.createServer({ key: pem, cert: pem }, (_request, response) => {
    response.setHeader('content-type', 'text/html')
    response.end('<title>Fake graphdev</title><body></body>')
  })
}

const listen = (instance) =>
  new Promise((resolve) => instance.listen(0, '127.0.0.1', resolve))

let shareServer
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
const click = (selector) => panel.locator(selector).setTimeout(15_000).click()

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
  const deadline = Date.now() + 15_000
  let rows
  do {
    rows = await getRows()
    if (rows.join() === expected.join()) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  } while (Date.now() < deadline)
  assert.deepEqual(rows, expected)
}

/** For lists too long to be in the page all at once */
const waitForRowCount = (count) =>
  panel.waitForFunction(
    (rowCount) =>
      document.querySelector('[role="grid"]').ariaRowCount === rowCount &&
      !document.body.textContent.includes('(pending)'),
    { timeout: 10_000 },
    String(count + 1) // The header is a row too
  )

const waitForText = (text) =>
  panel.waitForFunction(
    (value) => document.body.textContent.includes(value),
    { timeout: 15_000 },
    text
  )

before(async () => {
  shareServer = createShareServer()
  await Promise.all([listen(server), listen(shareServer)])
  browser = await launchChrome({
    withExtension: true,
    acceptInsecureCerts: true,
    hosts: [`MAP www.graphdev.app 127.0.0.1:${shareServer.address().port}`],
  })
})

after(async () => {
  await browser?.close()
  server.close()
  shareServer?.close()
})

beforeEach(async () => {
  page = await browser.newPage()
  await page.goto(`http://127.0.0.1:${server.address().port}`)
  panel = await openPanel(page)
})

afterEach(async () => {
  // Settings are kept from one page to the next
  await panel?.evaluate(() => chrome.storage.local.clear())
  await page?.close()
})

test('shows a live query with its status and response body', async () => {
  await sendQuery('SmokeQuery')
  await waitForRows(['QSmokeQuery 200'])

  await click(testId('column-operation'))
  await click(testId('tab-button-response-raw'))
  await waitForText('Hello SmokeQuery')
})

test('uses our text size, not the one Chrome gives devtools panels', async () => {
  const fontSize = await panel.evaluate(
    () => getComputedStyle(document.body).fontSize
  )
  assert.equal(fontSize, '12px')
})

test('highlights a large response', async () => {
  await sendQuery('LongQuery')
  await waitForRows(['QLongQuery 200'])

  await click(testId('column-operation'))
  await click(testId('tab-button-response-raw'))
  await waitForText('Hello LongQuery')
  await panel.waitForSelector('code .hljs-string', { timeout: 15_000 })
})

test('copies to the clipboard from inside devtools', async () => {
  await sendQuery('CopyMe')
  await waitForRows(['QCopyMe 200'])
  await click(testId('column-operation'))
  await click(testId('tab-button-response-raw'))
  await waitForText('Hello CopyMe')

  // The clipboard belongs to the whole machine, so catch the text on its way.
  // Chrome decides which of the two ways is allowed.
  await panel.evaluate(() => {
    const { clipboard } = navigator
    const writeText = clipboard.writeText.bind(clipboard)
    clipboard.writeText = (text) => {
      window.copied = text
      return writeText(text)
    }
    const onCopy = () => {
      window.copied = document.getSelection().toString()
    }
    document.addEventListener('copy', onCopy, { capture: true })
  })
  await click(testId('copy-button'))
  await waitForText('Copied!')
  assert.match(await panel.evaluate(() => window.copied), /Hello CopyMe/)
})

test('follows new requests, and stays put when one is opened', async () => {
  const names = Array.from({ length: 60 }, (_, index) => `Query${index}`)
  for (const name of names) await sendQuery(name)
  await waitForRowCount(names.length)
  await panel.waitForSelector('[title="Query59"]', { timeout: 15_000 })

  const getScrollTop = () =>
    panel.$eval(testId('table-scroll'), (element) => element.scrollTop)
  assert.ok((await getScrollTop()) > 1000, 'should be at the newest request')

  await panel.$eval(testId('table-scroll'), (element) => {
    element.scrollTop = 200
  })
  // Puppeteer's own click would scroll the row to the middle first
  await panel.waitForSelector('[title="Query12"]')
  await panel.$eval('[title="Query12"]', (element) => element.click())
  await panel.waitForSelector(testId('tab-button-response-raw'))

  assert.equal(await getScrollTop(), 200)
})

test('clears on reload unless preserve log is on', async () => {
  await sendQuery('BeforeReload')
  await waitForRows(['QBeforeReload 200'])
  await page.reload()
  await waitForRows([])

  await sendQuery('KeepMe')
  await waitForRows(['QKeepMe 200'])
  await click(`${testId('preserve-log-checkbox')} input`)
  await page.reload()
  await sendQuery('AfterReload')
  await waitForRows(['QKeepMe 200', 'QAfterReload 200'])
})

test('keeps the log when the page only changes its address', async () => {
  await sendQuery('BeforeRoute')
  await waitForRows(['QBeforeRoute 200'])

  await page.evaluate(() => {
    history.pushState({}, '', '/pushed')
    history.replaceState({}, '', '/replaced')
    location.hash = 'hash'
  })
  await sendQuery('AfterRoute')

  await waitForRows(['QBeforeRoute 200', 'QAfterRoute 200'])
})

test('never loses the first request of a new page', async () => {
  for (let round = 0; round < 10; round++) {
    const name = `Round${round}`
    await page.reload()
    await sendQuery(name)
    await waitForRows([`Q${name} 200`])
  }
})

test('shows requests that failed', async () => {
  await page.evaluate(async () => {
    await fetch('http://127.0.0.1:9/graphql', {
      method: 'POST',
      body: '{"query":"query Refused { a }"}',
    }).catch(() => {})
  })

  await waitForRows(['QRefused (failed)'])
})

test('shows the messages of a fetch-based subscription as they arrive', async () => {
  await panel.evaluate(async () => {
    await chrome.storage.local.set({ operationFilters: { subscription: true } })
    location.reload()
  })
  await panel.waitForSelector(testId('toolbar-websocket'))
  // Attaching the debugger takes a moment, and nothing shows when it is done
  await new Promise((resolve) => setTimeout(resolve, 500))

  await page.evaluate(() => {
    fetch('/graphql', {
      method: 'POST',
      headers: { accept: 'text/event-stream' },
      body: '{"query":"subscription OnTick { tick }"}',
    })
  })
  await waitForRows(['SOnTick 200'])
  await click(testId('column-operation'))
  await waitForText('first é')

  sendSecond()
  await waitForText('second')
  // Finished requests are reported too, which must not add another row
  await new Promise((resolve) => setTimeout(resolve, 200))
  await waitForRows(['SOnTick 200'])
})

test('keeps every request in a burst without holding extra copies', async () => {
  const count = 200
  const getHeapMb = async () => {
    await panel.client.send('HeapProfiler.collectGarbage')
    const { usedSize } = await panel.client.send('Runtime.getHeapUsage')
    return usedSize / 1e6
  }

  const before = await getHeapMb()
  await Promise.all(Array.from({ length: count }, () => sendQuery('BigQuery')))
  await waitForRowCount(count)
  const usedMb = (await getHeapMb()) - before

  // Each response is 0.1 MB, and must not be kept again per render
  const responsesMb = (count * HUNDRED_KB) / 1e6
  assert.ok(
    usedMb < responsesMb * 2,
    `${usedMb.toFixed(0)} MB used for ${responsesMb} MB of responses`
  )
})

test('shares a request with graphdev.app', async () => {
  await sendQuery('ShareMe')
  await waitForRows(['QShareMe 200'])
  await click(testId('column-operation'))
  await click(testId('tab-button-response-raw'))

  const [target] = await Promise.all([
    browser.waitForTarget((candidate) =>
      candidate.url().startsWith('https://www.graphdev.app/draft?sessionId=')
    ),
    click('::-p-text(Export / Share)'),
  ])
  const sharePage = await target.page()
  const payload = await sharePage.waitForSelector('#graphDev__draftPayload')
  const shared = JSON.parse(await payload.evaluate((e) => e.textContent))

  assert.equal(shared.request.body[0].operationName, 'ShareMe')
  assert.equal(shared.response.body.data.reply, 'Hello ShareMe')
  await sharePage.close()
})
