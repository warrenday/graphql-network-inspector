/**
 * Unit tests trust test/browserEvents.ts to report what Chrome reports. This
 * runs every scenario in a real Chrome and compares the two.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { after, before, test } from 'node:test'
import {
  ORIGIN,
  TAB_ID,
  toBrowserEvents,
  toEventSourceEvents,
  toSocketEvents,
} from '../test/browserEvents.ts'
import { eventSources, scenarios, sockets } from '../test/scenarios.ts'
import { BUILD_DIR, launchChrome, openPanel } from './lib/chrome.mjs'
import { startTestServer } from './server.mjs'

let server
let browser
let page
let panel

const getContentType = (headers) =>
  headers.find(({ name }) => name.toLowerCase() === 'content-type')?.value

/** The parts of each event the app relies on */
const describe = {
  onBeforeRequest: ({ method, url, tabId, requestBody }) => ({
    method,
    url,
    tabId,
    body: requestBody?.raw
      ? Buffer.concat(
          requestBody.raw.map(({ bytes }) => Buffer.from(bytes))
        ).toString()
      : requestBody?.error,
  }),
  onBeforeSendHeaders: ({ method, url, tabId, requestHeaders }) => ({
    method,
    url,
    tabId,
    contentType: getContentType(requestHeaders),
  }),
  onRequestFinished: ({ request, response, content, encoding }) => ({
    method: request.method,
    url: request.url,
    body: request.postData?.text,
    status: response.status,
    hasSize: response.bodySize > 0,
    responseType: getContentType(response.headers),
    isFromServiceWorker: response._fetchedViaServiceWorker,
    content,
    encoding,
  }),
}

/** The same for DevTools Protocol events */
const describeDebugger = {
  'Network.webSocketCreated': ({ url }) => ({ url }),
  'Network.webSocketHandshakeResponseReceived': ({ response }) => ({
    status: response.status,
    // How the header's name is written depends on the server
    upgrade: Object.entries(response.headers).find(
      ([name]) => name.toLowerCase() === 'upgrade'
    )?.[1],
    host: response.requestHeaders.Host,
  }),
  'Network.webSocketFrameSent': ({ response }) => response,
  'Network.webSocketFrameReceived': ({ response }) => response,
  'Network.requestWillBeSent': ({ request, type }) => ({
    type,
    url: request.url,
    method: request.method,
    accept: request.headers.Accept,
  }),
  'Network.responseReceived': ({ response }) => ({
    status: response.status,
    type: response.headers['Content-Type'] ?? response.headers['content-type'],
  }),
  'Network.eventSourceMessageReceived': ({ eventName, data }) => ({
    eventName,
    data,
  }),
}

const describeFrame = ([method, params]) => {
  const { payloadData, ...rest } = describeDebugger[method](params)
  // Chrome adds fields to frames that the app does not use
  return [method, payloadData ? { payloadData } : rest]
}

const withContent = async (entry) => {
  const [content, encoding] = await new Promise((resolve) =>
    entry.getContent((...args) => resolve(args))
  )
  return { ...entry, content, encoding }
}

/** Hide what is bound to differ, such as the port and the form boundary */
const normalise = (events, origin) =>
  JSON.parse(
    JSON.stringify(
      events.map(([event, details]) => [event, describe[event](details)])
    )
      .replaceAll(origin, 'ORIGIN')
      .replace(/-+WebKitFormBoundary\w+/g, 'BOUNDARY')
      .replace(/Content-Type: [\w/-]+/g, 'Content-Type: FILE')
  )

before(async () => {
  server = await startTestServer()
  browser = await launchChrome({ withExtension: true })
  page = await browser.newPage()
  await page.goto(server.url)
  await page.evaluate(() => window.ready)
  // Register the worker now, so its own requests are not recorded
  await page.evaluate(() => window.actions.ServiceWorkerMock())
  panel = await openPanel(page)

  await panel.evaluate((expectedTabId) => {
    window.recorded = []
    const { tabId } = chrome.devtools.inspectedWindow
    const record = (name, url, details) => {
      if (/graphql|\/api\//.test(url)) {
        window.recorded.push(Promise.resolve(details).then((d) => [name, d]))
      }
    }
    const listen = (name, option) =>
      chrome.webRequest[name].addListener(
        (details) =>
          record(name, details.url, {
            ...details,
            tabId: details.tabId === tabId ? expectedTabId : details.tabId,
            // Bytes do not survive the trip to Node
            requestBody: details.requestBody?.raw
              ? {
                  raw: details.requestBody.raw.map(({ bytes }) => ({
                    bytes: [...new Uint8Array(bytes ?? [])],
                  })),
                }
              : details.requestBody,
          }),
        { urls: ['<all_urls>'] },
        [option]
      )
    listen('onBeforeRequest', 'requestBody')
    listen('onBeforeSendHeaders', 'requestHeaders')
    chrome.devtools.network.onRequestFinished.addListener((entry) =>
      record(
        'onRequestFinished',
        entry.request.url,
        new Promise((resolve) =>
          entry.getContent((content, encoding) =>
            resolve({
              request: entry.request,
              response: entry.response,
              content,
              encoding,
            })
          )
        )
      )
    )
  }, TAB_ID)
})

after(async () => {
  await browser?.close()
  server?.close()
})

