# Dependency audit and upgrade path

Date 2026-12-30. Source: clean clone of master (0017c85). Registry data was queried live.
Tags: **[V]** verified (registry query, install, typecheck, test run or bundle inspection). **[I]** inferred from reading code or docs, not run.
Test beds are in `scratchpad/proto-deps/`: `app` (all latest), `rt` / `rt18` / `rt17` (current libs on React 19.3.1 / 18.3.1 / 17.0.2), `audit`, `mock-audit`.
Nothing was tried in a real Chrome or Firefox DevTools panel. Items needing that are marked **[browser check]**.

## 1. Findings that should shape the plan

### 1.1 React 18+ silently drops captured requests until `useLatestState` is fixed [V]
`src/hooks/useLatestState.ts:18-30` updates its ref *inside* the setState updater. React 17 runs that updater synchronously outside React events, so `getState()` is right immediately. With `createRoot` updates are batched and the updater runs at render time.
`useNetworkMonitor.ts:207-214` reads `getLatestRequests()` in `onBeforeSendHeaders` and returns for good if the request is not there yet.

Ran the real hook with 20 requests, mocked listeners, jsdom, 3 runs each, identical results:

| React | each event in its own macrotask | events in the same task |
|---|---|---|
| 17.0.2 | 20/20 captured | 20/20 |
| 18.3.1 | **19/20** | **0/20** |
| 19.3.1 | **19/20** | **0/20** |
| all three, with fix | 20/20 | 20/20 |

How often Chrome delivers events closely enough to trigger this was not measured. **The existing suite passes on 18 and 19 despite the bug**, so it will not warn us.

Fix, tested on 17/18/19 (`proto-deps/useLatestState.fixed.ts`): compute from the ref, write the ref, then set state.
```ts
const next = typeof newState === 'function' ? (newState as (s: T) => T)(latestStateRef.current) : newState
latestStateRef.current = next
setState(() => next)
```
Land this first, on React 17, with `proto-deps/rt/src/zz.race.test.tsx` adapted as the regression test.

### 1.2 TypeScript: go to 6.0.3, not 7.1.2 [V]
- `latest` is 7.1.2, but `typescript-eslint` 8.79.0 needs `typescript >=4.8.4 <6.1.0`. It has a separate `@typescript/native` peer for running 7 alongside.
- TS 6 reports `target: es5`, `moduleResolution: node` and `baseUrl` as deprecated errors; TS 7 removes them. All three are in `tsconfig.json`. TS 7 also needs `./` in `paths`.
- With a modern tsconfig, TS 6.0.3 and 7.1.2 gave the same errors on this code (same files and codes), so 7 is a cheap later step.

### 1.3 All latest packages at once: 106 type errors, in four groups [V]
| Group | Count | Fix |
|---|---|---|
| `@types/chrome` renames and stricter listeners | ~40 | section 4 |
| Implicit `children` on `React.FC` | ~34 | declare `children` in props; can be done on React 17 |
| Replaced libraries (table, virtual, split-pane, json-view, react-hooks) | ~26 | goes with each replacement |
| Individual | 6 | `CodeView.tsx:46` async format; `OverflowPopover/index.tsx:81` ref callback returns a value; `gzip.ts:35` needs `Uint8Array<ArrayBuffer>`; `index.tsx:6` ReactDOM.render; `setupTests.ts:5` jest-dom/extend-expect; `test-utils.tsx:24` wrapper children type |

Counts come from pattern-matching the output, so treat the split as approximate.

### 1.4 Bundle waste [V]
- `highlight.js` is imported whole (`useHighlight/index.ts:2`, `worker.ts:1`). All 194 `registerLanguage` calls appear in **both** main and worker chunks. Only json and graphql are used. Core plus those two is 21 KB against 896 KB, twice.
- Mock data ships to users. `chromeProvider.ts:1` statically imports `mock-chrome.ts`, which pulls in `mock-requests.ts` (22 KB source), `eventemitter3`, and a global keydown handler for the `1` key. Confirmed in the production main chunk.
- Current build: main 2.13 MB (607 KB gzip), worker 1.06 MB (303 KB gzip).

### 1.5 Undeclared or misplaced [V]
- `prettier` runs in the shipped app (`useFormattedCode.ts:1-2`) but is a devDependency. Move to dependencies.
- `@testing-library/react-hooks` and `dotenv` are in dependencies but never ship.
- `eventemitter3` is a dependency only because of the mocks.
- `wonka` is imported in mock-server (`lib/sseExchange.ts:4`, `lib/ssePostExchange.ts:4`) but undeclared; it arrives through urql.

