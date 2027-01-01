import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig(
  // mock-server is a separate project, prototypes are throwaway research
  globalIgnores(['.output', '.wxt', 'mock-server', 'docs']),
  js.configs.recommended,
  {
    files: ['**/*.mjs', '*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    // These scripts also run code inside the browser
    files: ['e2e/**/*.mjs'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.webextensions },
    },
  },
  {
    // Runs inside Firefox itself, to open its devtools
    files: ['e2e/lib/firefox.mjs', 'e2e/firefox.test.mjs'],
    languageOptions: {
      globals: {
        Cc: 'readonly',
        ChromeUtils: 'readonly',
        Ci: 'readonly',
        Cu: 'readonly',
        Services: 'readonly',
      },
    },
  },
  {
    files: ['**/*.{ts,tsx,mts}'],
    extends: [tseslint.configs.base, tseslint.configs.eslintRecommended],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          caughtErrors: 'none',
          ignoreRestSiblings: true,
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'interface', format: ['PascalCase'], prefix: ['I'] },
      ],
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/entrypoints/panel/main.tsx', 'src/env.d.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['../*'], message: 'Use @/ instead.' }] },
      ],
    },
  },
  {
    // The names and types here are not ours to choose
    files: ['src/env.d.ts', 'src/graphql/incremental.test.ts', 'test/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/naming-convention': 'off',
    },
  },
  {
    // Only these files know about the browser's extension APIs
    files: ['src/**/*.{ts,tsx}'],
    ignores: [
      'src/browser/**',
      'src/capture/platform/**',
      'src/entrypoints/**',
    ],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'chrome', message: 'Go through src/browser or src/capture.' },
      ],
    },
  }
)
