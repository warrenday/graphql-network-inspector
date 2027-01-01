# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A Manifest V3 browser extension (Chrome and Firefox) that adds a "GraphQL Network" devtools panel. React 19, TypeScript and Tailwind, built with WXT (Vite).

## Commands

Uses Node 24 and pnpm. If `pnpm` is not on the PATH, use `corepack pnpm`.

```bash
pnpm dev              # dev server with hot reload; load .output/chrome-mv3-dev as an unpacked extension
pnpm check-types
pnpm lint
pnpm format           # CI fails on unformatted files
pnpm test             # all unit tests, once
pnpm test src/graphql/sse.test.ts   # single file
pnpm test -t "parses a single SSE event"       # by test name
pnpm test:coverage    # all unit tests, and fails below the minimums in vitest.config.mts
pnpm build            # .output/chrome-mv3 (build:firefox for .output/firefox-mv3)
pnpm test:e2e         # drives both builds (build and build:firefox first) in pinned browsers
pnpm test:visual      # compares the build's screenshots with a baseline saved by --save
pnpm test:server      # page on :3200 with a button for each test scenario
pnpm zip              # store zips for both browsers, plus the source zip Mozilla asks for
```

CI runs the checks, except `test:visual`, on every PR.

`mock-server/` is a separate npm project (Next.js) that serves GraphQL over HTTP, WebSocket and SSE for manual testing: `cd mock-server && npm install && npm run dev`.

## Architecture

### Folders

- `app/` puts the panel together. `Main.tsx` connects capture to the screens.
- `capture/` turns browser events into requests and subscriptions. No React outside its two `use…` hooks.
- `graphql/` understands bodies, multipart, SSE, errors and incremental delivery.
- `browser/` wraps the other extension APIs: storage, messages, theme.
- `features/` has the screens: `network`, `search`, `toolbar`, `share`, `settings`.
- `components/`, `hooks/` and `lib/` are for anything reusable.

### Chrome API access

Only `browser/`, `capture/platform/` and `entrypoints/` may use the extension APIs. Lint stops the global `chrome` anywhere else. Get it from `chromeProvider()` (`src/browser/chromeProvider.ts`), which throws when the page is not a devtools panel. The dev server and the tests install `test/fakeChrome.ts` first, so using a new Chrome API means adding it there too. In a normal browser tab, pressing `1` sends the fake requests again and `2` opens a subscription.

### Capture

`createCapturePlatform()` describes what the browser offers as plain data (`ICapturePlatform`). `requests` or `connections` is `null` where the browser has no such API, so check for that and never for a browser name. The two stores are built on it and know nothing about Chrome or React.

**HTTP requests: `requestStore.ts`.** No single API gives everything, so each row is assembled from three events:

1. `requests.onStarted` (`webRequest`) gives the URL, method and raw body.
2. `requests.onHeaders` gives the headers, which are needed to decode compressed or multipart bodies. The body is parsed as GraphQL here, and the row appears as pending.
3. `responses` (`devtools.network`) gives the status, timing and response body.

The first two share an ID, but the third has none, so it is paired by method, URL and operations text, then by the nearest start time. Some requests have no usable start (service workers, `fetch(new Request())`, history), so the third event can also make a row alone. A service worker that passes a request on causes two of them, in either order, which are joined. A request that is not GraphQL is forgotten as soon as that is known, along with its body. Requests made before the panel opened come from `getHistory`.

**Navigation: `platform/navigation.ts`.** `onNavigated` also fires for `pushState`, so the page is asked for its `performance.timeOrigin`. The log is cleared of what started before the new document, as the event can arrive after its first requests.

**Subscriptions: `subscriptionStore.ts`.** Uses `chrome.debugger` for WebSocket, `EventSource` and streamed `fetch` messages. There is a row for each subscription, not for each connection. It only attaches when the subscription operation filter is on, because the browser then shows a debugging banner. That filter is off by default.

SSE therefore appears in both: `connections` for live messages, and `requestStore` for finished `text/event-stream` responses. `withoutStreams` (`features/network/tableRows.ts`) hides the second while the first is listed.

**Firefox** gives a panel no `webRequest` and no `debugger`, so `requests` and `connections` are `null` there. Rows come from finished requests alone, and there are no live subscriptions. It passes on only part of a response over about 1 MB. `background.ts` relays the share page's message, as Firefox does not deliver it to a panel.

### Batching and incremental responses

- `request.body` is always an array, to support query batching. `request.primaryOperation` is the first operation.
- `response.body` is always the full text as received. For `@defer`/`@stream` and SSE, `response.stream` holds the separate parts, and `getResponseData()` returns the merged result.

### Settings

`useStoredSetting` keeps an object in `chrome.storage.local`. User settings and operation filters both use it.

### Share / export

`useShareMessage` opens `WXT_SHARE_TARGET_URL/draft?sessionId=…`. On that page `src/entrypoints/share.content.ts` messages the extension, gets the request payload back and inserts it into the DOM. Its `matches` comes from the same variable, which is set in `.env.development` and `.env.production`.

### Entry points and manifest

WXT builds each file in `src/entrypoints/`. The manifest is generated from `wxt.config.ts` with small differences for Firefox. Adding a permission there prompts every existing user to approve it.

`highlight-worker.ts` is built as its own script because a worker served by the dev server freezes the devtools panel. Outside the extension, `useHighlight` works on the main thread.

## Testing

Everything shared by the tests lives in `test/` and never ships:

- `scenarios.ts` describes each kind of request once, as it appears on the wire. Unit tests, screenshots, the dev tab and the test server all use it. A new case starts here.
- `browserEvents.ts` turns a scenario into what Chrome's APIs report. `e2e/scenarios.test.mjs` compares that with a real Chrome, so change it only to match what Chrome does.
- `e2e/firefox.test.mjs` runs in a real Firefox. `FIREFOX_CHANNEL=beta` tries another version.
- `fakeChrome.ts` is a stand-in for `chrome` with controls such as `start('GetUser').finish()` and `navigate()`. Each test gets a new one. Call `installFakeChrome({ history, storage })` for a certain starting point, or with `isLimited` for Firefox.
- `requests.ts` has `aCompleteRequest()`, for components that take a finished request.
- `render.tsx` renders with the app's context providers.

These files are also run directly by Node, so they need `.ts` in imports of each other and no syntax that has to be compiled.

A test fails on any unexpected `console.error` or `console.warn`, and on listeners left behind. A known bug gets `it.fails` with the phase or issue that will fix it.

## Conventions

- `@/` is an alias for `src/`. WXT sets it for builds; `tsconfig.json` and `vitest.config.mts` repeat it.
- Import with `./` inside a folder and `@/` across folders. Lint rejects `../`.
- Named exports, and interfaces start with `I`.
- UI changes must work in both dark and light mode, and from 400px wide. The PR template asks for a screenshot of each mode.
- `src/index.css` lists every colour, text size and corner, once per theme (`bg-surface-raised`, `text-fg-muted`, `text-small`). Tailwind's own are switched off, so `bg-gray-500` does nothing. The spacing step is 2.5px: `h-12` is 30px.
- Join class names with `cn()` (`src/lib/cn.ts`), with classes from props last.
- Lay out by the width of the container (`@min-[460px]:`, `useIsNarrow`), not of the window, because panes can be resized.
- Icon buttons need a `label`. Say why something is empty with `EmptyState`.
- The request table only draws the rows in view, so tests cannot count rows in a long list.
