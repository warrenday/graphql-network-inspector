# Phase 6: Code quality

**Goal:** a structure where the later fixes are small. No intended change in behaviour unless a step says so.

**Needs:** phase 5. Detail and line numbers: [research/code.md](research/code.md) (bugs are its C numbers, refactors its R numbers).

## Target shape

```
src/
  app/          entry, providers, theme
  capture/      browser adapters, request store, matching, subscriptions
  graphql/      parsing, operations, errors, incremental, SSE
  features/     network, search, toolbar, share, settings
  components/   reusable UI
  lib/          headers, json, decode, curl, jwt
```

Move a file only when a step below already touches it.

## Steps

- [x] **6.1 Split `networkHelpers.ts`** (619 lines) into bodies, multipart, SSE and headers. Add one `getHeader()` for the lookup repeated five times. (R5)
- [x] **6.2 One GraphQL parser.** `parseGraphqlRequest(body)` returns the operations or `null`, replacing three copies. Ordinary requests stop throwing and logging errors. (R6, C9)
- [x] **6.3 Request store outside React.** Update only when a visible row changes. Drop non-GraphQL requests and raw upload bytes straight away: today 100 uploads of 1 MB stay in memory with nothing on screen. Also fixes the 25 ms cost of every unrelated request at 600 rows. (R7)
- [x] **6.4 Capture interface.** Adapters turn browser events into plain data, chosen by which APIs exist, not by browser name. Nothing beyond them sees a `chrome` type. This is what makes Firefox possible. (R8)
- [x] **6.5 Response model.** Keep the full raw text, record whether it streamed as `@defer` or SSE, and parse errors once. (R10, C22)
- [x] **6.6 One stored-setting hook** for user settings and filters. Fixes two quick changes losing one, and changes made before loading being lost. (R12, C25, C26)
- [x] **6.7 Shared subscription listener.** Merge the repeated WebSocket and SSE code. (R13)
- [x] **6.8 Remove duplicates:** two copy buttons, two find shortcuts, four filter buttons, the reimplemented debounce, and the search result type written out four times.
- [x] **6.9 Delete dead code:** `compareHeaders`, `useInterval`, `useOperatingSystem`, `MockIcon`, `public/highlight.js/`, unused props, old notes and commented code.
- [x] **6.10 Tighten types.** Remove `any` from the incremental helpers and the double casts in the subscription code.
- [x] **6.11 Consistency, as separate mechanical commits:** format everything with Prettier and check it in CI; `@/` imports across folders; named exports; one interface naming rule; no `React.FC`.
- [x] **6.12 Update `CLAUDE.md` and the README** to describe the result.

**Leave alone:** the many small context providers, and the highlight worker's timeout logic. Both are fine.

**Done when:** no capture code depends on React, no UI code touches `chrome`, and 600 small requests stay under about 40 MB.

## Results (2026-12-30)

- Capture is plain TypeScript behind one interface, `ICapturePlatform`. Lint keeps `chrome` out of everything else.
- Memory, measured in Chrome 159 after garbage collection:

  | | Phase 5 | Now |
  |---|---|---|
  | 600 small requests | 15 MB | 13 MB |
  | then 100 uploads of 1 MB, not GraphQL | +100 MB | +0 MB |
  | after Clear | 10 MB + the 100 MB | 8 MB |

- 279 unit tests pass and 14 are marked as known bugs, down from 19. 44 tests pass in real Chrome.
- Screenshots match, apart from one intended change: a batch with an error in a later operation is now flagged.

**Bugs that went away with the code that caused them**
- Subscriptions: C8, C15, C16 (#200), C17, C18, C19, C30.
- Requests: compressed bodies now appear, C12, C13, C23, C31, C32.
- Raw tab: C5 and C6, planned for 7.8. Export: C27.
- Find shortcut: C29, planned for 7.18.

**Changed from the plan**
- Every file moved, not only those a step touched. Half in each layout would have been harder to follow.
- The Raw tab shows the response as received. For streams that is the protocol text; the Response tab has the merged result.
