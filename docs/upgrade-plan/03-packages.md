# Phase 3: Packages

**Goal:** every package current, replaced or removed. One batch per commit, all checks green between batches.

**Needs:** phase 2. Several new versions are ESM only and do not work with Jest 27.

Versions are as of 2026-12-30; recheck before installing and pin exact versions. Full table: [research/deps.md](research/deps.md).

## Batches, in order

- [x] **3.1 Remove unused:** `mergeby`, `util`, `web-streams-polyfill`, `@types/graphql`. Move `prettier` to dependencies, because it ships to users.
- [x] **3.2 TypeScript 6.0.3.** Not 7.1: `typescript-eslint` needs below 6.1. Replace `target: es5`, `moduleResolution: node` and `baseUrl`. Declare `children` explicitly on components (about 34 errors).
- [x] **3.3 `@types/chrome` 0.3.** Renames only, no runtime change (about 40 errors).
- [x] **3.4 ESLint 10** flat config with `typescript-eslint` 8 and `eslint-plugin-react-hooks` 7. Keep today's rules first, plus unused variables. Lint every file: today's script misses most of them.
- [x] **3.5 Highlighting.** Import highlight.js core with only `json` and `graphql`. This takes it from 896 KB, shipped twice, to 21 KB.
- [x] **3.6 GraphQL.** `graphql` 16.16, and `parse` in place of `graphql-tag`, which caches every query for as long as the panel is open.
- [x] **3.7 Small libraries.** `crypto.randomUUID()` for `uuid` and `uniqid`; `pretty-bytes` 7; `pretty-ms` 10; `regex-parser` 2.3; own debounce for `ts-debounce`; `classnames` 2.5; `dedent` 1.7. **Check** that graphdev.app accepts the new session ID format.
- [x] **3.8 Prettier 3.** `format` is async only. Format inside the highlight worker and show plain text until it is ready. Do not use graphql's `print`: it drops comments.
- [x] **3.9 Replace react-table with a plain typed table.** No feature beyond rows and columns is used. This also fixes the main memory problem (#132): 600 requests of 100 KB went from 403 MB to 82 MB in a trial. Add a memory check to the smoke tests.
- [x] **3.10 `react-virtual` → `@tanstack/react-virtual` 3** for the tracing view.
- [x] **3.11 `@notdutzi/react-json-view` → `@microlink/react-json-view`.** Same props and class names.
- [x] **3.12 React 19.** Move together: `react`, `react-dom`, both `@types`, Testing Library 16, `@testing-library/dom`, `createRoot`, removal of `@testing-library/react-hooks` and `resolutions`. Skip 18 as a stop; use 18.3.1 only to track down a regression.
  - Run the race test.
  - Send a burst of real requests in Chrome and count the rows.
  - Check StrictMode does not flash the debugging banner.
  - Remeasure memory after Clear.
- [x] **3.13 Headless UI 2.** Check the popover by keyboard.
- [x] **3.14 Split pane.** Replace `react-split-pane` 0.1 with `react-resizable-panels`, which has a keyboard-accessible divider and needs React 18+. The alternative is `react-split-pane` 3. Render one stable layout so the table never remounts: that is what makes the list jump to the bottom when a row is clicked (B1).
- [x] **3.15 `copy-to-clipboard` 4,** or a small helper. It tries `navigator.clipboard` first, which DevTools may block, so test in a real panel. Only show "Copied!" after it succeeds.
- [ ] **3.16 `graphql` 17,** once it has been out for a while. 17.2.0 was a day old at the time of the audit.
- [x] **3.17 Clean up types.** Remove `@types` packages whose library is gone or ships its own types.
- [x] **3.18 `mock-server`** (can happen any time). Next 14 has a critical advisory. Upgrade it, remove `@urql/exchange-graphcache` and `concurrently`, declare `wonka`.

**Kept as is:** `mark.js` is abandoned but works, and nothing else is a drop-in replacement.

**Security:** 243 known advisories today, 5 of them in production packages and none that look exploitable here. Rerun the audit at the end and record what is left.

## Results (2026-12-30)

**Behind on purpose**

| Package | Now | Latest | Why |
|---|---|---|---|
| `graphql` | 16.16.0 | 17.2.0 | 17.2.0 is a day old. Step 3.16 stays open |
| `typescript` | 6.0.3 | 7.1.2 | `typescript-eslint` needs below 6.1 |
| `tailwindcss`, `@tailwindcss/forms`, `tailwind-merge` | 3, 0.5.0, 1 | 4, 0.5.11, 3 | Phase 4. The last Tailwind 3 release alone already moves the local search bar |

**Security:** no known advisories in production packages, and 15 in development tools (5 high, 10 moderate; it was 243 in total). They come through WXT and Tailwind 3. `mock-server` has none.

**Memory:** 200 responses of 100 KB (20 MB) use 24 MB, down from 62 MB. The smoke test fails above 40 MB. After Clear, memory is still only released on the next update, the same as on React 17.

**Found on the way**
- React 19 broke following new requests to the bottom of the list. No test covered it; the smoke test does now.
- Copy as cURL failed for binary bodies because it used Node's `Buffer`. Fixed.
- `RequestView` built a class name from pieces (S2 in phase 4), and it only worked because an unrelated component used the same class. Fixed here.
- Steps 3.14 and 7.11: the list no longer jumps when a request is opened (B1).
- `mock-server` hot reload never connected, because the GraphQL WebSocket server refused every other connection. Fixed.
- `graphdev.app` never reads the session ID, so the new format is safe.

**Accepted screenshot change:** the six local search images differ by up to 150 pixels, where the search bar's shadow no longer spills onto the list. The baseline has the new ones.

**Done when:** nothing is outdated without a written reason, the visual baseline still matches, and all checks pass.
