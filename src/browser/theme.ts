import { chromeProvider } from './chromeProvider'

/** Look like the devtools around us, also when their theme changes */
export const followDevtoolsTheme = () => {
  const { panels } = chromeProvider().devtools
  const apply = (theme: string) =>
    document.documentElement.classList.toggle('dark', theme === 'dark')

  apply(panels.themeName)
  panels.setThemeChangeHandler?.(apply)
  // The same in Firefox
  panels.onThemeChanged?.addListener(apply)
}
