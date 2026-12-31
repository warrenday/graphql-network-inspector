/** The same extension in Firefox, which gives a panel far fewer APIs */
import assert from 'node:assert/strict'
import { after, afterEach, before, test } from 'node:test'
import { scenarios } from '../test/scenarios.ts'
import { launchFirefox } from './lib/firefox.mjs'
import { startTestServer } from './server.mjs'

let server
let browser
let panel

before(async () => {
  server = await startTestServer()
  browser = await launchFirefox()
  await browser.goto(server.url)
  await browser.openDevtools()
})

after(async () => {
  await browser?.close()
  server?.close()
})

afterEach(() => click(testId('clear-network-table')))

const waitFor = async (check, expected) => {
  const deadline = Date.now() + 15_000
  let actual
  do {
    actual = await check()
    if (JSON.stringify(actual) === JSON.stringify(expected)) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  } while (Date.now() < deadline)
  assert.deepEqual(actual, expected)
}

const send = (...names) =>
  browser.evaluate(async (list) => {
    for (const name of list) await window.actions[name]().catch(() => {})
  }, names)

const click = (selector) =>
  panel.evaluate(
    ({ document }, target) => document.querySelector(target).click(),
    selector
  )
const testId = (id) => `[data-testid="${id}"]`

const getText = () => panel.evaluate(({ document }) => document.body.innerText)

/** Only the rows in view are drawn, so this looks at both ends of the list */
const getRows = (columns = ['operation', 'status']) =>
  panel.evaluate(async (window, names) => {
    const { document } = window
    const rows = new Map()
    for (const top of [0, 100_000]) {
      document.querySelector('[data-testid="table-scroll"]').scrollTop = top
      await new Promise((resolve) => window.setTimeout(resolve, 100))
      for (const row of document.querySelectorAll('[aria-rowindex]')) {
        const cells = names.map(
          (name) =>
            row.querySelector(`[data-testid="column-${name}"]`).textContent
        )
        rows.set(row.getAttribute('aria-rowindex'), cells.join(' '))
      }
    }
    return [...rows.values()]
  }, columns)

const setInput = (id, value) =>
  panel.evaluate(
    (window, target, text) => {
      const input = window.document.querySelector(target)
      const { set } = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value'
      )
      set.call(input, text)
      input.dispatchEvent(new window.Event('input', { bubbles: true }))
    },
    testId(id),
    value
  )

test('shows requests from before the panel was opened, once', async () => {
  // Firefox starts to record a moment after the extension asks for it
  await new Promise((resolve) => setTimeout(resolve, 1_000))
  await send('GetUser')
  // Firefox reports a recent request to the panel as well as in its history
  await new Promise((resolve) => setTimeout(resolve, 2_000))
  await send('Get')
  // If one is still being received, Firefox can say for good that it failed
  await new Promise((resolve) => setTimeout(resolve, 200))

  panel = await browser.openPanel()
  await waitFor(getRows, ['QGetUser 200', 'QGet 200'])

  await click(testId('column-operation'))
  await click(testId('tab-button-response-raw'))
  await waitFor(async () => (await getText()).includes('Ann Example'), true)
})

test('shows a row for every kind of request, as in Chrome', async () => {
  const shown = Object.entries(scenarios).filter(
    // Without webRequest, nothing says that a request has started
    ([name]) => !['NotGraphql', 'Pending'].includes(name)
  )
  await send(...shown.map(([name]) => name), 'NotGraphql')

  await waitFor(
    async () => (await getRows()).map((row) => row.split(' ').at(-1)),
    shown.map(([, { response }]) =>
      response === 'fails' ? '(failed)' : String(response.status ?? 200)
    )
  )
})

test('does not offer live subscriptions', async () => {
  assert.doesNotMatch(await getText(), /Subscriptions/)
})

test('clears on reload unless preserve log is on', async () => {
  await browser.reload()
  await waitFor(getRows, [])
  await send('GetUser')
  await waitFor(getRows, ['QGetUser 200'])

  await browser.evaluate(() => {
    history.pushState({}, '', '/pushed')
    location.hash = 'hash'
  })
  await send('Get')
  await waitFor(getRows, ['QGetUser 200', 'QGet 200'])

  await click(`${testId('preserve-log-checkbox')} input`)
  await browser.reload()
  await send('Anonymous')
  await waitFor(getRows, ['QGetUser 200', 'QGet 200', 'Qviewer 200'])

  await click(`${testId('preserve-log-checkbox')} input`)
  await browser.reload()
  await waitFor(getRows, [])
})

