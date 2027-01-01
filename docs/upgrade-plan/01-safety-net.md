# Phase 1: Safety net

**Goal:** make sure a broken upgrade cannot pass unnoticed. Everything here lands on today's stack (craco, Jest, React 17).

**Why first:** all 197 tests on `master` pass, but the six `NetworkPanel` tests still pass with filtering, clear and preserve log broken on purpose. Live capture has no test at all, and the React upgrade is known to break it silently.

Detail: [research/tests.md](research/tests.md) sections 2, 3, 9 and 12.

- [ ] **1.1 Fix `useLatestState`.** Work out the next value from the ref, write the ref, then set state. Add the race test first and see it fail under batching. Without this, React 18+ captured 0 of 20 requests arriving in one task. Start from `prototypes/tests/useLatestState.fixed.ts.txt` and `race.test.tsx.txt`.
- [ ] **1.2 Test live capture.** Cover `onBeforeRequest` → headers → `onRequestFinished` → a row with a response, plus events in a different order and unmounting halfway.
- [ ] **1.3 Rewrite `NetworkPanel/index.test.tsx`.** Its assertions check promises, not results. Prove each new test fails when the feature is broken.
- [ ] **1.4 Rewrite the other tests that cannot fail:** `ResponseRawView.test.tsx`, `jwt.test.ts`.
- [ ] **1.5 Chrome smoke test.** Load the built extension in a pinned Chrome for Testing, open the panel, and check:
  - it opens without the error screen
  - a query appears with status and response body
  - reload clears; Preserve Log keeps

  Use Puppeteer's `page.openDevTools()`. Selecting our panel needs one private DevTools import, so keep that in a single helper. Start from `prototypes/tests/chrome.mjs`.
- [ ] **1.6 Visual baseline.** Take light and dark screenshots at 400, 700 and 1400px (`prototypes/ui/shoot.js`). Phases 2 to 4 must match them.
- [ ] **1.7 Delete dead weight:** the wall-clock test in `searchService.test.ts:126-136`, the duplicate at `graphqlHelpers.test.ts:102-107`, and the unused `jest.config.js` and `jest.setup.ts`.

**Done when:** breaking capture, filtering, clear or preserve log each turns a test red, and the smoke test passes against today's build.
