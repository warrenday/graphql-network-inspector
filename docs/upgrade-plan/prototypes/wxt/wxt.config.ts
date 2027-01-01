import { defineConfig } from 'wxt'
import pkg from './package.json'
export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  imports: false,
  targetBrowsers: ['chrome', 'firefox'],
  webExt: { disabled: true },
  manifestVersion: 3,
  dev: { server: { port: 3977, strictPort: true } as any },
  vite: () => ({ define: { __APP_VERSION__: JSON.stringify(pkg.version) } }),
  manifest: ({ browser, command }) => ({
    name: command === 'serve' ? 'GraphQL Network Inspector (Dev Build)' : 'GraphQL Network Inspector',
    description: 'Simple and clean network inspector for GraphQL',
    icons: { 128: '/icon.png' },
    permissions: browser === 'firefox' ? ['webRequest', 'storage'] : ['webRequest', 'storage', 'debugger'],
    host_permissions: ['<all_urls>'],
    ...(browser === 'firefox' && { browser_specific_settings: { gecko: { id: 'warrenjday@graphqlnetworkinspector.com' } } }),
  }),
})
