import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { getInstalledFake, installFakeChrome } from './fakeChrome'

// jsdom has no layout, so nothing ever resizes or scrolls
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.HTMLElement.prototype.scrollIntoView = function () {}
window.HTMLElement.prototype.scrollTo = function () {}
// Long lists only draw the rows that fit
Object.defineProperty(window.HTMLElement.prototype, 'clientHeight', {
  configurable: true,
  get: () => 1000,
})

let messages: unknown[][]

beforeEach(() => {
  // Tests that need a certain history or settings install their own
  installFakeChrome()

  // A test that expects an error replaces this with its own mock
  messages = []
  for (const method of ['error', 'warn'] as const) {
    vi.spyOn(console, method).mockImplementation((...args) => {
      // Settings and highlighting may finish loading after a test is done
      if (String(args[0]).includes('not wrapped in act')) return
      messages.push(args)
    })
  }
})

afterEach(() => {
  cleanup()
  expect(messages, 'unexpected console errors or warnings').toEqual([])
  expect(getInstalledFake()?.countListeners(), 'listeners left behind').toBe(0)
})
