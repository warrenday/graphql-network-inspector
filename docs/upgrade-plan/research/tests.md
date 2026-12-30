# Tests, fixtures and mock data

Baseline: master `0017c85`. Tags: **[V]** verified by running or reading the code, **[I]** inferred.
Sizes: S = under half a day, M = about a day, L = several days (human effort).
Paths are relative to the repo. Scratch proofs of concept are under
`/private/tmp/claude-501/s/693625673100/scratchpad/scan-tests/` (`vt` = Vitest trial, `e2e` = browser trials). That folder is temporary: copy anything wanted into the repo.

## 1. Summary

- 26 files, 197 tests, all pass in 3.6 s. Lines 78.6% (1457/1854), branches 61.4% (585/952), functions 76.4% (405/530). **[V]**
- The number flatters the suite. The core capture hook, `useNetworkMonitor.ts`, is at 45.6% lines / 25.5% branches, has no test file, and is reached only through `getHAR`. The live path (webRequest events, response arrival, matching) is never asserted.
- 6 of 6 tests in `NetworkPanel/index.test.tsx` still pass with filtering, the regex error, the clear button and the preserve-log checkbox all broken at once. **[V]**, mutation run.
- The `1` key in the browser-tab dev mode is broken: one press adds 12 identical `getMovieQuery` rows. **[V]**
- The mocks and fixtures ship in the production bundle. **[V]**
- Vitest 5.1.2 runs the whole existing suite: 197/197 after a mechanical codemod plus edits to two files, still on React 17. **[V]**
- Real-extension smoke tests are practical: Chrome takes 0.8 to 1.4 s, Firefox 6 to 8 s. The Firefox one immediately shows the current build crashing at startup. **[V]**

## 2. What is not covered, ranked by user risk

| # | Behaviour | Evidence | Status |
|---|---|---|---|
| 1 | Live capture: `onBeforeRequest` → headers → `onRequestFinished` → row with response | `useNetworkMonitor.ts:177-333`; no test emits these events | [V] untested |
| 2 | Requests that only one API can see (Request-object body, service worker) are silently lost | handler needs a matched webRequest entry, `useNetworkMonitor.ts:301-306` | [V] fails |
| 3 | Navigation, preserve log, clearing pending. Replacing `if (clearPending)` with `if (false)` leaves all 12 Main tests green | `useNetworkMonitor.ts:423` | [V] mutation |
| 4 | HAR load replaces, not merges: requests captured while `getHAR` is running vanish | `setRequests(validResults)` `useNetworkMonitor.ts:405` | [V] fails, new bug |
| 5 | WebSocket details panel: 11% / 20% lines. Never rendered, so the Rails crash was invisible | `WebSocketNetworkDetails/index.tsx`, `MessageView.tsx:32` | [V] |
| 6 | `ResponseView`: 5% lines, 0/36 branches (size limit, merged/timeline, copy, share) | `NetworkDetails/ResponseView.tsx` | [V] |
| 7 | Share/export payload and the `ready` handshake | `useShareMessage.tsx:16-70`, 1/10 branches | [V] |
| 8 | Base64 response with non-ASCII text is garbled (`é` → `Ã©`), because `atob` output is not UTF-8 decoded | `useNetworkMonitor.ts:299` | [V] fails, new bug |
| 9 | Two identical requests finishing together: one stays pending forever | `findMatchingWebRequest`, `:140-158` | [V] fails when both finish in the same tick; frequency in real use [I] |
| 10 | Debugger attach/detach, attach failure, `onDetach`, tab filtering by `source` | `useGraphqlSubscriptions.ts:54-90`; both listeners ignore `_source` | [V] untested |
| 11 | Compressed bodies: `gzip.ts` 12.5%, always mocked | `networkHelpers.test.ts:12-21` | [V] |
| 12 | Settings and filters persistence through real storage, including partial/old stored values | services are mocked everywhere they matter | [V] |
| 13 | ErrorBoundary: the last line of defence, 28.6% | `components/ErrorBoundary` | [V] |
| 14 | Highlight worker path, timeout, fallback, escaping | `useHighlight` is mocked and cannot be instrumented by Jest (`import.meta`) | [V] |
| 15 | Header copy/list, quick filters, auto-scroll | `HeaderList` 48%, `QuickFiltersContainer` 62.5%, `useMaintainScrollBottom` 73% | [V] |

