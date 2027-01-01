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
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      // Only run inside a browser, where the tests in e2e/ cover them
      exclude: ['src/entrypoints/**', 'src/**/*.test.{ts,tsx}', 'src/env.d.ts'],
      reporter: [['text', { skipFull: true }]],
      // A little below what we have, so a change without tests fails
      thresholds: { statements: 90, branches: 85, functions: 90, lines: 90 },
    },
  },
})
