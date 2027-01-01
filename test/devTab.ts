/**
 * Lets the panel run in an ordinary tab during development. Loaded only by the
 * dev server.
 *
 * Press 1 to send every request again, or 2 for a subscription. Add
 * ?theme=light to the address for light mode.
 */
import { installFakeChrome } from './fakeChrome.ts'
import { displayScenarios } from './scenarios.ts'

const isLight = new URLSearchParams(location.search).get('theme') === 'light'

const fake = installFakeChrome({
  theme: isLight ? 'default' : 'dark',
  history: displayScenarios,
})

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

window.addEventListener('keydown', async (event) => {
  if (event.target instanceof HTMLInputElement) return
  if (event.key === '2') fake.openSocket('Ticks')
  if (event.key !== '1') return
  for (const name of displayScenarios) {
    const { finish } = fake.start(name)
    await wait(200)
    finish()
  }
})
