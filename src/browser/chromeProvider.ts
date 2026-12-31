type Listenable<T> = Pick<T, Extract<keyof T, 'addListener' | 'removeListener'>>

type Network = typeof chrome.devtools.network
type WebRequest = typeof chrome.webRequest
type Debugger = typeof chrome.debugger

/**
 * The parts of chrome the app uses. The fake in test/fakeChrome.ts has the same
 * type, so using something new fails to compile until the fake supports it.
 */
export interface IChromeApi {
  devtools: {
    inspectedWindow: Pick<
      typeof chrome.devtools.inspectedWindow,
      'tabId' | 'eval'
    >
    panels: Pick<typeof chrome.devtools.panels, 'themeName'> & {
      /** Only in Chrome */
      setThemeChangeHandler?: typeof chrome.devtools.panels.setThemeChangeHandler
      /** Only in Firefox */
      onThemeChanged?: { addListener(callback: (theme: string) => void): void }
    }
    network: Pick<Network, 'getHAR'> & {
      onRequestFinished: Listenable<Network['onRequestFinished']>
      onNavigated: Listenable<Network['onNavigated']>
    }
  }
  webRequest: {
    onBeforeRequest: Listenable<WebRequest['onBeforeRequest']>
    onBeforeSendHeaders: Listenable<WebRequest['onBeforeSendHeaders']>
  }
  runtime: Pick<typeof chrome.runtime, 'getPlatformInfo' | 'lastError'> & {
    onMessage: Listenable<typeof chrome.runtime.onMessage>
  }
  storage: { local: Pick<typeof chrome.storage.local, 'get' | 'set'> }
  debugger: Pick<Debugger, 'attach' | 'detach' | 'sendCommand'> & {
    onEvent: Listenable<Debugger['onEvent']>
    onDetach: Listenable<Debugger['onDetach']>
  }
}

export const chromeProvider = (): IChromeApi => {
  if (!globalThis.chrome?.devtools) {
    throw new Error('This page only works as a panel in the browser devtools')
  }
  return globalThis.chrome
}