## 2. Root: runtime dependencies

| Package | Installed | Latest (published) | State / peers | Used at | Verdict |
|---|---|---|---|---|---|
| react, react-dom | 17.0.2 | 19.3.1 (2026-10-14) | active | everywhere; root at `index.tsx:6` | **Upgrade** to 19, section 3 |
| @headlessui/react | 1.6.0 | 2.2.10 (2026-04-07) | active; React 18/19 | `Popover/index.tsx:1` only | **Upgrade** with or just after React 19. `Popover.Overlay` is deprecated but still worked [V]; rename to `PopoverBackdrop`. 15 KB to 76 KB. A native popover would be smaller if the UI sweep wants it [I] |
| @notdutzi/react-json-view | 1.21.12 | same (2021-10-16) | abandoned; React <=17 | `CodeView/JsonView.tsx:1` | **Replace** with `@microlink/react-json-view` 1.31.67 (2026-12-29, React >=15). Same props and `.react-json-view` class; rendered on React 19 [V]. `react-json-view-lite` is 5 KB vs 113 KB but is a different look and API [I] |
| @testing-library/react-hooks | 8.0.1 | same (2022-06-18) | dead; React <=17 | `useUserSettings.test.ts:1`, `useCopyCurl.test.ts:1`, `useGraphqlSubscriptions.test.ts:1` | **Remove**. `renderHook` from `@testing-library/react` 16; import swap was enough [V] |
| classnames | 2.3.1 | 2.5.1 (2023-12-29) | stable | `Tabs/index.tsx:2` | **Upgrade**, or drop for `twMerge` (one call site) |
| copy-to-clipboard | 3.3.1 | 4.0.2 (2026-04-24) | active | `useCopy.ts:2` | **Upgrade last, with a check**. v4 is async, tries `navigator.clipboard` first and falls back to `execCommand` after the await. DevTools panels may block the clipboard API **[browser check, Chrome and Firefox]**. Also `useCopy.ts:23` shows "Copied!" before copying; v4 returns a success boolean to use instead. Until then take the latest 3.x |
| dotenv | 16.3.1 | 18.0.10 (2026-11-09) | active | `scripts/set-manifest-content-script.js:2` | **Remove** if the build tool's env loading or Node `--env-file` covers it; otherwise devDependency |
| eventemitter3 | 5.0.1 | 5.0.4 (2026-01-19) | active | `mocks/mock-chrome.ts:2` | **Move to dev** once mocks are out of the bundle |
| graphql | 16.3.0 | 17.2.0 (2026-12-29); 16.16.0 newest 16.x | active; 17 needs Node 22/24/26+ | `types.ts:1`, `graphqlHelpers.ts:1` (types only) | **Upgrade** to 16.16 now, 17 later. 17.2.0 was one day old at audit |
| graphql-tag | 2.12.6 | 2.13.0 (2026-12-10) | active | `graphqlHelpers.ts:2,68` | **Replace** with `parse` from `graphql`. `gql` is meant for static queries: it warns on duplicate fragment names [V] and caches every query for the life of the panel [I]. Accept/reject matched on 5 sample inputs [V] |
| highlight.js | 11.5.1 | 11.13.0 (2026-12-15) | active | `useHighlight/index.ts:2`, `worker.ts:1` | **Upgrade, import core only**. GraphQL output identical; JSON now nests `true/false/null` as literal > keyword, colour should not change [V output, I colour] |
| mark.js | 8.11.1 | same (2018-01-11) | abandoned, works | `useMark.ts:2` | **Keep** for now. It edits DOM that React owns in `HeaderList.tsx`, a crash risk already present [I]. Later option: CSS Custom Highlight API |
| mergeby | 2.0.1 | same (2020-10-06) | owner's own package | nowhere | **Remove** |
| pretty-bytes | 5.6.0 | 7.2.0 (2026-09-26) | ESM only | `NetworkTable/index.tsx:2` | **Upgrade** after Jest is gone. Same output on 10 sample values [V] |
| pretty-ms | 7.0.1 | 10.0.0 (2026-10-14) | ESM only, Node 22 | `NetworkTable/index.tsx:3` | **Upgrade** after Jest is gone. One difference in 15 values: 999.6 gives `999ms`, was `1000ms` [V] |
| react-split-pane | 0.1.92 | 3.3.0 (2026-10-26) | active again; React 17-19 | `Layout/SplitPaneLayout.tsx:2`; CSS `index.css:58-95` | **Upgrade** (same package, rewritten). Named exports, `split="vertical"` becomes `direction="horizontal"`, sizes move to `<Pane>`, `.Resizer`/`.Pane2` CSS must be rewritten. Needs `ResizeObserver`, which jsdom lacks, so my render test failed **[browser check]** |
| react-table | 7.7.0 | 7.8.0 (2022-05-16) | superseded; React <=18 | `Table/index.tsx:7` | **Remove** for a plain `<table>`. Only `useTable` with 5 fixed columns; no sort, filter or resize. On React 18.3+ its key spread logs an error [V]. If sorting is planned, use `@tanstack/react-table` 9.3.8 (React >=18, different API) |
| react-virtual | 2.10.4 | same (2022-01-21) | superseded; React <=17 | `useVirtualization.ts:1`, `useTracingVirtualization.ts`, `TracingVisualization.tsx:11,29` | **Replace** with `@tanstack/react-virtual` 3.15.6 (React 16.8-19). `size` to `count`, `parentRef` to `getScrollElement`, `totalSize`/`virtualItems` become methods. `useTracingVirtualization.ts:27` spreads the result, which will not carry class methods [I] |
| regex-parser | 2.2.11 | 2.3.2 (2026-12-04) | active | `NetworkPanel/index.tsx:2,45` | **Upgrade**. `/foo/zz` was a literal match, now becomes `/foo/`; `d` and `v` flags are dropped [V] |
| tailwind-merge | 1.10.0 | 3.7.3 (2026-12-01) | active; 3.x targets Tailwind 4 [I] | `Button/index.tsx:1,36` | **Upgrade together with Tailwind 4** |
| ts-debounce | 4.0.0 | 5.0.1 (2026-04-21) | active | `helpers/debounce.ts:1`, used by `useBoundingRect.ts:27` | **Remove**; a few lines in the existing helper |
| uniqid | 5.4.0 | same (2021-08-18) | abandoned | `useShareMessage.tsx:2,46` | **Replace** with `crypto.randomUUID()`. The share site must accept the new sessionId format **[check]** |
| uuid | 8.3.2 | 14.0.3 (2026-10-10) | <=10 unsupported; 14 ESM only | `useNetworkMonitor.ts:2,251,368,374` | **Replace** with `crypto.randomUUID()`. Extension pages are secure contexts [I]; works under the new test setup [V], old Jest 27 jsdom probably lacks it [I] |

