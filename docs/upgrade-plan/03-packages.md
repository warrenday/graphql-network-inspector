# Phase 3: Packages

**Goal:** every package current, replaced or removed. One batch per commit, all checks green between batches.

**Needs:** phase 2. Several new versions are ESM only and do not work with Jest 27.

Versions are as of 2026-12-30; recheck before installing and pin exact versions. Full table: [research/deps.md](research/deps.md).

## Batches, in order

- [ ] **3.1 Remove unused:** `mergeby`, `util`, `web-streams-polyfill`, `@types/graphql`. Move `prettier` to dependencies, because it ships to users.
- [ ] **3.2 TypeScript 6.0.3.** Not 7.1: `typescript-eslint` needs below 6.1. Replace `target: es5`, `moduleResolution: node` and `baseUrl`. Declare `children` explicitly on components (about 34 errors).
- [ ] **3.3 `@types/chrome` 0.3.** Renames only, no runtime change (about 40 errors).
- [ ] **3.4 ESLint 10** flat config with `typescript-eslint` 8 and `eslint-plugin-react-hooks` 7. Keep today's rules first, plus unused variables. Lint every file: today's script misses most of them.
- [ ] **3.5 Highlighting.** Import highlight.js core with only `json` and `graphql`. This takes it from 896 KB, shipped twice, to 21 KB.
- [ ] **3.6 GraphQL.** `graphql` 16.16, and `parse` in place of `graphql-tag`, which caches every query for as long as the panel is open.
- [ ] **3.7 Small libraries.** `crypto.randomUUID()` for `uuid` and `uniqid`; `pretty-bytes` 7; `pretty-ms` 10; `regex-parser` 2.3; own debounce for `ts-debounce`; `classnames` 2.5; `dedent` 1.7. **Check** that graphdev.app accepts the new session ID format.
- [ ] **3.8 Prettier 3.** `format` is async only. Format inside the highlight worker and show plain text until it is ready. Do not use graphql's `print`: it drops comments.
- [ ] **3.9 Replace react-table with a plain typed table.** No feature beyond rows and columns is used. This also fixes the main memory problem (#132): 600 requests of 100 KB went from 403 MB to 82 MB in a trial. Add a memory check to the smoke tests.
- [ ] **3.10 `react-virtual` → `@tanstack/react-virtual` 3** for the tracing view.
- [ ] **3.11 `@notdutzi/react-json-view` → `@microlink/react-json-view`.** Same props and class names.
- [ ] **3.12 React 19.** Move together: `react`, `react-dom`, both `@types`, Testing Library 16, `@testing-library/dom`, `createRoot`, removal of `@testing-library/react-hooks` and `resolutions`. Skip 18 as a stop; use 18.3.1 only to track down a regression.
  - Run the race test.
  - Send a burst of real requests in Chrome and count the rows.
  - Check StrictMode does not flash the debugging banner.
  - Remeasure memory after Clear.
- [ ] **3.13 Headless UI 2.** Check the popover by keyboard.
- [ ] **3.14 Split pane.** Replace `react-split-pane` 0.1 with `react-resizable-panels`, which has a keyboard-accessible divider and needs React 18+. The alternative is `react-split-pane` 3. Render one stable layout so the table never remounts: that is what makes the list jump to the bottom when a row is clicked (B1).
- [ ] **3.15 `copy-to-clipboard` 4,** or a small helper. It tries `navigator.clipboard` first, which DevTools may block, so test in a real panel. Only show "Copied!" after it succeeds.
- [ ] **3.16 `graphql` 17,** once it has been out for a while. 17.2.0 was a day old at the time of the audit.
- [ ] **3.17 Clean up types.** Remove `@types` packages whose library is gone or ships its own types.
- [ ] **3.18 `mock-server`** (can happen any time). Next 14 has a critical advisory. Upgrade it, remove `@urql/exchange-graphcache` and `concurrently`, declare `wonka`.

**Kept as is:** `mark.js` is abandoned but works, and nothing else is a drop-in replacement.

**Security:** 243 known advisories today, 5 of them in production packages and none that look exploitable here. Rerun the audit at the end and record what is left.

**Done when:** nothing is outdated without a written reason, the visual baseline still matches, and all checks pass.