0% files: `index.tsx`, `MockIcon`, `compareHeaders`, `useDebounce`, `useInterval`, `useOperatingSystem`, `useHighlight/worker`. Check each for use before writing tests; several look like dead code **[I]**. 100% on `mock-requests.ts`, icons and `test-utils.tsx` is noise: exclude mocks, icons and types from coverage. Do not set a global percentage gate. If a gate is wanted, use per-file floors on `hooks/` and `helpers/`.

Full per-file numbers: `scan-tests/run.log` and `scan-tests/coverage/coverage-summary.json`.

## 3. Audit of every test file

Verdicts: K keep, R rewrite, T trim, D delete.

| File (tests) | Verdict | Notes |
|---|---|---|
| `containers/NetworkPanel/index.test.tsx` (6) | **R** | Tests that cannot fail: `expect(findByText(..)).toBeTruthy()` checks a promise (`:88,124,163`). `clearMock` is created, never passed (`:129`); the clear and preserve-log tests assert only that the control exists (`:139,176`). The "error not rendered" test checks before the 150 ms debounce (`:99-104`). Mutation confirms all six pass on broken code |
| `NetworkDetails/ResponseRawView.test.tsx` (11) | **R** | `useHighlight` is mocked to a constant, so 4 tests only see "highlighted code" (`:26,160,166,172`). Feeding the component `{}` and keeping `extensions` leaves 11/11 passing **[V]** |
| `helpers/jwt.test.ts` (2) | **R** | try/catch with no `expect.assertions` (`:20-24`); passes when `decode` never throws **[V]** |
| `helpers/curlHelpers.test.ts` (14) | **R** | `:328` asserts broken shell quoting (`'value with 'quotes'...'`), locking in a bug: header values and JSON bodies containing `'` give an invalid command **[V]**. The "unicode" test contains no unicode (`:81-110`). 5 near-copies of a 45-line request. Should become a table plus one real `sh` round trip |
| `helpers/networkHelpers.test.ts` (37) | **T/R** | 22 inline `require('./networkHelpers')` calls. The "compressed" test mocks decompression to identity (`:14-21,364`), so it proves nothing about gzip. SSE samples are indented (`:637` onward), which is not valid SSE and only passes because the parser trims. Hand-rolled boundaries `-`. `as any` pairs repeated 4 times in the matcher tests |
| `containers/Main/Main.test.tsx` (12) | **R** | Good user-level intent, but bound to the global fixture's order and count (`toHaveLength(9)`, `rows[length - 2]`, `:111,144,208`). Mocks both settings services, so persistence is skipped. `mockOnNavigated` is a one-off fake |
| `containers/App/Search.test.tsx` (7) | **T** | Same open/search/type sequence 5 times; two tests differ only by an assertion. Fold into one table test |
| `services/searchService.test.ts` (13) | **T** | Wall-clock assertion `< 500ms` (`:130-135`): delete. Own copy of `createMockRequest` |
| `useGraphqlSubscriptions.test.ts` (9) | **K** | Best file in the suite: behavioural, event driven. Move emitters to the shared fake. Received data uses the `{payload:{data}}` shape for SSE (`:279`), which a spec-following `graphql-sse` server never sends; the real shape is rejected **[V]**, probe.txt "196" |
| `incrementalResponseHelpers.test.ts` (21) | **K/T** | Solid, but covers only the older `path` format. `:204` accepts a leftover `hasNext: true` in the merged result |
| `helpers/graphqlHelpers.test.ts` (10) | **T** | `:89` and `:102` are the same test. `parseGraphqlBody` itself has no tests |
| `components/LocalSearchInput` (13) | **T** | Fine but verbose; about 6 tests cover it |
| `NetworkTable/index.test.tsx` (6), `Table.test.tsx` (3) | **T** | Empty/error cases duplicated between them. Rows lack required fields, hidden by a cast (`:13-26`) |
| `useCopyCurl.test.ts` (3), `CopyAsCurlButton` (3), `CopyButton` (2) | **merge** | Three layers each mocking the next. One test clicking the button and reading the clipboard is stronger. `isCopied` false-equals-false (`useCopyCurl.test.ts:75`) cannot fail meaningfully |
| `NetworkDetails/index.test.tsx` (3) | **move** | Tests only `TracingView`; rename to `TracingView.test.tsx`. `NetworkDetails` has no test of its own |
| `useUserSettings.test.ts` (1) | **K** | Use the storage fake instead of mocking the service. Add: two updates in one tick lose the first, since `{...settings, ...new}` uses the closure (`useUserSettings.ts:30-33`) **[I]** |
| `useFormattedCode` (3), `useMark` (3), `searchString` (5), `parseAuthHeader` (4), `Tabs` (2), `Button` (3), `byteSize` (1) | **K** | Fine. `useFormattedCode.test.tsx:17` hand-writes and exports a `renderHook`. `useMark` next/previous navigation is untested |