## 3. React 17 to 19 in this code

Current libs plus React 19.3.1 plus RTL 16.3.3 under Vitest: **all existing tests pass** after mechanical edits (`jest` to `vi`, `renderHook` import, inline `require('./networkHelpers')` to imports, default export in the copy-to-clipboard mock) [V]. Same on 18.3.1 [V]. Yarn 1 only warns about peers [V].

| Topic | Where | Finding |
|---|---|---|
| createRoot | `index.tsx:6` | Required; `ReactDOM.render` is gone |
| Batching | `useLatestState.ts` | Section 1.1 |
| StrictMode double effects (dev only) | `index.tsx:7` | Confirmed mount, unmount, mount [V]. Listener hooks clean up; `isMountedRef` is reset on mount. Dev effects: `getHAR` runs twice and `handleHAREntries` (`useNetworkMonitor.ts:405`) *replaces* the list, so a late HAR can overwrite live requests. That race exists today too [I]. Debugger attach, detach, attach may log warnings and flash the debugging banner **[browser check]** |
| Impure updater | `useOperationFilters.tsx:43-49` | Writes to storage inside a setState updater; StrictMode writes twice. Harmless, worth moving out [I] |
| Refs read in render | `useGraphqlSubscriptions.ts:92-100`, `usePrevious.ts:8` | Work today; flagged by the newer hooks lint rules [V] |
| React.FC children | `useNetworkTabs.tsx:18`, `useRequestViewSections.tsx:16`, `useSearch.tsx:16`, `DelayedLoader:18`, `Badge`, `CloseButton`, `Dot`, `Header`, `PanelSection`, `RequestView`, `SearchResults`, `ErrorBoundary:76` | Type-only; do first on React 17 |
| Ref callback return | `OverflowPopover/index.tsx:81` | Use `{ itemRefs.current[index] = el }` |
| Test `act` | `Main.test.tsx:6` | Import from `@testing-library/react`; the `react-dom/test-utils` one still works but warns |
| forwardRef | `Textfield:13`, `OverflowPopover:16` | Still works; optional cleanup |
| resolutions | `package.json` | Pins `@types/react` 17.0.35. Must be deleted in the same commit |

