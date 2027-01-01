# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A Manifest V3 browser extension (Chrome and Firefox) that adds a "GraphQL Network" devtools panel. React 19, TypeScript and Tailwind, built with WXT (Vite).

## Commands

Uses Node 24 and pnpm. If `pnpm` is not on the PATH, use `corepack pnpm`.

```bash
pnpm dev              # dev server with hot reload; load .output/chrome-mv3-dev as an unpacked extension
pnpm check-types
pnpm lint
pnpm test             # all unit tests, once
pnpm test src/helpers/networkHelpers.test.ts   # single file
pnpm test -t "parses a single SSE event"       # by test name
pnpm build            # .output/chrome-mv3 (build:firefox for .output/firefox-mv3)
pnpm test:e2e         # drives the built extension in the devtools of a pinned Chrome
pnpm test:visual      # compares the build's screenshots with a baseline saved by --save
pnpm zip              # store zips for both browsers, plus the source zip Mozilla asks for
```

CI runs all of these except `test:visual` on every PR.

`mock-server/` is a separate npm project (Next.js) that serves GraphQL over HTTP, WebSocket and SSE for manual testing: `cd mock-server && npm install && npm run dev`.

## Architecture

### Chrome API access

Always get `chrome` from `chromeProvider()` (`src/services/chromeProvider.ts`), never the global. Outside a devtools panel it returns `src/mocks/mock-chrome.ts`, which is what lets the app run in a normal browser tab and in unit tests. Using a new Chrome API means adding it to the mock too. In the browser tab, pressing `1` replays the mock requests.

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

`useShareMessage` opens `WXT_SHARE_TARGET_URL/draft?sessionId=…`. On that page `src/entrypoints/share.content.ts` messages the extension, gets the request payload back and inserts it into the DOM. Its `matches` comes from the same variable, which is set in `.env.development` and `.env.production`.

### Entry points and manifest

WXT builds each file in `src/entrypoints/`. The manifest is generated from `wxt.config.ts` with small differences for Firefox. Adding a permission there prompts every existing user to approve it.

`highlight-worker.ts` is built as its own script because a worker served by the dev server freezes the devtools panel. Outside the extension, `useHighlight` works on the main thread.

## Testing

- Render components with `render` from `src/test-utils.tsx`, which adds the required context providers.

## Conventions

- `@/` is an alias for `src/`. WXT sets it for builds; `tsconfig.json` and `vitest.config.mts` repeat it.
- Prettier: no semicolons, single quotes, ES5 trailing commas. Many older files still use double quotes.
- UI changes must work in both dark and light mode (Tailwind `dark:` classes, see `useTheme.ts`). The PR template asks for a screenshot of each.
- Join class names with `cn()` (`src/helpers/cn.ts`), with classes from props last. Tailwind is configured in `src/index.css`, where `gray` is Tailwind's neutral and `yellow` its amber.