const waitForEvents = async (list, count) => {
  const deadline = Date.now() + 2_000
  const getCount = () => panel.evaluate((key) => window[key].length, list)
  while ((await getCount()) < count && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  return panel.evaluate((key) => Promise.all(window[key].splice(0)), list)
}

test('no test data ends up in the extension', () => {
  const files = fs
    .readdirSync(BUILD_DIR, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`)
  assert.ok(files.length > 5)
  const { host } = new URL(ORIGIN)

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8')
    for (const text of [host, 'Ann Example', 'UpdateProfile']) {
      assert.ok(!content.includes(text), `${text} is in ${file}`)
    }
  }
})

for (const [name, scenario] of Object.entries(scenarios)) {
  test(`the fake reports the same as Chrome: ${name}`, async () => {
    const expected = await Promise.all(
      toBrowserEvents(scenario).map(async ([event, details]) => [
        event,
        event === 'onRequestFinished' ? await withContent(details) : details,
      ])
    )

    await page.evaluate((action) => {
      // Not awaited, because one never finishes and another fails
      window.actions[action]().catch(() => {})
    }, name)
    const actual = await waitForEvents('recorded', expected.length)
    // Chrome reports the two ends of what a service worker passes on in either
    // order
    if (scenario.via === 'service-worker') {
      const isFromWorker = ([, details]) =>
        Number(details.response?._fetchedViaServiceWorker ?? false)
      actual.sort((a, b) => isFromWorker(a) - isFromWorker(b))
    }

    assert.deepEqual(normalise(actual, server.url), normalise(expected, ORIGIN))
  })
}

test('the panel has one row for each request, live or loaded later', async () => {
  const isShown = ([name]) => !['NotGraphql', 'Pending'].includes(name)
  const names = Object.entries(scenarios).filter(isShown)
  // Forgets the requests of the tests above
  await page.reload()
  await page.evaluate(() => window.ready)
  // One at a time, to have them in order
  for (const [name] of names) {
    await page.evaluate(
      (action) => window.actions[action]().catch(() => {}),
      name
    )
  }
  // Only the rows in view are drawn, so this looks at both ends of the list
  const getRows = async () => {
    await panel.waitForFunction(
      (count) =>
        document.querySelector('[role="grid"]')?.ariaRowCount === count &&
        !document.body.textContent.includes('(pending)'),
      { timeout: 5_000 },
      String(names.length + 1)
    )
    const rows = new Map()
    for (const top of [0, 100_000]) {
      const visible = await panel.evaluate(async (scrollTop) => {
        document
          .querySelector('[data-testid="table-scroll"]')
          .scrollTo({ top: scrollTop })
        await new Promise((resolve) => setTimeout(resolve, 200))
        const getText = (row, column) =>
          row.querySelector(`[data-testid="column-${column}"]`).textContent
        return [...document.querySelectorAll('[aria-rowindex]')].map((row) => [
          row.ariaRowIndex,
          `${getText(row, 'operation')} ${getText(row, 'status')}`,
        ])
      }, top)
      visible.forEach(([index, text]) => rows.set(index, text))
    }
    return [...rows.values()]
  }
  const live = await getRows()

  const statuses = names.map(([, { response }]) =>
    response === 'fails' ? '(failed)' : String(response.status ?? 200)
  )
  assert.deepEqual(
    live.map((row) => row.split(' ').at(-1)),
    statuses
  )

  await panel.evaluate(() => location.reload())
  const loaded = await getRows()
  // What a service worker answers is live only once finished, so it can be
  // listed after a request that started later
  assert.deepEqual(loaded.toSorted(), live.toSorted())
})

const conversations = [
  ...Object.keys(sockets).map((name) => [name, toSocketEvents(name)]),
  ...Object.keys(eventSources).map((name) => [
    `EventSource${name}`,
    toEventSourceEvents(name),
  ]),
]

for (const [name, expected] of conversations) {
  test(`the fake reports the same as Chrome: ${name}`, async () => {
    await panel.evaluate(async (methods) => {
      const { tabId } = chrome.devtools.inspectedWindow
      const target = { tabId }
      window.debuggerEvents = []
      window.listener = (source, method, params) => {
        if (source.tabId === tabId && methods.includes(method)) {
          window.debuggerEvents.push([method, params])
        }
      }
      chrome.debugger.onEvent.addListener(window.listener)
      await chrome.debugger.attach(target, '1.3')
      await chrome.debugger.sendCommand(target, 'Network.enable')
    }, Object.keys(describeDebugger))

    await page.evaluate((action) => window.actions[action](), name)
    const actual = await waitForEvents('debuggerEvents', expected.length)
    await panel.evaluate(async () => {
      chrome.debugger.onEvent.removeListener(window.listener)
      await chrome.debugger.detach({
        tabId: chrome.devtools.inspectedWindow.tabId,
      })
    })

    const { host } = new URL(server.url)
    const hide = (events, address) =>
      JSON.parse(
        JSON.stringify(events.map(describeFrame)).replaceAll(address, 'HOST')
      )
    // Whether the page is served securely is not the point, nor is the
    // parameter that tells the server which conversation to hold
    const simplify = (events) =>
      events.map(([method, { url, ...details }]) => [
        method,
        {
          ...details,
          url: url?.replace(/^(ws|http)s:/, '$1:').replace(/\?socket=.*/, ''),
        },
      ])
    // The end of an event stream is a message too, which carries no data
    const messages = actual.filter(
      ([, params]) => params.eventName !== 'complete'
    )
    assert.deepEqual(
      simplify(hide(messages, host)),
      simplify(hide(expected, new URL(ORIGIN).host))
    )
  })
}
