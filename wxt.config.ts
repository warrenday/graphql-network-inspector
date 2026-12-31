import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'wxt'
import { version } from './package.json'

// The oldest version Tailwind 4 supports
const MIN_CHROME_VERSION = '111'
// The oldest version Mozilla supports. Export does not work in 140
const MIN_FIREFOX_VERSION = '153.0'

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
      // Firefox gives a panel neither webRequest nor debugger, so it is not
      // asked for access to every site either
      ...(isFirefox
        ? {
            permissions: ['storage'],
            browser_specific_settings: {
              gecko: {
                id: FIREFOX_ID,
                strict_min_version: MIN_FIREFOX_VERSION,
              },
            },
          }
        : {
            permissions: ['webRequest', 'storage', 'debugger'],
            host_permissions: ['<all_urls>'],
            minimum_chrome_version: MIN_CHROME_VERSION,
          }),
    }
  },
})