Cross-cutting:

- `useHighlight` is mocked identically in 5 files. Under Vitest it is not needed: Main passes 12/12 with the real hook **[V]**.
- Complete-request factories exist in 5 places: `NetworkPanel/index.test.tsx:19`, `searchService.test.ts:4`, `curlHelpers.test.ts:17`, `useCopyCurl.test.ts:11`, `CopyAsCurlButton/index.test.tsx:25`.
- About 31 lines cast through `as any`, `as unknown as` or `as chrome.*`, 12 of them in `curlHelpers.test.ts`.
- Console noise is small: one `console.warn` from the curl test and two "overlapping act()" warnings. No "not wrapped in act" warnings. No sleeps, but tests wait on the real 150 ms debounce.
- `fireEvent` is used throughout; `user-event` is not installed.

## 4. The mocks

### `src/mocks/mock-chrome.ts` (167 lines)

1. **`removeListener` removes every listener for the event** (`:77-79, 94-96, 104-106`): `off(event)` with no callback. Verified with two listeners. Because `useNetworkMonitor` and other consumers subscribe separately, any unmount silences the others.
2. **`1` key is broken.** All fixtures share `requestId: '1'` (`mock-requests.ts:108,121,207,226`) and the hook finds by id, so every event updates the first row. Verified: 9 rows before, then 12 added, all id `1`, all `getMovieQuery`. Duplicate React keys follow. CLAUDE.md documents this key as working.
3. **Shared mutable state with no reset**: `mockStorage`, the emitter, the debugger listener array, and the global `keydown` handler added on import (`:5,10,25,53`). Only debugger listeners have a clear function.
4. **Wrong semantics**: `storage.get` ignores its key and returns everything (`:125`, verified); promise form unsupported; `set` never reports `lastError`; filters and tab ids are ignored; no `onCompleted`, `onErrorOccurred`, `debugger.onDetach`, `runtime.lastError`; `onNavigated` and `runtime.onMessage` do nothing, so preserve-log and sharing cannot be tried in the dev tab.
5. `debuggerEventEmitter` (`:22-24`) is unused. `DeepPartial<typeof chrome>` then a cast (`:55,165`) hides every missing API from the type checker.
6. `eventemitter3` is a runtime dependency used only here.

### `src/mocks/mock-requests.ts` (900 lines)

- Built with two factories, then 13 requests copy-pasted. Lines 499-597 are 100 lines of hand-written tracing.
- Unrealistic: constant 2021 timestamp, identical time/size/status for all, error responses still 200, batch response is a single object instead of an array (`:466`), listed `name` where the query asked for `title`, response headers always empty, response-only headers (`set-cookie:` with a colon, `access-control-*`) placed on the request (`:182-193`), `extensions.variables` base64 only in one odd case, `getContent` never passes an encoding.
- The bodies in `webRequest` and `postData` are serialised differently (`:213` vs `:250`). They match only when key order happens to agree.
- 3 WebSocket HAR entries (`:729-830`) are **dead**: nothing reads `_webSocketMessages`, and each logs "Could not parse request body from URL" in dev. `native` on a raw devtools request (`:285-290`) has the app's shape, not Chrome's.
- No persisted-document, Request-object body, service worker, `@defer`, SSE, GET, compressed, multipart, large, failed or pending case.

### Shipped in production

**[V]** `static/js/main.3bb73ab3.js` contains `graphql-network-monitor.com`, `getMovieQuery`, `American Psycho`, `pk_test_123456` and the `Digit1` handler. Minified size of the fixtures plus the start of the fake is about 12 KB of 2.13 MB, so weight is minor. The real concerns are:

- `chromeProvider.ts:3-7` falls back to **fake data** whenever `chrome.devtools` is missing, in production too. A broken environment shows invented movies rather than an error.
- A global key handler and token-like strings in a store-reviewed bundle.

