# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A Manifest V3 browser extension (Chrome and Firefox) that adds a "GraphQL Network" devtools panel. React 17, TypeScript 4 and Tailwind, built with CRA through craco.

## Commands

Uses Yarn 1 (`packageManager: yarn@1.22.22`). If `yarn` is not on the PATH, use `corepack yarn`.

```bash
yarn start            # dev server; also writes to build/, which can be loaded as an unpacked extension
yarn check-types
yarn lint
CI=true yarn test     # all tests, once (without CI=true, jest starts in watch mode)
CI=true yarn test src/helpers/networkHelpers.test.ts   # single file
CI=true yarn test -t "parses a single SSE event"       # by test name
yarn build && yarn test:e2e      # loads build/ in a pinned Chrome and drives the real devtools panel
yarn build && yarn test:visual   # compares screenshots with a baseline saved by --save
yarn bundle           # build-chrome.zip and build-firefox.zip
```

CI runs `check-types`, `lint` and `test` on every push and PR.

`yarn lint` only covers files exactly one directory below `src/` (e.g. `src/hooks/foo.ts`), because the shell expands the unquoted `**`. To lint everything: `npx eslint --max-warnings=0 'src/**/*.{ts,tsx}' 'public/**/*.js'`.

After `yarn start`, extension changes often need devtools closed and reopened.

`mock-server/` is a separate npm project (Next.js) that serves GraphQL over HTTP, WebSocket and SSE for manual testing: `cd mock-server && npm install && npm run dev`.

## Architecture

### Chrome API access

Always get `chrome` from `chromeProvider()` (`src/services/chromeProvider.ts`), never the global. Outside a devtools panel it returns `src/mocks/mock-chrome.ts`, which is what lets the app run in a normal browser tab and in jest. Using a new Chrome API means adding it to the mock too. In the browser tab, pressing `1` replays the mock requests.

### Two independent capture pipelines

`src/containers/Main` runs both and passes their results to `NetworkPanel` and `SearchPanel`.

**HTTP requests: `useNetworkMonitor`.** No single Chrome API gives everything, so each request is assembled from several events:

1. `webRequest.onBeforeRequest` creates an incomplete entry (URL, method, raw body).
2. `webRequest.onBeforeSendHeaders` supplies the headers, which are needed to decode compressed or multipart bodies. The body is parsed as GraphQL here.
3. `devtools.network.onRequestFinished` supplies the status, timing and response body. Until it arrives the request shows as pending.

There is no shared ID between the `webRequest` and `devtools.network` events, so `matchWebAndNetworkRequest` pairs them by method, URL and body. `native.networkRequest` being set means the devtools data has arrived.

Non-GraphQL requests are not removed from state. They never get a complete `request`, and `isRequestComplete` filters them out of the hook's return value. Requests made before the panel opened are loaded through `getHAR`.

The event handlers are async, so they read current state through the getter from `useLatestState` rather than from the closure.

**Subscriptions: `useGraphqlSubscriptions`.** Attaches `chrome.debugger` to the tab and listens to DevTools Protocol `Network.*` events, with separate WebSocket and SSE listeners writing to one shared connection map. It only attaches when the subscription operation filter is on. That filter is off by default.

SSE therefore appears in both pipelines: `useSSEListener` handles live `EventSource` messages, while `parseSSEResponse` in `networkHelpers.ts` handles finished `text/event-stream` responses to ordinary HTTP requests.

### Batching and incremental responses

- `request.body` is always an array, to support query batching. `request.primaryOperation` is the first operation.
- For `@defer`/`@stream` (multipart/mixed) and SSE responses, `response.chunks` holds every part and `response.body` holds only the first. Merging lives in `incrementalResponseHelpers.ts`.

### Settings

User settings and operation filters persist to `chrome.storage.local` through `userSettingsService` and `operationFiltersService`.

### Share / export

`useShareMessage` opens `REACT_APP_SHARE_TARGET_URL/draft?sessionId=…`. On that page `public/contentScript_export.js` messages the extension, gets the request payload back and inserts it into the DOM. The build sets the content script's `matches` from the same variable.

### Manifest

`public/manifest.json` is the dev manifest. The `scripts/set-*.js` scripts rewrite the copy in `build/`: version (from `package.json`), name, content script URL, and the Chrome or Firefox specific `background` key.

## Testing

- Render components with `render` from `src/test-utils.tsx`, which adds the required context providers.
- Tests that render code views must mock `@/hooks/useHighlight`, as existing tests do. It uses a web worker through `import.meta.url`.

## Conventions

- `@/` is an alias for `src/`. It is configured separately in `craco.config.js`, `tsconfig.base.json` and the `jest` key of `package.json`.
- Prettier: no semicolons, single quotes, ES5 trailing commas. Many older files still use double quotes.
- UI changes must work in both dark and light mode (Tailwind `dark:` classes, see `useTheme.ts`). The PR template asks for a screenshot of each.
