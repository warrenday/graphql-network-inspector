# Code quality audit

Source: clean clone of master (`0017c85`). All non-test files in `src/`, `public/*.js`, `public/devtools/` and `scripts/` were read.
Live runs used Chrome for Testing 159 with the production build in `scratchpad/ext-chrome`. Scripts are in `scratchpad/scan-code/`.

Evidence tags: **[live]** reproduced in Chrome 159. **[jest]** reproduced with a unit probe. **[read]** follows directly from the code. **[suspect]** plausible, not proven.

Sizes: S = under half a day of focused human work, M = about a day or two, L = more than that.

## 1. Memory leak

### 1.1 Cause (proven)

`Table/index.tsx:81` calls `cell.render("Cell")`. In react-table 7.7 that is `<Cell {...wholeTableInstance} />` (`react-table/src/publicUtils.js:199-214`), so every cell's props contain the whole table instance, including `initialRows`, a new array of every row built on each render (`useTable.js:209-215`).

React 17 only refreshes the props it stores on a DOM node when an attribute of that node changes. The `<tr>` never changes after mounting (`Table/index.tsx:65-74`), so its DOM node keeps the props from its first render, and through them a snapshot of all the rows that existed then. Row 1 holds 1 row object, row 600 holds 600. Total held is N²/2 rows, at roughly 2 KB each.

The heap snapshot shows this path: `<tr>.__reactProps.children[i].props.children.props.initialRows[j].cells`. After 200 requests it held 19,900 stale rows, which is exactly 200×199/2.

| Run (heap after forced GC) | 200 | 400 | 600 requests | After Clear | Clear, then 3 more requests |
|---|---|---|---|---|---|
| Current build, 100 KB responses | 70 | 202 | **403 MB** | 403 MB | 9 MB |
| Current build, 16-byte responses | 50 | 162 | **343 MB** | 343 MB | not run |
| Patched, 100 KB responses | 33 | 57 | **82 MB** | 82 MB | 9 MB |
| Patched, 16-byte responses | 13 | 17 | **22 MB** | 22 MB | 9 MB |

"Patched" is the same bundle with one expression changed: `cell.render("Cell")` to `cell.value`. The response bodies account for only 60 MB of the 403.

### 1.2 Why Clear appears to free nothing (proven)

The old tree survives as React 17's previous fiber tree, reachable from the `setRequests` function bound to `Main`'s fiber (`lastEffect` / `alternate`). The next state update frees it: heap fell from 403 MB to 9 MB after 3 new requests. So this is delayed release, not an unbounded leak across Clears. React 18 detaches deleted fibers more thoroughly, so it may fix this part **[suspect, not tested]**. Do not add a workaround for it; re-measure after the React upgrade.

### 1.3 Second retention: non-GraphQL request bodies (proven)

`useNetworkMonitor.ts:177-196` stores every request in state, with its raw upload bytes. Non-GraphQL ones are only hidden at line 465, never dropped. 100 non-GraphQL POSTs of 1 MB kept 102 MB of ArrayBuffers alive with zero rows on screen. This memory is outside the JS heap figure above. Clear (plus one update) frees it.

### 1.4 Candidates checked

| Candidate | Verdict |
|---|---|
| react-table | The cause |
| Non-GraphQL requests in state | Real, separate, linear |
| `native.networkRequest` | Not significant. 600 requests cost 22 MB in total once patched, including this |
| `useLatestState` | Holds only the latest array |
| Listeners | Removed correctly |
| react-virtual | Only used by the tracing tab |
| `graphql-tag` cache | Never evicts: one parsed document per distinct query, for the panel's life. Small, but unbounded **[read]** |
| Console logging | Each non-GraphQL GET logs an Error (bug 9). Retention when the panel's own console is open **[suspect]** |

### 1.5 Fix

1. Now: render `cell.value` in `Table` (every accessor already returns an element). One line.
2. Then: remove react-table. Nothing beyond columns × rows is used: no sorting, filtering, paging or resizing. A typed table is about 40 lines. Migrating to TanStack Table v8 would keep a dependency for no feature.
3. Regression test: a live check that 600 small requests stay under about 40 MB after GC.

