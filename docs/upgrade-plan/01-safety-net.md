# Phase 1: Safety net

**Goal:** make sure a broken upgrade cannot pass unnoticed. Everything here lands on today's stack (craco, Jest, React 17).

**Why first:** all 197 tests on `master` pass, but the six `NetworkPanel` tests still pass with filtering, clear and preserve log broken on purpose. Live capture has no test at all, and the React upgrade is known to break it silently.

Detail: [research/tests.md](research/tests.md) sections 2, 3, 9 and 12.

- [x] **1.1 Fix `useLatestState`.** Work out the next value from the ref, write the ref, then set state. Add the race test first and see it fail under batching. Without this, React 18+ captured 0 of 20 requests arriving in one task. Start from `prototypes/tests/useLatestState.fixed.ts.txt` and `race.test.tsx.txt`.
- [x] **1.2 Test live capture.** Cover `onBeforeRequest` → headers → `onRequestFinished` → a row with a response, plus events in a different order and unmounting halfway.
- [x] **1.3 Rewrite `NetworkPanel/index.test.tsx`.** Its assertions check promises, not results. Prove each new test fails when the feature is broken.
- [x] **1.4 Rewrite the other tests that cannot fail:** `ResponseRawView.test.tsx`, `jwt.test.ts`.
- [x] **1.5 Chrome smoke test.** Load the built extension in a pinned Chrome for Testing, open the panel, and check:
  - it opens without the error screen
  - a query appears with status and response body
  - reload clears; Preserve Log keeps

  Use Puppeteer's `page.openDevTools()`. Selecting our panel needs one private DevTools import, so keep that in a single helper. Start from `prototypes/tests/chrome.mjs`.
- [x] **1.6 Visual baseline.** Take light and dark screenshots at 400, 700 and 1400px (`prototypes/ui/shoot.js`). Phases 2 to 4 must match them.
- [x] **1.7 Delete dead weight:** the wall-clock test in `searchService.test.ts:126-136`, the duplicate at `graphqlHelpers.test.ts:102-107`, and the unused `jest.config.js` and `jest.setup.ts`.

## What was built

- `yarn test:e2e`: three tests in real, pinned Chrome (159) against `build/`: a live query with status and response, a large highlighted response, and reload with and without Preserve Log. About 4 seconds. Passed 40 times in a row.
- `yarn test:visual --save` and `yarn test:visual`: 90 screenshots (15 states, dark and light, three widths) and a comparison. About 16 seconds. Images are git-ignored because text renders differently per machine.
- Thirteen features were broken on purpose, and the unit tests caught each one. Three broken builds were caught by the smoke test.

## Found on the way

- Chrome can report a reload after the new page's first request, and the panel then drops that request (4 of 20 reloads). Added to #205 in phase 8. The smoke test waits for the event until then.

**Done when:** breaking capture, filtering, clear or preserve log each turns a test red, and the smoke test passes against today's build.