Fix: inject the fake only from a dev entry point (`src/dev.tsx`, or `if (import.meta.env.DEV) await import(...)`). Production `chromeProvider` returns `chrome` and throws if unusable. Add a CI check that greps the built output for a sentinel string exported by the fixtures. Size S.

### Setup duplication

- `jest.config.js` and `jest.setup.ts` look unused: CRA reads the `jest` key in `package.json` and `src/setupTests.ts`. The setup file only repeats the jest-dom import. Delete both.
- `setupTests.ts:21-22` polyfills TextEncoder/Decoder; not needed under Vitest **[V]**. Its `matchMedia` mock lacks the older `addListener`.
- `test-utils.tsx` includes 2 of the app's 5 providers (`App/index.tsx:21-25`). Search, NetworkTabs and RequestViewSections are missing, so tests mix it with the raw RTL `render`. Share one `AppProviders` component between the app and tests.

## 5. mock-server

- Schema and resolvers exist **4 times**: `server.ts:55-133`, `ws-server.ts:15-93`, `lib/schema.ts:13-79`, `app/api/graphql/sse/route.ts:15-93`. SDL is byte-identical **[V]**. `parseCookies` exists twice.
- `ws-server.ts` (port 4000) is only reachable through `dev:ws`; the client connects to the page's own host (`lib/urql.ts`). Delete it with `concurrently`.
- `tsconfig.tsbuildinfo` (154 KB) is committed. Remove and ignore. `.gitignore` lists `node_modules` and `.next` only.
- User identity differs by transport: HTTP reads an `x-user-id` header that nothing sends (`route.ts:10`), so all HTTP users share `default`, while WS and SSE read a cookie. Per-user stores therefore never line up.
- A Next.js 14 app with a 6,438-line lockfile for a test page is heavy. It has only happy-path Pokémon calls, random data and 3 s timers: unsuitable for automated tests.
- Missing: batching, `@defer`/`@stream` old and new, persisted (APQ, documentId, hash URL), GET, errors, slow, failed, large, gzip/multipart, Request object, service workers, Rails cable, `graphql-sse` shape, two subscriptions on one socket, pushState.

**Recommendation:** replace it with one small Node `http` + `ws` server at `test/server/`, no framework, serving named scenarios plus a plain HTML page with a button per scenario. The harness `server.js` and `server2.js` already do most of this in under 60 lines. The same server backs e2e and manual testing. Decision for the owner: `Procfile` suggests the Pokémon app is or was deployed. If it is a public demo, move it to its own repo rather than deleting. Size M.

## 6. Proposed fixture design

```
test/
  scenarios/        plain data, no browser or runner imports
    index.ts        registry: name -> Scenario
    http.ts defer.ts persisted.ts subscriptions.ts failures.ts
  builders/
    operation.ts    anOperation({ query, variables, operationName })
    exchange.ts     toWebRequestEvents(s), toHarEntry(s), toCdpEvents(s)
    request.ts      aCompleteRequest(overrides) for component tests
  fakes/chrome/     createFakeChrome()
  server/           HTTP/WS server driven by scenarios
  e2e/
```

A scenario describes the exchange once, on the wire:

```ts
interface Scenario {
  name: string
  request: { method; url; headers; body?: string | Uint8Array; via?: 'fetch' | 'request-object' | 'sw-pass' | 'sw-mock' }
  response?: { status; headers; chunks: { data: string | Uint8Array; delayMs?: number }[] }
  error?: string
  expect: { operationName: string; type: OperationType; status: number }
}
```

The adapters derive what each Chrome API reports, including its gaps (no readable body for Request objects, no `webRequest` event for a mocking worker). Unit tests, dev mode and the test server all consume the same objects, so a fixture can't drift between them. Keep adapters honest by recording real event payloads in the e2e harness (the `ev` recorder in `diag.js`) and committing them as reference JSON.

Rules: builders give unique ids by a counter reset per test; fixed clock; overrides are typed deep partials; a test states only the fields it cares about; no test may assert on the size of the scenario registry.

Starter scenarios: named query, mutation, anonymous, GraphQL error, HTTP 500, network failure, pending, batch (array response, partial error), GET, APQ, documentId, hash URL, Request object, SW passthrough, SW mocked, gzip, multipart upload, base64 UTF-8, defer old/new, fetch SSE, EventSource, graphql-ws with two subscriptions, Rails cable, Apollo tracing, 2 MB response, tricky quoting. Size M.