## 2. Bugs

Ordered by user impact.

| # | Where | Problem | Evidence | Fix | Risk | Size |
|---|---|---|---|---|---|---|
| 1 | `components/Table/index.tsx:81` | Quadratic memory, section 1 | live | `cell.value`, then drop react-table | Low | S |
| 2 | `hooks/useNetworkMonitor.ts:301-306` | A finished request with no recorded start is dropped: ky (#197), service workers (#138/#176), anything in flight when the panel opened | live | Section 3 | Medium | L |
| 3 | `hooks/useLatestState.ts:18-30` | The ref is updated inside the state updater. When updates are batched, `onBeforeSendHeaders` cannot find its request and drops it. Harmless on React 17 today, **loses requests on React 18+** | jest; also measured in `deps.md` 1.1 | Fix before the React upgrade, later replaced by the store (R7) | Low | S |
| 4 | `useNetworkMonitor.ts:337-406` | HAR load: (a) `filter` uses an async predicate, so it is always true and `getContent` runs for every entry (3 of 3, with 1 GraphQL); (b) `setRequests(validResults)` replaces the list, so a request captured meanwhile disappears; (c) `encoding` is ignored | a, b jest; c read | Classify first, then merge by section 3.4 | Low | S |
| 5 | `NetworkDetails/ResponseRawView.tsx:26` | A response that is a JSON string (`"Unauthorized"`) **crashes the whole panel** when Raw opens: `Cannot use 'in' operator` | live | Only strip `extensions` from plain objects | Low | S |
| 6 | `ResponseRawView.tsx:21-24` | Raw shows nothing for a non-JSON body, such as an HTML 502. The body is most useful there | live | Fall back to the original text | Low | S |
| 7 | `useNetworkMonitor.ts:184-196, 262-273, 310` | Redirects reuse `requestId`, so a 307 gives two rows with the same id, both showing 307. The final 200 is never shown | live | Id per hop, `requestId:hop` | Low | S |
| 8 | `useGraphqlSubscriptions.ts:131-134` | Clear forgets open connections, so a live socket never shows another message until it reconnects | live | Empty `messages`, keep open connections | Low | S |
| 9 | `helpers/networkHelpers.ts:378-386` | `return promise` inside `try` in an async function does not catch rejections. Each plain non-GraphQL GET causes an uncaught rejection and a `console.error` (5 GETs, 10 log entries) | live | `return await`, and return `undefined` for "not GraphQL" instead of throwing | Low | S |
| 10 | `helpers/getStatusColor.ts:1-13` | Exact lookup of 200/300/400/500 only. 201 and 204 are red, 304 is red | live (201) | Colour by status class | Low | S |
| 11 | `WebSocketNetworkDetails/MessageView.tsx:21` | `time` is already in ms (`Date.now()`) but is multiplied by 1000. Shown times are wrong (05:06 at 19:20) | live | Remove `* 1000` | Low | S |
| 12 | `helpers/graphqlHelpers.ts:167-172` | Errors in batched (array) responses are ignored, so no red badge | jest | Flatten errors over the array | Low | S |
| 13 | `networkHelpers.ts:60-77` | Any GET with a dot anywhere in the path is skipped, for example `/v1.0/graphql` | live | Remove the check; decide by GraphQL query parameters (3.2) | Low | S |
| 14 | `helpers/curlHelpers.ts:21-32, 84, 95` | (a) Single quotes in bodies or headers are not escaped, so the command breaks or runs differently in a shell; (b) `Buffer` does not exist in the panel, so binary bodies throw; (c) multipart line breaks become literal `\r\n` text inside plain quotes; (d) a pending request copies an empty string and says "Copied!" | a jest; `Buffer` undefined live; c, d read | One `shellQuote` helper, no `Buffer`, disable until available | Low | S |
| 15 | `useGraphqlSubscriptions/utils.ts:19, 62` | `'x' in data` throws for a frame that parses to a number (engine.io `2`), and for a null or string `payload` | jest | Object guard before `in` | Low | S |
| 16 | `MessageView.tsx:32` | Rails message with "Show Full Message" off crashes the panel (#200) | known; read | Fall back to `message.data` | Low | S |
| 17 | `containers/Main/index.tsx:31-37` | Page navigation always clears subscriptions, even with Preserve Log on | read | Pass the options through | Low | S |
| 18 | `useGraphqlSubscriptions.ts:40-51` | Changing the URL filter does nothing until the next message | read | Filter with `useMemo` at render time | Low | S |
| 19 | `useSSEListener.ts:84`, `useWebSocketListener.ts:74` | `_source` is ignored. `chrome.debugger.onEvent` reports every tab this extension is attached to, so two inspected tabs would mix | read, not reproduced | Compare `source.tabId` | Low | S |
| 20 | `incrementalResponseHelpers.ts:143-177` | `@stream` chunks use `items`, which are ignored, so list entries are missing. The newer `pending`/`id` format is not handled either (#168) | jest (`items`) | Support both formats | Medium | M |
| 21 | `incrementalResponseHelpers.ts:236-239`, `ResponseView.tsx:86-90` | SSE events are complete results but are deep merged, so `[1,2]` then `[1,2,3]` shows `[1,2,1,2,3]`, labelled "@defer/@stream" | jest | Store the stream kind. SSE shows a list of events, not a merge | Low | M |
| 22 | `useNetworkMonitor.ts:89-95, 106`; `ResponseRawView`; `getSearchContent.ts:30-34`; `useShareMessage.tsx:17-19` | `response.body` is only the first chunk for streams, so Raw, search and share miss the rest | live (Raw); read (others) | Keep the full raw text in `body` and derive the first or merged result | Medium | M |
| 23 | `graphqlHelpers.ts:120-131` | In a document with several operations the type comes from the first, ignoring `operationName`. A mutation showed as Q | live, jest | Select by `operationName` | Low | S |
| 24 | `useNetworkTabs.tsx:3-8`, `NetworkDetails/index.tsx:106-114` | Tabs are identified by position. On Tracing (index 4), selecting a request without tracing gives a blank panel | read | Use string tab ids and fall back to the default | Low | S |
| 25 | `useUserSettings.ts:28-31` | Saves from a stale closure: two changes in one tick lose one, and a change before load overwrites stored settings with defaults | read | Functional update, save after load | Low | S |
| 26 | `useOperationFilters.tsx:43-49` | Saves inside a state updater (StrictMode runs it twice). A toggle before load is not saved and is then overwritten | read | Same shared hook as 25 (R12) | Low | S |
| 27 | `useShareMessage.tsx:17-19` | `JSON.parse` of a non-JSON body throws, so Share silently does nothing | read | Send the text when parsing fails | Low | S |
| 28 | `NetworkTable/index.tsx:164-174` | Arrow keys are taken from the whole window with `preventDefault`, including inside text inputs | read | Ignore events from inputs | Low | S |
| 29 | `useSearchStart.ts:12-30`, `ResponseRawView.tsx:52-82` | Ctrl/Cmd is tracked by keydown/keyup. If focus leaves while it is held, a plain "f" later opens search. The right-hand keys are ignored | read | Use `event.metaKey \|\| event.ctrlKey` | Low | S |
| 30 | `useGraphqlSubscriptions.ts:108-122` | Cleanup removes closed sockets from the map only, so their rows vanish at some later, unrelated message. SSE connections are never marked closed | read | Keep rows until Clear and cap messages per connection | Low | S |
| 31 | `networkHelpers.ts:166` | Each upload chunk is decoded separately, so a character split across chunks is corrupted | read | Reuse the byte join in `gzip.ts:3-18` | Low | S |
| 32 | `useNetworkMonitor.ts:299` | `atob` gives bytes, not UTF-8, so base64 bodies would show garbled non-ASCII text. Chrome 159 returned plain text for the four content types tried, so impact is unknown | suspect | Decode bytes with `TextDecoder` | Low | S |
| 33 | `contentScript_export.js:40` | Reads `response.message` without checking that a response exists | read | Guard | Low | S |

Item 4 of the brief is confirmed (bug 4). Item 5 is confirmed (bugs 12 and 13).

Checked and working in Chrome 159: three identical concurrent requests, GraphQL multipart upload, UTF-8 in multipart/mixed and `application/graphql-response+json`.

## 3. Matching design

### 3.1 What Chrome 159 delivers (all live)

| Case | webRequest | devtools finished | Rows today |
|---|---|---|---|
| Normal fetch | start, `tabId` = tab | 1 | 1 |
| ky (`Request` with a stream body) | start with `requestBody.error` | 1, with post data | 0 |
| Mocking service worker | nothing | 1, `_fetchedViaServiceWorker: true`, `_serviceWorkerResponseSource: "fallback-code"` | 0 |
| Passthrough service worker | start with `tabId: -1` | 2. Worker's own fetch first (`_fetchedViaServiceWorker: false`), then the page's (`true`, source `"network"`) | 0 |

These two fields are on `entry.response`, not on the entry, which is why the earlier probe printed `undefined`.

`startedDateTime` equalled `webRequest.timeStamp` to the millisecond in the service worker samples checked. The page's event started before the worker's fetch and ended after it.

### 3.2 Decide "is this GraphQL" once, early

- GET: on start, from the URL. It needs a `query` or `extensions` parameter that parses. Otherwise store nothing.
- POST: on headers, once decoding is possible. Not GraphQL means delete the entry and its bytes. An unreadable body (`requestBody.error` or missing) is kept as `unresolved`: headers and time only, no row.
- Store the decoded body text and parsed operations. Discard the raw bytes. Today every finished request re-decodes the body of every pending request, including the non-GraphQL ones that never settle (`useNetworkMonitor.ts:140-158`).

### 3.3 Match, best tier first

Key = method + URL without fragment + decoded body text.

1. **Exact key.** Choose the pending entry whose start time is nearest. This also pairs identical concurrent requests correctly when they finish out of order; today the first pending one wins.
2. **`unresolved` start**, same method and URL, nearest start within a tolerance (start with 1 second). Keeps the row's webRequest headers and takes the body from devtools. Fixes #197.
3. **No match, but the finished entry is GraphQL.** Create a complete row from it alone. Fixes mocking workers and requests in flight when the panel opened.

Rules that keep tier 3 safe:
- Ignore an unmatched entry that started before the last Clear or navigation clear. Without this, in-flight requests reappear after Clear.
- Finished entries that are not GraphQL are ignored.

### 3.4 Dedupe

- **Passthrough worker.** Do not listen to `tabId: -1`; it covers every tab's workers and cannot be attributed. Devtools events are already limited to the tab. When a page-side entry (`_fetchedViaServiceWorker: true`, source not `"fallback-code"`) arrives, look for one unclaimed tier 3 row with the same key whose time span lies inside it. Merge into that row: keep its id, its real headers and sizes, and use the page-side time. No timers are needed.
- Each page-side entry claims at most one row, so two identical passthrough requests give two rows from four events.
- If a worker rewrites the URL or body, two rows are correct: there were two different requests.
- Where those fields are missing, use containment alone, and only between tier 3 rows. Firefox's behaviour here was not tested.
- **HAR and live events.** Same key plus same `startedDateTime` means the same request. HAR results are merged and sorted by start time, never assigned over the list.

### 3.5 To verify in Chrome while building

Start-time agreement under connection queueing, cache hits, HTTP/2 and throttling. It decides whether 1 second is right for tier 2. Tier 1 uses nearest, so it needs no threshold.

### 3.6 Tests

Make the matcher pure: `reduce(state, event) -> state`. Record event fixtures from each case above and assert the rows. Cases: ky, mock worker, passthrough, two identical passthrough, three identical finishing out of order, 307, Clear while in flight, HAR overlapping live, panel opened mid-request.

## 4. Capture layer

### 4.1 Interface

Adapters translate browser events into plain data. Nothing after the adapter sees a `chrome.*` type. Payloads must survive JSON, because Chrome extension messaging is JSON and an ArrayBuffer would be lost.

```ts
type RequestBody =
  | { kind: 'none' }
  | { kind: 'text'; text: string }
  | { kind: 'bytes'; base64: string }   // compressed, decoded when headers arrive
  | { kind: 'unavailable' }             // e.g. ky

type RequestEvent =
  | { type: 'started'; id: string; url: string; method: string; startedAt: number; body: RequestBody }
  | { type: 'headers'; id: string; headers: IHeader[] }

interface IFinishedRequest {
  url: string; method: string; startedAt: number; durationMs: number
  requestHeaders: IHeader[]; requestBody?: string
  status: number; responseHeaders: IHeader[]; responseSize: number
  serviceWorker?: 'network' | 'worker' | 'none'
  getBody(): Promise<string>            // already decoded
}

interface IRequestSource {              // webRequest side
  subscribe(cb: (e: RequestEvent) => void): () => void
}
interface IResponseSource {             // devtools.network side
  subscribe(cb: (r: IFinishedRequest) => void): () => void
  getHistory(): Promise<IFinishedRequest[]>
  onNavigated(cb: () => void): () => void
}
interface ISubscriptionSource {         // chrome.debugger side
  subscribe(tabId: number, cb: (e: SocketEvent) => void): () => void
}
interface ICapturePlatform {
  requests: IRequestSource
  responses: IResponseSource
  subscriptions: ISubscriptionSource | null   // null in Firefox: hide the toggle
}
```

The Response tab needs `getBody`. The rest of the app needs only plain data, so `native` can be removed from `ICompleteNetworkRequest`; its only consumer outside capture is `curlHelpers.ts:68`.

### 4.2 Choosing the platform

Choose by feature, not browser name: `chrome.webRequest` present in the panel means direct, otherwise relay. `chrome.debugger` present means subscriptions are available.

### 4.3 Firefox relay

1. The panel connects with `runtime.connect({ name: 'capture:<tabId>' })`.
2. The background script registers webRequest listeners synchronously at top level, keeps a `Map<tabId, Port>` and forwards normalised events for connected tabs only.
3. The panel uses the same `RequestEvent` type through `relayRequestSource`.
4. On disconnect the background drops the port; the panel reconnects if the background restarts.

Check in Firefox: whether an open port keeps the MV3 event page alive, `getContent` callback and promise behaviour, and post data presence. The build must also remove the `debugger` permission for Firefox; `set-firefox-settings.js` does not today.

If the relay lags, a finished event can arrive before its start. Tier 3 then creates a row, so a late `started` event must merge into it by key and start time. Include this ordering in the tests.

## 5. Target structure

```
src/
  app/               App, Main, providers, index.tsx, theme.ts, config.ts
  capture/
    platform/        types.ts, createPlatform.ts, webRequestSource.ts, relayRequestSource.ts,
                     devtoolsResponseSource.ts, debuggerSubscriptionSource.ts
    requestStore.ts  reducer and subscribe/getSnapshot, no React
    matching.ts      tiers and dedupe, pure
    subscriptionStore.ts
    useNetworkMonitor.ts, useGraphqlSubscriptions.ts   thin hooks
  graphql/           parseRequest.ts, operations.ts, errors.ts, incremental.ts, sse.ts, multipart.ts
  features/
    network/         NetworkPanel, NetworkTable, details views, filterRequests.ts
    search/          SearchPanel, searchRequests.ts
    toolbar/
    share/
    settings/        createStoredSetting.ts, useUserSettings, useOperationFilters
  components/        reusable UI only, one folder each
  lib/               headers.ts, json.ts, decode.ts, curl.ts, jwt.ts, formatting
  dev/               mock chrome and mock requests, development only
background/          index.ts, captureRelay.ts (bundled, shares capture/platform/types)
```

This moves files only when a refactor below already touches them. Folder names matter less than the split between `capture`, `graphql` and UI.

## 6. Ordered refactors

Each is one PR with its own tests. Steps 1 to 4 are safe on the current stack and should come before the React upgrade.

| Step | Change | Covers | Risk | Size |
|---|---|---|---|---|
| R1 | `Table`: `cell.value` | Bug 1 | Low | S |
| R2 | `useLatestState`: compute from the ref, write it, then set state. Add the same-tick test | Bug 3 | Low | S |
| R3 | One-line and one-file bugs, each with a failing test first | 5, 6, 8-13, 15-19, 23-25, 27-29, 31, 33 | Low | M in total |
| R4 | HAR: classify, then merge | Bug 4 | Low | S |
| R5 | Split `networkHelpers.ts` (619 lines): body decoding, multipart, SSE, headers. Add `getHeader(headers, name)`, repeated 5 times (lines 127, 180, 432, 454, 546) | Cleanup needed for R6 | Low | S |
| R6 | One `parseGraphqlRequest(body)` returning operations or `null`. Replaces three copies in `useNetworkMonitor.ts` (39-63, 225-260, 348-379). Use `parse` from `graphql` instead of `graphql-tag`, which caches forever and warns on repeated fragment names | 9, 23, dependency removed | Medium: re-run the operation tests | M |
| R7 | Move capture state out of React into `requestStore`. Emit only when a visible row changes | 3 for good, 1.3, performance 7.1 | Medium | M |
| R8 | Platform interface with Chrome adapters, no behaviour change | Section 4 | Medium | M |
| R9 | Matching tiers and dedupe on the store | 2, 7, #197, #138, #176 | Medium | M |
| R10 | Response model: full raw text, `stream: 'incremental' \| 'sse'`, errors parsed once | 12, 20, 21, 22 | Medium | M |
| R11 | Replace react-table with a typed table, then virtualise rows | 1, performance 7.1 | Medium: scroll-to-bottom and arrow keys | M |
| R12 | One stored-setting hook for user settings and operation filters. Removes duplicate defaults (`useOperationFilters.tsx:18-23`, `operationFiltersService.ts:8-13`) | 25, 26 | Low | S |
| R13 | Merge the socket and SSE listeners' shared parts: `addMessage`, connection update, event subscription | 18, 19, 30 | Low | M |
| R14 | Firefox relay and manifest | Section 4.3 | High: new platform | L |
| R15 | Consistency sweep (section 8), mechanical, last | Cleanup | Low | S |

R9 must include the "started before last Clear" rule in the same PR.

## 7. Performance

1. **Every request re-renders everything.** 100 unrelated GETs cost 0.10 s of main-thread time with an empty table and 2.56 s with 600 rows, about 25 ms each **[live]**. `useNetworkMonitor.ts:465` returns a new array on any change, so all the `useMemo`s downstream miss. R7 fixes the unrelated requests; R11 bounds the row cost.
2. Each response body is JSON-parsed in full to count errors when its row renders (`NetworkTable/index.tsx:53-56`), then again for tracing (twice: `NetworkDetails/index.tsx:30`, `TracingView.tsx:13`), Response and Raw. Parse errors once at capture.
3. `useHighlight/index.ts:2` and `worker.ts:1` import all highlight.js languages. Only `json` and `graphql` are used. Use `highlight.js/lib/core`.
4. The mock Chrome, 900 lines of mock requests and a window key listener ship in production, because `chromeProvider.ts:1` imports them statically. Load them only in development.
5. `MessageView.tsx:31-69` renders every message, each with its own `CodeView`, and a worker for each over 500 characters. Index keys with "Newest first" redraw all of them per message. Give messages ids and virtualise.
6. The 1.5 MB limit protects `CodeView` but not `JsonView` (`ResponseView.tsx:93`).

## 8. Cleanup

**Dead code, safe to delete**
- Files: `helpers/compareHeaders.ts`, `hooks/useInterval.ts`, `hooks/useOperatingSystem.ts`, `components/Icons/MockIcon.tsx`, `public/highlight.js/`.
- `hooks/useDebounce.ts` is unused, but `NetworkPanel/index.tsx:109-128` reimplements it. Use the hook there.
- `NetworkTable` prop `showSingleColumn`, `Button` prop `size`, `Popover` prop `position`, `HighlightedText` prop `buffer`, `IGraphqlRequestBody.native`, the unused `useCallback` import at `NetworkPanel/index.tsx:1`, trailing notes at `networkMonitor.ts:63-65`, commented code at `useTheme.ts:7`, the finished TODO at `CodeView.tsx:48-50`.
- Dependency `mergeby`. `uniqid` duplicates `uuid`; `crypto.randomUUID()` can replace both.
- `regexCache` (`NetworkPanel/index.tsx:31-61`): a module-level cache for one pattern that `useMemo` already covers.

**Duplicated logic**
- Find shortcut: `useSearchStart.ts` and `ResponseRawView.tsx:51-82`. One hook with a capture option.
- Merged/Timeline buttons (`ResponseView.tsx:60-79`) copy `Button` styles. Reuse `Button`.
- Four near-identical filter buttons (`QuickFiltersContainer/index.tsx:54-85`). Map over a list.
- `CopyAsCurlButton` repeats `CopyButton`. Let `CopyButton` accept a function.
- The search result type `{ matchCount, currentIndex, goToNext, goToPrevious }` is written out four times.
- `useByteSize` memoises one division, and its options literal defeats the memo. Call `byteSize`.
- Icon size defaults are repeated in most icons. `CodeIcon` renders `class="h-6 w-6 undefined"`, as do other components that interpolate an optional `className` (`Bar`, `Header`, `Checkbox`, `CloseButton`, `Popover`, `OverflowPopover`).

**Types**
- `incrementalResponseHelpers.ts` has 11 uses of `any`. Use `unknown` with guards.
- `utils.ts:91-117` has four `as unknown as` casts. A discriminated result from parsing removes them, along with the dead GraphQL branch in `MessageView.tsx:33` (`data.query` is never set at that level).
- `useNetworkMonitor.ts:382` fakes `webRequest: {}`. Goes away with `native`.
- `gzip.ts:42` casts `window` to `any` for `DecompressionStream`, which current TypeScript DOM types include.
- `INetworkTableDataRow` uses JSX accessors, so columns cannot be typed by value.

**Conventions**
- Imports: 112 relative parent, 92 `@/`. Use `@/` across folders and `./` inside one.
- Quotes: 84 files with double, 54 with single. Run Prettier once, in its own commit, and check it in CI.
- Exports: 13 default exports among named ones. Use named exports.
- Interface names: `I` prefix is the majority. Pick one rule and lint it.
- `FC` is used 22 times and relies on implicit children, which React 18 types remove. Convert to typed props.
- ESLint turns off `no-unused-vars`. Enable the TypeScript version; it would have caught the dead imports.
- No nested ternaries were found.

**Markup**
- `<a>` wrapping `<Button>` (`Toolbar/index.tsx:102-127`, `ErrorBoundary/index.tsx:29-33`) is invalid HTML. Add a link variant.
- `OverflowPopover` renders each hidden item twice, which duplicates checkbox ids.
- `RequestView.tsx:213` builds `ml-${n}`, which Tailwind cannot see. It works only because `ml-4` appears elsewhere.
- `public/index.html` still has the CRA title, description and comments.

**Scripts**
- The four `scripts/set-*.js` files repeat the same read, edit, write. One `build-manifest.js <browser>` producing the manifest from a base is easier to test, and belongs with the build tool change.
- `bundle` builds twice and rewrites the same `build/` folder.
- Without `REACT_APP_SHARE_TARGET_URL`, Share opens `undefined/draft` (`useShareMessage.tsx:78`), while the manifest script falls back to localhost. Fail the build instead.

## 9. Not worth changing

- Splitting `NetworkPanel/index.tsx` for its own sake. After R7, R11 and the shared debounce it shrinks naturally.
- Merging the many small context providers. They are clear.
- Replacing `useHighlight`'s worker and timeout logic. It is sound.
- Any workaround for React 17 holding the last tree after Clear.

## 10. Open points

- Bug 19 (two inspected tabs) and bug 32 (base64 text) need a live test.
- Firefox: relay lifetime, HAR fields for service workers, `getContent` encoding.
- `onBeforeSendHeaders` is registered without `extraHeaders`, so Chrome omits some headers, such as Cookie and Origin, from the Headers tab. The devtools entry has the full set. R9 could prefer it once the request finishes **[suspect, confirm live]**.
- A page's earliest requests may be recorded before `onNavigated` clears the list **[suspect]**.