React 18.3 as a stop gives no protection from 1.1 and nearly the same work. Go straight to 19, keeping 18.3.1 as a bisect aid.

## 4. Root: devDependencies and resolutions

| Package | Installed | Latest (published) | Verdict and notes |
|---|---|---|---|
| @craco/craco | 6.4.3 | 7.1.0 (2023-03-11) | **Remove** with the build move. Only for react-scripts 5 |
| react-scripts | 5.0.1 | same (2022-04-12) | **Remove**. Source of most advisories; caps TypeScript at 4. Also takes `eslintConfig` in package.json and `react-app-env.d.ts` |
| copy-webpack-plugin | 6.4.1 | 14.0.0 (2026-03-02) | **Remove** with webpack |
| @tailwindcss/forms | 0.5.0 | 0.5.11 (2025-12-17) | **Upgrade**; supports Tailwind 3 and 4 |
| tailwindcss | 3.0.24 | 4.3.5 (2026-11-06) | **Upgrade** in its own batch, with tailwind-merge and a `@tailwindcss/vite` or `@tailwindcss/postcss` plugin |
| autoprefixer | 9.8.8 | 10.7.1 (2026-11-27) | **Remove** with Tailwind 4 [I] |
| postcss | 8.4.12 | 8.5.35 (2026-12-11) | **Remove** as a direct dep if using `@tailwindcss/vite` [I] |
| typescript | 4.6.3 | 7.1.2 (2026-12-17) | **Upgrade to 6.0.3**, section 1.2 |
| eslint | 8.57.0 | 10.17.0 (2026-12-11) | **Upgrade**, flat config. Node 20.19 / 22.13 / 24+ |
| @typescript-eslint/eslint-plugin, parser | 7.6.0 | 8.79.0 (2026-12-28) | **Replace** both with `typescript-eslint` 8.79.0 |
| eslint-plugin-react-hooks | 4.6.0 | 7.1.1 (2026-04-17) | **Upgrade**, keep today's two rules first |
| @testing-library/jest-dom | 5.16.4 | 8.0.0 (2026-11-19) | **Upgrade** with the runner. `extend-expect` is gone; use `/vitest`. Optional peer `vitest >=5 <6`; Node 22+ |
| @testing-library/react | 12.1.5 | 16.3.3 (2026-08-27) | **Upgrade with React 19** (React 18+ only). Add `@testing-library/dom` 10.4.2, now a peer |
| @types/jest | 26.0.24 | 30.0.0 (2025-06-16) | **Remove** if Vitest |
| @types/chrome | 0.0.262 | 0.3.10 (2026-12-05) | **Upgrade** in its own batch, below |
| @types/react, @types/react-dom | 17.0.44 / 17.0.15 | 19.3.4 / 19.3.0 | **Upgrade with React** |
| @types/react-table | 7.7.10 | 7.7.20 (2024-03-17) | **Remove** with react-table |
| @types/mark.js | 8.11.7 | 8.11.12 (2023-11-21) | **Upgrade** |
| @types/dedent, graphql, prettier, uuid | - | deprecated stubs | **Remove**; graphql's stub is redundant today, the others go when their package is upgraded or replaced |
| @types/uniqid | 5.3.2 | 5.3.4 | **Remove** with uniqid |
| dedent | 0.7.0 | 1.7.2 (2026-03-01) | **Upgrade**; `networkHelpers.test.ts` only. v1 changed escape handling, re-run those tests [I] |
| bestzip | 2.2.1 | 4.0.5 (2026-12-03) | **Upgrade**; Node 22+, ESM. Used by the `bundle:*` scripts |
| prettier | 2.6.2 | 3.10.3 (2026-12-14) | **Upgrade and move to dependencies**, section 5 |
| util | 0.12.5 | same (2022) | **Remove**. `setupTests.ts:21-22` gets Node's builtin [I] |
| utility-types | 3.11.0 | same (2024-01-18) | **Keep**, or replace: only `DeepPartial`, in mocks and two tests |
| web-streams-polyfill | 4.0.0 | 4.5.1 | **Remove**, no import found |
| resolutions (@types/react, -dom) | - | - | **Remove** with the React 19 batch |