## 7. Fake Chrome

`createFakeChrome(options)` returns `{ chrome, emit, seedHar, storage, sent, reset }`, a **new instance per test**. Tests set it through one `setChromeForTests(chrome)` in `chromeProvider`, removing the module mocks. An instance per test is safer than a reset function; provide reset only for dev mode.

- `FakeEvent`: a Set of listeners, `hasListener`, identity-based removal, no duplicate adds, tab/url filters honoured, extra-info options honoured (no `requestBody` unless asked), and `emit` that awaits async listeners.
- Storage: key/array/object-default forms, callback and promise, `onChanged`, JSON round-trip.
- Debugger: attach state, attach refusal through `lastError`, `onDetach`, events carry the source tab.
- `onNavigated` and `runtime.onMessage` really fire.
- Typed against a narrow `ChromeApi` interface listing only what the app uses, so a new API use fails compilation until the fake has it.
- A `browser: 'chrome' | 'firefox'` option. In the Firefox panel `webRequest` does not exist (section 9), so the fake must be able to omit it.
- An assertion that all events have zero listeners after unmount.

A 10-line version of `FakeEvent` was enough to reproduce most of section 10 (`vt/src/bugs.test.tsx`). Size M. Do not use a generic chrome mock package: the value is in modelling these event gaps **[I]**.

## 8. Runner: Vitest

Current versions (npm, today): vitest 5.1.2 (Node ≥22.12, Vite ≥6.4), vite 8.4.6, jsdom 31.3.0 (Node ≥22.22.2 or ≥24.15), @testing-library/react 16.3.3 (**React 18/19 only**), jest-dom 8.0.0 (peer vitest 5 and dom 10), user-event 14.6.15.

Trial, React 17 + RTL 12.1.5 + jest-dom 6.9.1 + Vitest 5.1.2:

- After replacing `jest.*` with `vi.*`: 173 of 195 collected pass. Remaining failures were two files: inline `require()` of a TS module (`networkHelpers.test.ts`) and a mock factory without `default` (`CopyButton`). Fixing those: **197/197 in 3.3 s [V]**.
- Real gzip works, so the gzip mock can go **[V]**. `useHighlight` loads for real **[V]**; its worker branch still needs a Worker stub or the e2e test.
- Vitest reports 61% of time spent creating jsdom. Not worth tuning at 3 s.

Notes for the plan:

- Order: move build and runner together, on React 17 with RTL 12. Then upgrade React and take RTL 16, `@testing-library/dom` 10, jest-dom 8. RTL 16 exports `renderHook`, so drop `@testing-library/react-hooks` (wrongly a runtime dependency; used by 3 test files). Its `waitFor`/`waitForNextUpdate` have no direct equivalent.
- jest-dom 8 / Vitest 5 tighten `toHaveTextContent` in at least browser mode to exact match. Recheck the regex and partial uses when upgrading. **[I]**, not hit with 6.9.1.
- Vitest 5 defaults `clearMocks` to true and throws on nested `vi.mock`.
- Yarn 1 does not install peers: add `vite` explicitly.
- CI uses Node 18 (`.github/workflows`), which cannot run any of this. Move to 24. `.nvmrc` is `lts/*`; pin the same major.
- Fail tests on unexpected `console.error`/`warn` through setup.
- Codemod and config S; cleaning up S/M. Prefer explicit imports over globals; RTL auto-cleanup then needs an `afterEach(cleanup)` in setup.

## 9. End-to-end smoke tests

### Chrome

`live.js` works, but is mode flags, sleeps and log lines with no assertions, a hard-coded binary path and `process.exit(0)` even on error. Cleaned-up trial `e2e/chrome.mjs`: Chrome for Testing 159, puppeteer-core 26.3.0, headless, about 25 lines, 0.8 to 1.4 s per run, 12 of 12 runs passed **[V]**.

- Use `page.openDevTools()`, a public API, instead of the `devtools: true` flag and target polling. Verified working.
- One private step remains: `import('devtools://devtools/bundled/ui/legacy/legacy.js')` to select the panel tab. Isolate it in one helper with a clear error. Polling must happen from Node: `waitForFunction` with the async import timed out **[V]**.
- Panel content is a normal frame, so real selectors and clicks work. Use `waitForSelector`, never sleep.
- Playwright has no first-class support for driving extension devtools panels **[I]**; stay with Puppeteer.

