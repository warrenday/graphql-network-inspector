# Phase 5: Tests, fixtures and mock data

**Goal:** one set of realistic fixtures and one proper fake Chrome, shared by unit tests, browser-tab mode and end-to-end tests.

**Why here:** phase 6 rebuilds the capture code, and that is only safe on good fixtures. Detail: [research/tests.md](research/tests.md) sections 3 to 9.

- [x] **5.1 Fake Chrome.** `createFakeChrome()` returns a fresh instance per test, with real listener behaviour, working storage, debugger, navigation and messaging, and a Firefox option without `webRequest` or `debugger`. Today `removeListener` removes *everyone's* listeners, and state leaks between tests.
- [x] **5.2 Scenarios.** Describe each exchange once, as it appears on the wire. Adapters derive what each browser API reports. Starting set: named query, mutation, anonymous query, GraphQL error, HTTP 500, network failure, pending, batch, GET, persisted (three kinds), Request object, service worker passthrough and mocked, gzip, multipart upload, non-English text, `@defer` old and new, SSE, WebSocket with two subscriptions, Rails, tracing, 2 MB response, quotes in the query, 307 redirect, non-JSON error page.
- [x] **5.3 Builders.** One `aCompleteRequest()` replaces five copies. Unique IDs, fixed clock.
- [x] **5.4 Move the mocks out of `src/`.** They ship to users today, and production falls back to fake data if the DevTools API is missing. Load them only in development, make production fail clearly, and add a check that no fixture text is in the build.
- [x] **5.5 Fix browser-tab mode.** Pressing `1` adds 12 identical `getMovieQuery` rows because every fixture shares one request ID. Replay real scenarios instead.
- [x] **5.6 Test server.** One small Node server for the scenarios, with a page that has a button for each. Used by end-to-end and manual testing.
- [x] **5.7 Tidy existing tests:**
  - Rewrite `Main.test.tsx` on scenarios and real storage.
  - Rewrite `curlHelpers.test.ts`, which currently asserts broken quoting.
  - Fix `networkHelpers.test.ts`: real gzip, valid SSE, normal imports.
  - Merge the three copy-as-cURL files into one.
  - Rename `NetworkDetails/index.test.tsx` to `TracingView.test.tsx`; that is what it tests.
  - Share one `AppProviders` between the app and the tests.
  - Fold the repeated Search, `LocalSearchInput`, `NetworkTable` and `Table` cases.
- [x] **5.8 Fill the gaps:** `MessageView`, `ResponseView`, `NetworkDetails`, sharing, settings persistence, error boundary, highlight worker fallback, debugger attach and detach, gzip.
- [x] **5.9 Fail tests on unexpected console errors.**
- [x] **5.10 `mock-server` clean-up.** The same schema exists four times; keep one. Delete `ws-server.ts` and the committed `tsconfig.tsbuildinfo`.
- [x] **5.11 End-to-end in CI.** Chrome on every PR. Firefox reporting only until phase 9. A weekly run against beta browsers gives early warning, not a reason to add workarounds. Linux has not been tried yet.

Changed after phase 10: CI now fails below 90% of lines, statements and functions, or 85% of branches. The original advice was: no overall coverage target. If a gate is wanted, set floors for the capture and GraphQL parsing files only.

**Done when:** no fixture is defined twice, no fixture ships, and each scenario can be run in all three places.

## Results (2026-12-30)

- 30 kinds of request, three WebSocket conversations and two kinds of event stream are each described once in `test/scenarios.ts`.
- The fake Chrome is checked against a real one. `e2e/scenarios.test.mjs` runs every scenario in both and compares what they report.
- 269 unit tests, 19 of which are marked as known bugs. Those start failing as soon as the bug is fixed, so they cannot be forgotten.
- 44 tests in real Chrome, which also pass on the Chrome 161 beta. All 120 screenshots are unchanged on the new scenarios.
- No test data is in the extension, and a test keeps it that way.

**Known bugs, now each with a failing test for phase 8**
- Live requests: persisted queries by document id or by address, `Request` objects, service workers (passthrough and mocked), compressed bodies, non-English text sent as binary, redirects (shown twice). All but `Request` objects and mocked service workers also fail when loaded from history.
- cURL: quotes in the body or in a header.
- Subscriptions: event streams with one subscription each, and Rails messages with "full message" off, which crashes the panel.
- The `@defer` format of graphql-js 17.

**Fixed on the way**
- `getRequestBody` did not wait for the body, so its own error handling never ran.

**Changed from the plan**
- 5.1: no Firefox option in the fake yet. Phase 9 adds it, once it is known what Firefox really reports.
- 5.11: Firefox joins CI in phase 9. The weekly run against beta Chrome is there, but GitHub only runs it once it is on `master`.
