import { chromeProvider } from './chromeProvider'

/** The theme of the devtools. The panel reloads when it changes */
export const isDarkTheme = () =>
  chromeProvider().devtools.panels.themeName === 'dark'