### @types/chrome [V]
`WebRequestBodyDetails` to `OnBeforeRequestDetails`; `WebRequestHeadersDetails` to `OnBeforeSendHeadersDetails`; `HARLog` to `HARFormatLog`; `HAREntry` probably to `HARFormatEntry` [I]. Listeners must return `BlockingResponse | undefined`, so `networkMonitor.ts:13,29` callback types change. Files: `graphqlHelpers.ts`, `networkHelpers.ts`, `useNetworkMonitor.ts`, `networkMonitor.ts`, both mocks, 4 tests. No runtime effect.

### ESLint 10 trial [V]
Equivalent flat config on `src`: one error, `safeJson.ts:21` (`preserve-caught-error`). Turning on the full react-hooks 7 recommended set adds 9: `refs` x5, `set-state-in-effect` x3, `preserve-manual-memoization` x1. Leave those to the code quality phase. The current lint glob `src/**/*.*` also fails on CSS files when the shell expands `**`; flat config fixes that.

## 5. Prettier 3 [V]
- `format` returns a Promise and there is no sync version. `useFormattedCode` is sync and feeds `useHighlight` (`CodeView.tsx:44-46`).
- Output matched v2 on 4 sample queries. Size drops from 454 KB to 125 KB (129 to 37 KB gzip).
- Import `prettier/standalone` and `prettier/plugins/graphql`.
- Two of the three `useFormattedCode` tests cover the unformatted path; the formatting one must become async.

Recommended: a hook with state and a cancelled flag that shows raw code until ready. Better: format in the existing highlight worker, which removes a second render and moves work off the main thread [I]. `print(parse(q))` from graphql is sync and nearly free, but it **drops comments** and turns `query {` into `{`, so not recommended for an inspector.

## 6. Size reference (minified / gzip, Vite 8, React external) [V]
| Now | Next |
|---|---|
| highlight.js full 896 / 304 KB (x2) | core + 2 languages 21 / 8 |
| prettier 2: 454 / 129 | prettier 3: 125 / 37 |
| graphql-tag + graphql 30 / 8 | graphql 16 `parse` 28 / 7 |
| react-table 55 / 15 | plain table 0; TanStack 9: 27 / 8 |
| react-virtual 5 / 2 | TanStack 3: 45 / 13 |
| react-split-pane 0.1: 37 / 9 | v3: 9 / 4 |
| headlessui 1.6: 15 / 5 | v2: 76 / 27 |
| json-view 115 / 32 | microlink 113 / 35; lite 5 / 2 |
| React 17: 126 / 41 | React 19: 213 / 66 |

## 7. mock-server
Separate npm project with its own `package-lock.json`; imported by nothing in the extension. `Procfile` suggests it is deployed. Not installed or run here.