### Firefox

`ff2.py` hand-writes the Marionette protocol. Replace it with `selenium-webdriver` 4.55 + `geckodriver` 8.0 in JS: install temporary add-on, `setContext('chrome')`, open the toolbox. Verified on Firefox 162.0.2 in 6 to 8 s (`e2e/ff-read.mjs`). Requires geckodriver `--allow-system-access`; passing it as a Firefox argument is rejected. The panel runs in a remote browser, so reading it needs a frame script, wrapped in a single `evalInPanel` helper.

**Finding [V]:** the current Firefox build crashes on opening the panel: `can't access property "onBeforeSendHeaders", t.webRequest is undefined`. Reproduced on an unmodified build with only the packaging script's manifest changes. This is very likely why Firefox releases stopped. The smoke test should be the gate for resuming them.

Firefox needs a different capture route, so its tests will need a background-page relay or a devtools-only mode, a product decision outside this area.

### Shape

```
test/e2e/
  drivers/chrome.ts firefox.ts   open(url) -> { page, panel: { rows, openRow, clickTestId, text }, close }
  smoke.test.ts                  same tests, parameterised by driver
  chrome-only.test.ts            debugger/subscriptions, memory
```

Run as a separate Vitest project, no jsdom, one worker, against `build/`. Total budget: under 60 s.

Smoke list: panel opens without the error screen; a plain query appears with status and response body; reload clears, preserve log keeps; Request object (ky); SW mocked; defer new; Rails message; share round trip; highlight worker on a large body; clear releases memory.

### CI

Yes for both, in stages.

1. Chrome smoke on every PR, required once stable for about two weeks.
2. Firefox on every PR, allowed to fail until Firefox works, then required.
3. Weekly job against Chrome beta/canary and Firefox beta, reporting only. This suits the owner's stance: learn early whether a break is Chrome's, without adding workarounds.

Install pinned browsers with `@puppeteer/browsers`, cached. Trials ran on macOS only; headless Linux is **[I]** and Ubuntu runners may need the sandbox setting adjusted. Pin versions on PRs so a Chrome release never breaks unrelated work. On failure upload a screenshot and the captured event log. Size M for Chrome, M for Firefox.

While editing CI: it runs twice for branch PRs (`[push, pull_request]`), uses actions v1, and never runs `build`.

## 10. One regression test per bug

Status is from `vt/src/bugs.test.tsx` on master code unless stated. "Fails" means the desired assertion fails today. Write each test in the same commit as its fix.

| Bug | Level | Test | Today |
|---|---|---|---|
| pushState clears the log | Hook/Main + e2e | Emit `onNavigated` for a same-document change; rows and pending requests stay. Then a real reload clears. e2e must include both, as only the browser proves how they are told apart | Fails |
| Request-object body (ky) | Hook + e2e | `requestBody: { error: 'Unknown error.' }`, then a devtools entry with `postData`; one row with body and status | Fails |
| Service worker mocked | Hook + e2e | Only `onRequestFinished`; one row | Fails |
| Service worker passthrough | Hook + e2e | webRequest reports tab -1 and devtools reports **twice** (`harness/diag-pass.log`); exactly one row | Fails in browser harness |
| Rails message, full message off | Component | `MessageView` with `{identifier, data}` and `showFullMessage={false}` renders the data | Throws |
| documentId | Unit | `parseGraphqlBody` accepts it; type persisted, name from `operationName`. Negative: ordinary JSON with a `documentId` field but no operation shape is rejected | Fails |
| Hash-URL persisted | Unit + hook | GET and POST `/graphql/<hash>/Name?variables=..`; negative: unrelated `/api/x?variables=` ignored | Fails |
| New-format `@defer` | Unit | `pending` + `incremental[{id}]` + `completed` gives merged data without protocol fields. Also `subPath`, `items` for streams, errors in `completed` | Fails, deferred data lost |
| Export while pending | Component | Share disabled, or payload marks the response as pending; never `body: {}` | Harness exports `{"body":{}}` |
| Anonymous query, only a fragment spread | Unit | `query { ...F } fragment F on Query { id }` returns an operation | Fails |
| Memory released on clear | Hook + e2e | Hook: hold `WeakRef`s to responses, clear, force GC (`--expose-gc`), all gone. e2e: heap after clear below an absolute ceiling | Harness: 406 MB → 405 MB after clear. Cause not established |

