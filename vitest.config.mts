import path from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify('0.0.0') },
  resolve: {
    alias: {
      '@test': path.resolve(import.meta.dirname, 'test'),
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
    env: { WXT_SHARE_TARGET_URL: 'https://share.example.com' },
    setupFiles: ['test/setup.ts'],
  },
})