| Package | Locked | Latest | Verdict |
|---|---|---|---|
| next, eslint-config-next | 14.2.35 | 16.5.3 | **Upgrade**, critical advisory. `next lint` is removed in 16 [I]; needs ESLint 9+ |
| react, react-dom, @types/* | 18.3.x | 19.3.x | Upgrade with next |
| graphql | 16.12.0 | 17.2.0 | 16.x patch now, 17 later |
| graphql-yoga | 5.18.0 | 6.2.1 | At least past 5.24.3 (advisory); 6 needs Node 22.15 |
| urql / @urql/core | 4.2.2 / 5.2.0 | 5.0.5 / 6.0.4 | Upgrade together |
| @urql/exchange-graphcache | 7.2.4 | 9.0.3 | **Remove**, unused |
| graphql-ws | 5.16.2 | 6.5.0 | Upgrade; `graphql-ws/lib/use/ws` path changes (`server.ts:5`, `ws-server.ts:2`) [I] |
| ws, tsx, @types/ws | 8.19.0, 4.21.0, 8.18.1 | 8.23.4, 4.23.18, 8.18.2 | Upgrade; ws has a high advisory |
| @graphql-tools/schema | 10.0.31 | 11.0.12 | Upgrade; Node 22.18+ |
| typescript | 5.9.3 | 7.1.2 | 6.0.3, for lint |
| concurrently | 8.2.2 | 10.1.0 | **Remove**, unused |
| eslint, @types/node | 8.57.1, 20.19.30 | 10.17.0, 26.6.12 | ESLint 9 or 10 as eslint-config-next allows; @types/node to match Node 22/24 |
| wonka | 6.3.5 (undeclared) | 6.3.6 | **Add** |

## 8. Vulnerabilities [V]
`yarn audit` on the root lockfile, unique advisories:

| | Critical | High | Moderate | Low | Total |
|---|---|---|---|---|---|
| Everything | 11 | 112 | 90 | 30 | 243 |
| `dependencies` group | 0 | 1 | 4 | 0 | 5 |

Yarn's own totals count each dependency path (795 overall), so they look worse. `react-scripts` alone reaches 196 of the 243.

The 5 production ones do not look exploitable in the shipped extension [I]:
- ua-parser-js (1 high, 1 moderate), via json-view > flux > fbjs. Its marker strings are absent from the production bundle [V].
- uuid: affects v3/v5/v6; only v4 is used.
- graphql <16.8.1: in query validation; the app only parses.
- @babel/runtime: regex helper for named groups, not seen in use.

mock-server (`npm audit`): 3 critical, 19 high, 2 moderate packages. Dev tool, but matters if the Procfile deployment is public.

## 9. Constraints for the build and test choices
- **Node**: Vitest 5.1.2 needs 22.12 / 24 / 26+, jsdom 31 needs 22.22.2 / 24.15 / 26+, bestzip 4 needs 22+. CI pins Node 18 (`.github/workflows/test.yml`), `.nvmrc` says `lts/*`. Use one pinned version, 24 suggested; this machine runs 22.24.0.
- `@vitejs/plugin-react` 6.4.0 needs Vite 8. jest-dom 8 pairs with Vitest 5.
- ESM-only packages (uuid 14, pretty-bytes, pretty-ms) should wait until Jest 27 is gone [I].
- Env: `process.env.REACT_APP_VERSION` (`VersionNumber:4`) and `REACT_APP_SHARE_TARGET_URL` (`useShareMessage.tsx:78`, manifest script).
- `NodeJS.Timeout` (`NetworkPanel/index.tsx:111`) needs `@types/node`, or `ReturnType<typeof setTimeout>`.
- Worker: `new Worker(new URL('./worker.ts', import.meta.url))` is supported by Vite; the worker imports a type from `./`, keep it `import type` [I].
- jsdom needs a `ResizeObserver` stub for split-pane 3; probably also headlessui 2 and TanStack virtual [I].
- `jest.config.js` / `jest.setup.ts` look unused by craco, which reads the package.json `jest` key [I].

## 10. Upgrade order
Each batch is one PR, tested before the next.

| # | Batch | Must move together | Check |
|---|---|---|---|
| 0 | Fix `useLatestState`, add race test. Remove mergeby, util, web-streams-polyfill, @types/graphql. Move prettier to dependencies, react-hooks and dotenv to dev | - | current suite |
| 1 | On the current toolchain: highlight.js core imports; `parse` instead of graphql-tag; graphql 16.16; own debounce | - | suite, highlight in panel |
| 2 | Build tool and test runner, **still React 17**. Drop craco, react-scripts, copy-webpack-plugin, @types/jest | build + runner + jest-dom 8 + env names + CI Node | same tests green, extension loads in Chrome with hot reload |
| 3 | TypeScript 6.0.3, new tsconfig, explicit `children` | - | typecheck |
| 4 | @types/chrome | - | typecheck |
| 5 | ESLint 10 flat config | eslint + typescript-eslint + hooks plugin | lint |
| 6 | Small runtime: randomUUID for uuid and uniqid, pretty-bytes, pretty-ms, regex-parser, classnames, dedent, bestzip | package + its @types stub | suite, share flow |
| 7 | Prettier 3 async | hook + CodeView + tests | suite, large query |
| 8 | Clear React blockers while on 17, one PR each: plain table; TanStack virtual; split-pane 3 + CSS; microlink json-view | - | visual check each |
| 9 | **React 19** | react, react-dom, both @types, RTL 16, @testing-library/dom, remove react-hooks lib and resolutions, createRoot | suite, race test, burst of real requests in Chrome |
| 10 | headlessui 2 | - | popover, keyboard |
| 11 | Tailwind 4 | tailwindcss, plugin, forms, tailwind-merge 3, drop autoprefixer/postcss | visual sweep |
| 12 | copy-to-clipboard 4 or own helper; graphql 17; mocks out of the production bundle | - | copy in Chrome and Firefox panels |
| 13 | mock-server, any time | next + react + eslint-config-next; urql + core | start it, run all transports |

Batch 8 works on React 17 because those replacements accept it [V, peers]. headlessui 2, RTL 16 and TanStack Table 9 do not, so they follow React.
Several versions were published within days of this audit (graphql 17.2.0, @tanstack/react-virtual, typescript-eslint, tsx); pin exact versions.
