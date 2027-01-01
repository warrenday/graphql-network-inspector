import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'wxt'
import { version } from './package.json'

// The oldest versions Tailwind 4 supports
const MIN_CHROME_VERSION = '111'
const MIN_FIREFOX_VERSION = '128.0'

const FIREFOX_ID = 'warrenjday@graphqlnetworkinspector.com'

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  imports: false,
  manifestVersion: 3,
  targetBrowsers: ['chrome', 'firefox'],
  // Load .output/ yourself, into a browser profile that keeps your settings
  webExt: { disabled: true },
  dev: { server: { port: 3100 } },
  zip: {
    // Mozilla rebuilds the extension from the source zip, so it needs the env
    // files, which are left out by default
    dotSources: true,
    excludeSources: [
      '.env*.local',
      '.*/**',
      'docs/**',
      'e2e/**',
      'mock-server/**',
    ],
  },
  vite: () => ({
    plugins: [tailwindcss()],
    define: { __APP_VERSION__: JSON.stringify(version) },
  }),
  manifest: ({ browser, mode }) => {
    if (!import.meta.env.WXT_SHARE_TARGET_URL) {
      throw new Error(`WXT_SHARE_TARGET_URL is missing from .env.${mode}`)
    }

    const isFirefox = browser === 'firefox'
    return {
      name:
        mode === 'production'
          ? 'GraphQL Network Inspector'
          : 'GraphQL Network Inspector (Dev Build)',
      description: 'Simple and clean network inspector for GraphQL',
      icons: { 128: 'icon.png' },
      // Firefox has no debugger API
      permissions: isFirefox
        ? ['webRequest', 'storage']
        : ['webRequest', 'storage', 'debugger'],
      host_permissions: ['<all_urls>'],
      ...(isFirefox
        ? {
            browser_specific_settings: {
              gecko: {
                id: FIREFOX_ID,
                strict_min_version: MIN_FIREFOX_VERSION,
              },
            },
          }
        : { minimum_chrome_version: MIN_CHROME_VERSION }),
    }
  },
})