Found while testing, add the same way:

| Bug | Evidence |
|---|---|
| HAR result wipes requests captured meanwhile | `useNetworkMonitor.ts:405` |
| Base64 responses lose UTF-8 | `:299` |
| Identical requests finishing together | `:140-158` |
| Errors in a batched response not shown | `graphqlHelpers.ts:168-172` treats an array as an object |
| cURL not quoted for `'` in headers or bodies | `curlHelpers.ts:83,95`; existing test asserts the bug |
| `graphql-sse` messages rejected as non-GraphQL | `useGraphqlSubscriptions/utils.ts:54-79` |

Not established by these tests: pushState in e2e must confirm the browser signal, since the unit test assumes the fix can detect same-document navigation.

## 11. Uncommitted `useNetworkMonitor.test.ts` in the owner's working copy

Three tests, all importing `RESPONSE_BODY_TIMEOUT_MS`, which goes with the workaround.

- **"uses the devtools response when it arrives after webRequest completes": keep.** Remove the timer advance and the `isBodyUnavailable` assertion. It becomes the missing happy-path test; an equivalent passes on master **[V]**.
- **"marks a request that fails as cancelled": useful only if failure handling is kept.** Master has no `onErrorOccurred` listener, so failed requests stay pending. That is a genuine improvement separate from the Chrome 152 issue; decide on its own merits.
- **"settles a request from webRequest when devtools never reports it": drop.** Its first half (status from `onCompleted`) is worth keeping only if `onCompleted` stays.

Its `renderMonitor`, `startRequest` and `finishRequestInDevtools` helpers are a good start for section 7. Its single-slot listener map should not be reused.

## 12. Action lists, in order

**Delete (S)**
1. `searchService.test.ts:126-136` timing test.
2. `graphqlHelpers.test.ts:102-107` duplicate.
3. `jest.config.js`, `jest.setup.ts`.
4. `mock-requests.ts:729-830` dead WebSocket entries; unused emitter `mock-chrome.ts:22-24`.
5. `mock-server/ws-server.ts`, `tsconfig.tsbuildinfo`, `concurrently`.
6. Duplicate empty/error cases in `NetworkTable` or `Table`.

**Rewrite**
1. `NetworkPanel/index.test.tsx` (S)
2. `Main.test.tsx` on per-test scenarios and real settings storage (M)
3. `curlHelpers.test.ts` with correct quoting (S)
4. `ResponseRawView.test.tsx` with real highlighting (S)
5. `jwt.test.ts` with `toThrow` (S)
6. `networkHelpers.test.ts`: imports, real gzip, valid SSE (S)
7. `mock-chrome.ts` → fake (M), `mock-requests.ts` → scenarios (M)

**Move (S)**
1. `NetworkDetails/index.test.tsx` → `TracingView.test.tsx`
2. Five request factories → `aCompleteRequest`
3. Debugger emitters → fake Chrome
4. Copy-as-cURL trio → one test
5. Mocks out of `src/` so production code cannot import them

**Add**
1. `useNetworkMonitor` suite: happy path, order variations, HAR merge, unmount (M)
2. Regression tests in section 10 (M in total, with fixes)
3. Chrome smoke (M), then Firefox smoke (M)
4. `MessageView`, `ResponseView`, `NetworkDetails`, `useShareMessage` (M)
5. Settings and filters persistence, ErrorBoundary, highlight worker fallback (S)
6. Bundle check for fixture strings (S)

**Sequence in the upgrade plan**
1. Before upgrading anything: Chrome smoke test against today's build, happy-path hook test, repaired `NetworkPanel` tests. Without these the present suite would not notice a broken upgrade.
2. Vite + Vitest swap on React 17, Node 24 in CI.
3. Fake Chrome and scenarios; mocks out of the bundle.
4. React and Testing Library upgrade.
5. Bug fixes, each with its regression test. Firefox smoke becomes required when Firefox works.

## 13. Decisions for the owner

1. Is the Pokémon mock-server a deployed demo? If not, replace it.
2. What should Share do while a request is pending: disable (recommended) or label it?
3. Keep failed-request handling from the uncommitted work, separate from the workaround? Recommended yes.
4. Chrome smoke as a required PR check, Firefox optional at first? Recommended yes.