test('shows sizes without the headers', async () => {
  await send('GetUser', 'NetworkFailure')

  const { body } = scenarios.GetUser.response
  await waitFor(
    () => getRows(['size']),
    [`${Buffer.byteLength(body)} B`, '0 B']
  )
})

test('shows the details of a request, highlighted by the worker', async () => {
  await send('GetUser')
  await waitFor(getRows, ['QGetUser 200'])

  await click(testId('column-operation'))
  await click(testId('tab-button-request'))
  await waitFor(
    () =>
      panel.evaluate(
        ({ document }) =>
          document.querySelector('.hljs-keyword')?.textContent ?? null
      ),
    'query'
  )
  await click(testId('tab-button-response-raw'))
  await waitFor(async () => (await getText()).includes('Ann Example'), true)
})

test('stays usable with a large response, of which Firefox leaves out the end', async () => {
  await send('Large')
  await waitFor(getRows, ['QLarge 200'])
  await click(testId('column-operation'))

  // Both still pass once Firefox hands over all of it
  await click(testId('tab-button-response'))
  await waitFor(
    async () => /left out its end|users/.test(await getText()),
    true
  )

  const startedAt = Date.now()
  await click(testId('tab-button-response-raw'))
  await waitFor(
    () =>
      panel.evaluate(({ document }) =>
        Boolean(
          document.querySelector('.hljs-attr') ||
          document.body.innerText.includes('Show anyway')
        )
      ),
    true
  )
  // It used to freeze for more than ten seconds
  assert.ok(Date.now() - startedAt < 4_000)
})

test('copies to the clipboard', async () => {
  await send('GetUser')
  await waitFor(getRows, ['QGetUser 200'])
  await click(testId('column-operation'))
  await click(testId('tab-button-response-raw'))

  // The clipboard belongs to the whole machine, so stop the text on its way
  await panel.evaluate((window) => {
    const { navigator } = window.wrappedJSObject
    navigator.clipboard.writeText = Cu.exportFunction((text) => {
      window.copied = text
      return window.wrappedJSObject.Promise.resolve()
    }, window)
  })
  await click(testId('copy-button'))

  await waitFor(async () => (await getText()).includes('Copied!'), true)
  assert.match(await panel.evaluate(({ copied }) => copied), /Ann Example/)
})

test('shares a request with graphdev.app', async () => {
  await browser.answerForSite('https://www.graphdev.app')
  await send('GetUser')
  await waitFor(getRows, ['QGetUser 200'])
  await click(testId('column-operation'))
  await panel.evaluate(({ document }) =>
    [...document.querySelectorAll('button')]
      .find((button) => button.textContent === 'Export / Share')
      .click()
  )

  const payload = await browser.evaluateInNewTab(async () => {
    for (let attempt = 0; attempt < 100; attempt++) {
      const element = document.querySelector('#graphDev__draftPayload')
      if (element) return element.textContent
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    throw new Error(`Nothing was shared with ${location.href}`)
  })
  const { request, response } = JSON.parse(payload)
  assert.equal(request.body[0].operationName, 'GetUser')
  assert.equal(response.body.data.node.name, 'Ann Example')
})

test('follows the theme of the devtools', async () => {
  const isDark = () =>
    panel.evaluate(({ document }) =>
      document.documentElement.classList.contains('dark')
    )

  await browser.setDevtoolsTheme('light')
  await waitFor(isDark, false)
  await browser.setDevtoolsTheme('dark')
  await waitFor(isDark, true)
})

test('searches for a bracket', async () => {
  await send('GetUser')
  await waitFor(getRows, ['QGetUser 200'])

  await click(testId('search-button'))
  await waitFor(
    () =>
      panel.evaluate(({ document }) =>
        Boolean(document.querySelector('[data-testid="search-input"]'))
      ),
    true
  )
  await setInput('search-input', '[')

  await waitFor(
    () =>
      panel.evaluate(({ document }) =>
        Boolean(document.querySelector('[data-testid="search-results-0"]'))
      ),
    true
  )
})
