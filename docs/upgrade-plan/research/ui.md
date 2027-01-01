# UI review and Tailwind upgrade

Reviewed against the clean clone of master (`scratchpad/clean`, v2.26.1). Paths below are relative to `src/` unless they start with `public/` or a config file name.

**Tags.** `[V]` = seen in the running UI or measured. `[C]` = certain from reading the code, not exercised. `[I]` = inferred, check before relying on it.
**Size.** S = under an hour or so of focused change, M = several files or needs design care, L = structural.

**How it was tested.** The production build in `ext-chrome` was served statically and opened in headless Chrome for Testing 159 with a controllable fake `chrome.*` API (theme, HAR entries, debugger events), at 400, 700 and 1400px, dark and light. The unmodified mock mode and the real devtools panel (dark, plus switching devtools to light while open) were also run. Scripts: `scan-ui/lib.js` (harness), `shoot.js` (108 screenshots), `behave.js`, `extra.js`, `final.js`, `cmp.js` (Tailwind 3 vs 4), `live-ui.js`, `live-theme.js`, `contrast.js`. Screenshots: `/private/tmp/claude-501/s/693625673100/scratchpad/scan-ui/shots/`; contact sheets in `scan-ui/sheets/`. Names below are files in `shots/`.

**Not covered.** Firefox was not run. The light screenshots come from the static page with a fake theme; the real panel was only seen starting in dark. No screen reader was used: ARIA findings come from the DOM. The user's uncommitted `ResponseBodyUnavailable` and `WithheldResponsesBanner` were read but not rendered.

---

## 1. Clear defects

### 1a. Behaviour (fix first)

| # | Where | What is wrong | Fix | Size | Evidence |
|---|---|---|---|---|---|
| B1 | `components/Layout/SplitPaneLayout.tsx:14-29`, `hooks/useMaintainScrollBottom.ts:38,58` | **Clicking a row makes the list jump to the bottom.** Returning a different tree when the second pane appears remounts the table. The remounted table starts with auto-scroll on, so it scrolls to the end. With 120 rows scrolled to 900px, clicking `Op40` moved the list to 3261px (the end), with the selected row out of view. Closing details and opening Search do the same. `[V]` | Always render one stable split layout and hide or collapse the second pane, so nothing remounts. Also initialise auto-scroll from real state, not `true`. | M | `scroll-jump-after-click.png` |
| B2 | `containers/NetworkPanel/WebSocketNetworkDetails/MessageView.tsx:21` | **Timestamps are wrong: confirmed.** Both listeners store `Date.now()` in ms (`useWebSocketListener.ts:61`, `useSSEListener.ts:71`), then `time * 1000`. At 19:21:55 the UI showed 21:03:23, and messages about 2ms apart showed 2 seconds apart. | `new Date(time)`. Show ms, since messages often share a second. Mock data and tests need the same unit. | S | `subs-messages-*.png` |
| B3 | `containers/NetworkPanel/NetworkDetails/index.tsx:47`, `hooks/useNetworkTabs.tsx` | **Blank panel after Tracing.** The active tab is a numeric index. With Tracing (4) active, selecting a request without tracing leaves no tab active and an empty panel. `[V]` | Identify tabs by string id; fall back to Request when absent. This also removes the reset effect at `WebSocketNetworkDetails/index.tsx:24-28` and the `NetworkTabs` numeric enum. | S-M | `blank-after-tracing-dark-1400.png` |
| B4 | `helpers/getStatusColor.ts:1-14` | **Success shown as failure.** Only seven exact codes are listed; everything else falls back to red. 201, 204 and 304 get a red dot. `[V]` | Use ranges: pending grey, 1xx/2xx green, 3xx amber or neutral, 4xx/5xx/0 red. | S | `table-*-1400.png` |
| B5 | `hooks/useTheme.ts:4-6` | **Theme does not follow devtools.** `themeName` is read once per render with no subscription. In the real panel, switching devtools to light left the panel dark, even after leaving the tab and returning. `panels.setThemeChangeHandler` exists in Chrome 159. `[V]` | Subscribe through `chromeProvider()`, add it to the mock. Firefox uses `panels.onThemeChanged` `[I]`. | S | `live-switched2.png` |
| B6 | `NetworkDetails/ResponseRawView.tsx:13-31`, `ResponseView.tsx:40` | **Non-JSON responses are invisible.** An HTML 502 page shows `{}` in Response and nothing in Response (Raw), with Copy still offered. `[V]` | Raw should show the body text as received; Response should say it is not JSON and link to Raw. | S | `nonjson-response.png`, `nonjson-raw.png` |
| B7 | `ResponseRawView.tsx:19-28` | **"Raw" is not raw.** `extensions` is deleted silently, from the view and from Copy. `[V]` | Show it. If size is the worry, drop only `extensions.tracing`, and say so. Owner may prefer to rename (see 3). | S | |
| B8 | `hooks/useMark.ts:45`, `hooks/useSearch.tsx`, `components/SearchInput/index.tsx:11` | **Search state is inconsistent.** Closing the panel leaves yellow marks in the details. Reopening shows an empty field, and 300ms later the old query is wiped. `[V]` | Seed the field from context and pass an empty query to marking when the panel is closed. | S | `marks-persist-after-close.png` |
| B9 | `containers/SearchPanel/SearchResults.tsx`, `SearchPanel/index.tsx:49` | **No "no results" state**: a search with no hits shows an empty panel. `[V]` | Shared empty state. | S | `search-noresults.png` |
| B10 | `SearchPanel/index.tsx:22` | `webSocketNetworkRequests` is passed in but never used, so subscriptions cannot be searched and nothing says so. `[C]` | Search them, or drop the prop and state the limit. | M | |
| B11 | `components/Table/index.tsx:96` | "No requests have been detected" also shows when a filter hides everything. `[V]` | "No requests match your filter", with a clear-filter button. Also mark the field invalid on regex errors; today the only sign is centred text in the table. | S | `filter-nomatch.png`, `regex-error.png` |
| B12 | `containers/NetworkPanel/NetworkTable/index.tsx:119-135` | Pending requests show `0 B` and `0ms`; subscriptions show the same. `[V]` | Show a dash until known. | S | `pending.png`, `subs-table-*.png` |
| B13 | `ResponseView.tsx:40`, `NetworkDetails/index.tsx:84` | A pending request's Response tab shows `{} 0 items`, the same as an empty response. `[V]` | "Waiting for response" state. | S | `pending-response.png` |
| B14 | `hooks/useKeyDown.ts`, `NetworkTable/index.tsx:164-174` | Arrow keys are captured on `window`. Pressing Down in the filter field changes the selected row `[V]`; the details pane cannot be scrolled with arrows `[C]`. | Handle keys on the table, with the table focusable. | S | |
| B15 | `ResponseRawView.tsx:53`, `hooks/useSearchStart.ts:12` | Ctrl/Cmd+F only works with the left-hand key; right Cmd did nothing `[V]`. The same hand-rolled key tracking is written twice, and the flag can stick if focus leaves while the key is down `[I]`. | One hook using `event.metaKey \|\| event.ctrlKey`. | S | |
| B16 | `hooks/useMark.ts:50,73,102` | Marks are looked up in the whole `document`, not the viewer. `[C]` | Query inside `ref.current`. | S | |
| B17 | `WebSocketNetworkDetails/MessageView.tsx:32`, `CodeView.tsx:99` | With "Show Full Message" off, a message without `payload` makes `JSON.stringify` return `undefined`, `text.length` throws and the whole panel is replaced by the error screen. `[V]` with a Rails-style message (probably issue #200). | Fall back to the full message. | S | `errorboundary-*.png` |
| B18 | `containers/App/index.tsx:19` | One error boundary covers the app, so a bad message takes down the list as well. `[C]` | Second boundary around the details pane, keyed by request id. | S | |

### 1b. Layout, overflow and truncation

| # | Where | What is wrong | Fix | Size | Evidence |
|---|---|---|---|---|---|
| L1 | `NetworkDetails/RequestView.tsx:122` | **Action buttons cover the content.** Four or five absolutely positioned buttons sit over the code. At 700px and in the real panel's default width they cover the "Query" heading. At 400px they wrap to three lines, hide the query and are cut off at the left. | Put actions in a real toolbar row, or in each section's header; collapse to an overflow menu when narrow. | M | `tab-request-light-400.png`, `live-dark.png` |
| L2 | `components/VersionNumber/index.tsx:3` | **Fixed version label overlaps content.** It covers the Subscriptions filter and the "1 of 13" count at 400px, and the last lines of JSON, tracing and messages at every width. `LocalSearchInput:62` has `pr-24` only to avoid it. | Put it in the footer bar, or in the overflow/about menu. Then remove `pr-24`. | S | `table-dark-400.png`, `localsearch-dark-400.png` |
| L3 | `containers/NetworkPanel/NetworkTable/index.tsx:226` | **Filters become unreachable by mouse.** With details open the list is 210px and "Persisted" and "Subscriptions" are clipped by `overflow-hidden`, at any window width. Tabbing to them scrolls the bar sideways and leaves it there. `[V]` | Move the filter bar out of the left pane to span the window, or reuse `OverflowPopover`. | M | `tab-request-dark-1400.png`, `focus-16.png` |
| L4 | `NetworkTable/index.tsx:60-82` | **Long names hide the error count.** One long operation name widens the column, pushing the error dot, status, size, time and URL off-screen for all rows. The name is cut with no ellipsis or tooltip. | Fixed table layout with sensible column widths, `truncate` plus `title` on the name, and the error dot next to the name. | M | `table-dark-700.png`, `table-dark-400.png` |
| L5 | `components/Tabs/index.tsx:27` | Tabs overflow without scrolling: at 400px the Response tabs cannot be reached by mouse. The real panel at its default width (554px) already cuts "Response (Raw)". | Scrollable tab strip or overflow menu. | S | `tab-response-dark-400.png`, `live-dark.png` |
| L6 | `NetworkPanel/index.tsx:263`, `SplitPaneLayout.tsx:23` | Fixed 210px list plus `minWidth: 200` exceeds a 400px window, so the right side is clipped (Copy buttons cut). | Sizes as percentages with minimums; stack vertically below about 500px. Owner choice on stacking. | M | `tab-response-dark-400.png` |
| L7 | `components/OverflowPopover/index.tsx:36-62` | Overflow is measured against `window.innerWidth`, on window resize only. Dragging the search divider leaves items half hidden behind the menu button. A 300ms timer works around first layout. | `ResizeObserver` on the container; drop the timer. | M | `drag-toolbar-overflow.png` |
| L8 | `containers/Toolbar/index.tsx:132` | The Websocket bar does not use the overflow handling, so "Newest First" is cut at 400px. | Same component as the main bar. | S | `subs-table-light-400.png` |
| L9 | `NetworkDetails/ResponseView.tsx:57,87` | The "Incremental Response" badge covers the Merged/Timeline buttons at 700px. Both say how many chunks there are. | One toolbar row; drop the duplicate badge. | S | `timeline-dark-700.png` |
| L10 | `components/ErrorBoundary/index.tsx:17-22` | The stack trace is clipped on both sides at 400px and cannot be scrolled. "Reload app" is a bare link; there is no copy button although the text asks for a stack trace, and the issue link omits it. | Scrollable `pre`, Copy button, version and stack in the issue body. | S | `errorboundary-dark-400.png` |
| L11 | `containers/SearchPanel/SearchResults.tsx:43`, `index.css:47-53` | Result snippets are cut without an ellipsis, and `.scroll` hides the scrollbar so long result lists give no hint. `overflow: -moz-scrollbars-none` is not a valid value. | `truncate`; normal scrollbar; delete `.scroll`. | S | `search-*.png` |
| L12 | `HeaderView/HeaderList.tsx:62` | "Copied!" appears on top of the header it refers to. | Inline check mark or a tooltip to the side. | S | `header-copied.png` |
| L13 | `components/CopyButton/index.tsx:24`, `CopyAsCurlButton/index.tsx:20` | **Layout shift on copy.** "Copy as cURL" to "Copied!" moved the two buttons before it by 35px, so a second click can hit the wrong one. `[V]` | Keep the width: icon swap, or overlay both labels in one grid cell. | S | |
| L14 | `hooks/useHighlight/index.ts` | Markup starts as an empty string, so each code view paints empty and then fills. `[C]` | Show escaped plain text until highlighted. | S | |
| L15 | `TracingVisualization/TracingVisualizationRow.tsx:73-86` | Labels run out of short bars onto the background, so part of the text is on a coloured bar and part is not. Rows have no gap, hover or tooltip. | Label column plus bar column. | M | `tracing-light-700.png` |
| L16 | `components/Table/index.tsx:57` | No virtualisation: 3000 requests give 3000 DOM rows, and one row click took 318ms. `[V]` | Virtualise (the repo already uses it for tracing). Coordinate with the package plan (`react-table`, `react-virtual`). | M-L | |

`[V]` applies to every row above that names a screenshot.

### 1c. Class names and styling bugs

| # | Where | What is wrong | Fix | Size |
|---|---|---|---|---|
| S1 | `RequestView.tsx:221` | `justify-be align-center tween`: a mangled `justify-between items-center`. None of the three exists, so they do nothing. The intended result is what shows today; **`justify-between` would push the caret and title apart**. `[V]` | Delete the three tokens. | S |
| S2 | `RequestView.tsx:213` | `` `ml-${level*4}` `` is built at run time, so Tailwind cannot see it. **It currently works by luck**: `ml-4` exists because `CodeView.tsx:29` uses it (measured 10px). Removing or rewriting that loader would silently break the indent; level 2 never works. `[V]` | Lookup map or `isNested` boolean. | S |
| S3 | `components/Button/index.tsx:5`, `VersionNumber/index.tsx:3`, `ResponseView.tsx:62,72` | `text-md` is not a Tailwind class. `[V]` | Remove, or define a token. | S |
| S4 | `Checkbox:20`, `Bar:14`, `Header:14`, `CloseButton:17`, `Popover:18`, `OverflowPopover:74` | `${className}` without a default writes the literal class `undefined`. Found on 5 elements in one view. `[V]` | One `cn()` helper (`twMerge(clsx(...))`) used everywhere. | S |
| S5 | `components/Textfield/index.tsx:22` | Caller classes are concatenated, not merged. `LocalSearchInput:69` asks for `text-sm px-2 py-0.5` and gets `px-3 py-1` at 12px. `[V]` The font size is also locked by `input { font-size: 1.2rem !important }` at `index.css:44`. | `cn()`, a `size` prop, and drop the `!important`. | S |
| S6 | `components/Icons/SearchIcon.tsx:10`, `ChevronIcon.tsx:10` | A hard-coded `h-6 w-6` beats the `width`/`height` props, so `width="1rem"` is ignored (measured 15px, not 10px). Most icons also drop `className`; `CaretIcon` spreads all props. `[V]` | One `Icon` wrapper with a `size` prop, or an icon package. | S |
| S7 | `Button/index.tsx:20` | `size` prop is accepted and never used. | Implement (`sm`, `md`) or remove. | S |
| S8 | `ResponseView.tsx:60-79` | Merged/Timeline are hand-copied buttons with no hover state and a different active colour (blue) from tabs, filters and Auto Format (grey). | Use a shared toggle group. | S |
| S9 | `LocalSearchInput/index.tsx:78-103` | Three hand-written icon buttons with `hover:bg-gray-200`; the shared Button uses `gray-300`. No `type="button"`. | `IconButton`. | S |
| S10 | `index.css:86-90` | The divider hover colour is white at 20%, so in light mode nothing appears. `[V]` `resizer-hover-light.png` | Token colour for both themes. | S |
| S11 | `Tabs/index.tsx:34` | Hover style is dark only. In light mode tabs have no hover feedback. `[C]` | Add a light hover. | S |
| S12 | `PanelSection.tsx:7` | `divide-y` has no light colour and relies on Tailwind's default border. It becomes near-black in v4 (see 4). | `divide-gray-300`. | S |
| S13 | `Bar:14`, `Header:14`, `Tabs:50`, `NetworkPanel/index.tsx:262`, `NetworkTable:214` | Backgrounds are set only for dark. In light mode the toolbar, tabs, table and details are all the same `gray-100`, while dark has two surface levels. | Surface tokens for both. How distinct light should be is taste. | S |
| S14 | `public/index.html:7,26`, `App/index.tsx:15` | Colour scheme is set on an inner div; `html` and `body` have no background. Before React renders, the page follows the operating system rather than devtools, so a white or black flash is possible when they differ. `[I]` (values measured, flash not captured) | Set `dark` and `color-scheme` on `<html>` before first paint, and a `body` background. | S |
| S15 | `public/index.html` | CRA leftovers: title "React App", CRA description, `logo192.png` which does not exist, a web-app `manifest` link that points at the extension manifest. Both highlight themes start `disabled`. | Rewrite during the build tool move. | S |
| S16 | `public/css/atom-one-*.css`, `public/highlight.js/styles/atom-one-dark.css` | Two copied themes, toggled by editing `<link>` elements from React, plus an empty third file. | One stylesheet using theme variables under `.dark`; delete the empty file. | S |
| S17 | `CodeView.module.css:4`, `JsonView.tsx:27`, `index.css:29` | Three different monospace font stacks. | `--font-mono`. | S |
| S18 | Inline styles: `SearchPanel/index.tsx:42` (height), `NetworkPanel/index.tsx:263`, `NetworkTable:108-112`, `Table:134`, `Spinner:8`, `Popover:19`, `Dot:15` | Replace with utilities. Keep the computed ones in tracing. `rotate(0.1deg)` on dots is an old anti-aliasing trick; check if still needed `[I]`. | Utilities. | S |
| S19 | `Icons/MockIcon.tsx`, `tailwind.config.js:9` (`xxs`), `:27-32` (`variants`), `index.css:36-42` (`h1`) | Unused. `variants` has had no effect since v3. The `h1` rule has no `h1` to style. | Delete. | S |

### 1d. Accessibility

| # | Where | What is wrong | Fix | Size |
|---|---|---|---|---|
| A1 | `components/Table/index.tsx:65-79` | **Requests cannot be opened from the keyboard in the normal way.** Clicks are on `<td>`; rows are not focusable; `aria-selected` sits in a plain `table`. Up/Down does work globally. `[V]` | Grid or listbox pattern: one tab stop, arrows, Enter, Escape to close. | M |
| A2 | `containers/SearchPanel/SearchResults.tsx:38` | Results are clickable `<div>`s, unreachable by keyboard. `[V]` | `<button>`. | S |
| A3 | `components/Tabs/index.tsx:41` | `role="tab"` with no `tablist`, no `tabpanel`, no `aria-controls`, no arrow keys; every tab is a tab stop. `[V]` | Headless UI Tabs, already a dependency. | S |
| A4 | `Toolbar/index.tsx:102-127`, `ErrorBoundary:29` | `<a><button>`: invalid nesting, and two tab stops per link. `[V]` | Button that renders as a link. | S |
| A5 | `Toolbar:55`, `CloseButton`, `OverflowPopover:92` | Icon-only buttons with no name: clear, close, more. `[V]` | Required `label` on `IconButton`, also used as the tooltip. | S |
| A6 | `components/Popover/index.tsx:15` | The trigger is a `<div>` holding a `<button>`; `aria-expanded` is on the div. `[V]` | Pass the button as the trigger itself. | S |
| A7 | `OverflowPopover:81,100` | Items are rendered twice, so `id="preserveLog"` appears twice. Toggling still works. `[V]` | Render each item once, or generate ids. | S |
| A8 | `Toolbar:62,134`, `SearchInput` | Inputs have a placeholder but no label. `[V]` | `aria-label`. | S |
| A9 | `QuickFiltersContainer:27`, `AutoFormatToggleButton`, `RequestView.tsx:217`, `ResponseView:60` | Toggles do not expose state. `[C]` | `aria-pressed`; `aria-expanded` for sections. | S |
| A10 | `CopyButton`, `NetworkTable`, `LocalSearchInput:75`, `Spinner:9` | No live regions: copying, match count and regex errors are silent. The spinner has `role="status"` but no text. `[V]` | `aria-live="polite"`. | S |
| A11 | `SplitPaneLayout` | The divider cannot be focused or moved by keyboard (`role="presentation"`). `[V]` | A pane library with a proper separator, e.g. `react-resizable-panels` 4.28 (needs React 18+). | M |
| A12 | `HeaderList.tsx:53-60` | Header rows are buttons, so text cannot be selected normally. Single click copies and double click decodes a JWT, so a double click also copies twice, and decoding is not discoverable. `[C]` | Text plus explicit Copy and Decode buttons. | M |
| A13 | `Checkbox/index.tsx:28` | Custom Enter handling through deprecated `onKeyPress`; not standard checkbox behaviour. | Remove. | S |
| A14 | `NetworkTable:61-68`, `:106` | Operation type and status rely on a letter or a coloured dot. Errors are listed only in a mouse tooltip. | Text alternatives; a focusable error count. | S |

Focus outlines themselves are fine: every control showed the browser outline or a ring.

**Contrast** (WCAG AA needs 4.5 for text, 3.0 for icons and large text). Calculated from the palette:

| Item | Ratio | |
|---|---|---|
| Light: P / Q / S / M badge letters on white (`theme.ts`, `-400` shades) | 1.67 / 1.74 / 2.54 / 2.98 | fail |
| Light and dark: status dot on selected row | 1.45 / 2.04 | fail |
| Light: section titles `text-gray-400` (`RequestView:221`) | 2.31 | fail |
| Light: error screen `text-red-400` | 2.54 | fail |
| Light: "Copied!" white on `blue-400` | 2.54 | fail |
| Light: strings in code (`#50a14f`) | 2.94 | fail |
| Light: selected row, white on `blue-500` | 3.68 | fail |
| Light: inactive tabs, checkbox labels, version (`gray-500`) | 4.35 | just fails |
| Dark: error badge letter `red-500` on `gray-700` | 2.76 | fail |
| Dark: version label | 3.19 to 3.78 | fail |
| Dark: selected row, inactive tabs, section titles | 5.17 / 6.00 / 7.11 | pass |

Using `-700` shades for light badge letters gives about 5.0 to 6.7.

**Text size.** `html { font-size: 10px }` shrinks every `rem` utility to 62.5%. `text-xs` renders at **7.5px** and `text-sm` at **8.75px** (`ResponseView:87,98`, `LocalSearchInput:75`, `Dot:14`). `[V]` `timeline-*-1400.png`

---

## 2. Proposed tokens and primitives

### Tokens (in the Tailwind 4 `@theme`, values swapped under `.dark`)
- **Surfaces:** `surface` (panes), `surface-raised` (toolbars, table head, active tab), `surface-hover`, `surface-stripe`, `control`, `control-hover`
- **Lines:** `line` only, replacing gray 200/300/600/700 mixes
- **Text:** `fg`, `fg-muted` (at least 4.5 on every surface), `fg-on-accent`
- **Accent:** `accent` (selection, focus, active toggle), `accent-soft`
- **Status:** `ok`, `warn`, `danger`, `pending`
- **Operations:** `op-query`, `op-mutation`, `op-subscription`, `op-persisted`, one text and one dot value per theme. `theme.ts` then returns token names.
- **Marks:** `mark`, `mark-current`, used by both searches (global marks are browser yellow today, local ones amber)
- **Type:** `text-body` 12px, `text-small` 11px, and nothing smaller. `font-mono`, `font-sans`.
- **Radius:** two only: `control` (about 4px today) and `panel`. Four are used now.
- **Layers:** `sticky` 10, `popover` 50. Remove `z-10` from Button.

Tokens remove most `dark:` pairs, which is where the light/dark mismatches come from.

### Primitives
| Primitive | Built from | Replaces |
|---|---|---|
| `cn()` | `tailwind-merge` + `classnames` (or `clsx`) | six string templates |
| `Button` (variant, size, `pressed`, `href`) | existing `Button` | hand-made buttons in `ResponseView`, `ErrorBoundary`; nested links |
| `IconButton` (required label) | `Button`, `CloseButton` | `LocalSearchInput` buttons, clear, more |
| `CopyButton` (text or async function, fixed width) | `CopyButton`, `CopyAsCurlButton` | two near-identical components |
| `ToggleGroup` | `QuickFilterButton` | Merged/Timeline, filters, Auto Format |
| `Toolbar` (gap based, overflow aware) | `Bar`, `Header`, `OverflowPopover` | three bar styles, floating action groups |
| `Tabs` | existing API over Headless UI | current `Tabs` |
| `TextField`, `Checkbox` | existing | |
| `EmptyState` | `NoResults` in `Table` | no requests, no matches, too large, pending, no tracing, not JSON, body unavailable |
| `CollapsibleSection` | `RequestViewSection`, `PanelSection` | both; also gives Headers and Messages the same header row |
| `SplitPane` | `SplitPaneLayout` | |
| `Badge` (tone), `StatusDot`, `Icon` | `Badge`, `Dot`, `Pill`, `Status` | `Dot` is an error counter and `Pill` is a dot, so rename |

`Panels`, `HeadBodyLayout`, `DelayedLoader` and `HighlightedText` can stay.

---

## 3. Matters of taste: owner decides

1. **Look.** Keep today's neutral grey style, tidied (recommended), or match Chrome's own devtools colours and density.
2. **Base size.** Keep the 10px root, or move to 16px root with explicit tokens. Moving is cleaner and removes the 7.5px trap, but touches every spacing class. Recommended: set `--spacing: 2.5px` and pixel text sizes in `@theme`, then drop the 10px root. Layout stays the same and no class names change.
3. **Narrow windows.** Stack details under the list, replace the list with details, or keep side by side.
4. **Column set when details are open.** Today it is whatever fits in 210px. `NetworkTable` has a `showSingleColumn` prop that nothing passes.
5. **Active colour.** Filters, tabs and Auto Format go grey; Merged/Timeline goes blue. Pick one.
6. **Response tabs.** Keep Response and Response (Raw), or one tab with a Tree/Raw switch. Raw currently omits `extensions`: show it, or rename the tab.
7. **Too large.** Only Raw, code views and tracing are capped at 1.5 MB. The Response tree opened a 2 MB list in 23ms because it is collapsed. "Too large" gives no size and no way out; a "Show anyway" or download could help. (`toolarge-*.png`, `toolarge-response-tab.png`)
8. **Default tree depth.** Two levels, so the useful data is always one click away. Cmd/Ctrl-click expands all (`JsonView:14`) but nothing says so.
9. **Naming.** "Query / Mutation" also lists persisted queries and subscriptions; "Export / Share" is repeated on each batch entry but shares the whole request; the tab is "Request" for HTTP and "Messages" for subscriptions.
10. **Docs and Learn links.** Two promotional links take a third of the toolbar. Could move to the overflow menu.
11. **Subscriptions are pinned above requests** rather than in time order (`NetworkPanel/index.tsx:209`), all named "subscription".
12. **Icons.** The double chevron serves as previous, next and "more"; clear is a "no entry" sign.

---

## 4. Tailwind upgrade

**Target:** Tailwind **4.3.5** (npm latest on 2026-12-30; there is no v5). Installed: 3.0.24.
Needs Chrome 111+, Safari 16.4+, Firefox 128+: fine for this extension, but set `minimum_chrome_version` and Firefox `strict_min_version` to match.

Trial run: the official tool was run on a copy of the source, and both its output and a hand-written CSS-first version were compiled and loaded into the built app. `scan-ui/tw4/` (`src/hand.css` is a usable starting point), `scan-ui/v3.txt`, `v4tool.txt`, `v4hand.txt`, `sheets/h.png`.

### What the official tool did
- Renamed `shadow-sm` to `shadow-xs` (Badge), `rounded` to `rounded-sm` (LocalSearchInput, ResponseView), and `hover:dark:` to `dark:hover:` (Button).
- **Could not convert `tailwind.config.js`**, so it left an `@config` line, and could not convert the PostCSS setup. Do both by hand.
- Did not touch `tailwind-merge`.

### What breaks here (all `[V]` in the trial)
| # | Break | Cause | Fix |
|---|---|---|---|
| T1 | **Filter box slides 15px left and overlaps the Clear button** | `Bar` uses `space-x-6`. In v4 it sets the right margin with zero specificity, so `-mr-3` on the Clear button (`Toolbar:59`) replaces it | `gap` instead of `space-x`; remove the negative margins |
| T2 | **Near-black lines between sections in light mode** | `PanelSection:7` has no light divide colour and v4 defaults to the text colour. **The tool's compatibility rule does not rescue it**: it reads `--color-gray-200`, which `@config` does not define | `divide-gray-300` or `divide-line` |
| T3 | Disabled search arrows lose the "not allowed" cursor | Rules in `index.css` outside a layer now beat all utilities (`button { cursor: pointer }`) | Wrap base rules in `@layer base` |
| T4 | Blue and green shades look slightly more vivid | v4 palette uses `oklch` | Accept, or pin values in tokens |

Text field height also grows by about 1px from the forms plugin update. The trial swapped only the main stylesheet, so the tighter code line spacing in `sheets/h.png` is an artefact (the CSS module was missing), not a regression.

### Steps
1. **Before upgrading,** on v3: fix S1 to S5, S12, T1 and T3, and delete `variants`. These are safe on both versions and make the upgrade diff small.
2. Capture baseline screenshots with `scan-ui/shoot.js` and `cmp.js`.
3. Do the **build tool move first**, then Tailwind. With Vite use `@tailwindcss/vite` (supports Vite 5.2 to 8). Doing it under craco means PostCSS changes that are thrown away.
4. Install `tailwindcss@4`, `@tailwindcss/vite`, `@tailwindcss/forms@0.5.11`. Remove `autoprefixer`, and `postcss` if nothing else needs it.
5. In the same change move **`tailwind-merge` 1.10 to 3.x**: 3.x is for Tailwind 4 only, and 1.x does not know v4 names. Register custom tokens (e.g. `text-body`) with `extendTailwindMerge`, otherwise it may treat them as colours `[I]`.
6. Replace `tailwind.config.js` with CSS: `@import 'tailwindcss'`; `@plugin '@tailwindcss/forms'`; `@custom-variant dark (&:where(.dark, .dark *))`; `@theme { --color-*: initial; ... }`. Keep the two aliases: **gray is really neutral, and yellow is really amber**. Put `index.css` rules in `@layer base`, except the overrides for react-json-view and the pane divider, which must stay outside.
7. Delete `tailwind.config.js` (nothing in `.vscode` refers to it).
8. Apply the renames, run `scan-ui/classes.js` (adapted) to find classes with no CSS, then compare screenshots.
9. Introduce tokens and primitives as a separate step after the upgrade is visually unchanged.

`@headlessui/react` 1.6 to 2.2 needs React 18+, so it follows the React upgrade. `Popover.Overlay` is renamed in v2 `[I]`.
Size: steps 1 to 8 M; step 9 L.

---

## 5. Suggested order
1. Small bug fixes: B2, B3, B4, B5, B6, B17, L2, S1 to S5. Mostly independent of the upgrade.
2. Build tool, React, then Tailwind 4 with no visual change.
3. Tokens, `cn()`, primitives.
4. Layout rework: B1, L1, L3 to L7, A1, A11, L16 together, since they all touch the panes and table.
5. Remaining accessibility and empty states.

**Notes for other areas.**
- Replaying the mock with "1" fills the table with rows all named `getMovieQuery`; every mock uses `requestId: '1'`, so they appear to be matched to the same request `[I]`. This limits what mock mode can show.
- The uncommitted `WithheldResponsesBanner` passes `dark:bg-yellow-900` to `Bar`, which already sets `dark:bg-gray-800`. Which one wins depends on stylesheet order; `cn()` fixes it. If that work is dropped under the "no Chrome-version workarounds" rule, ignore this.

**Sources:** [Tailwind upgrade guide](https://tailwindcss.com/docs/upgrade-guide), [Tailwind 4.3](https://tailwindcss.com/blog/tailwindcss-v4-3), [tailwind-merge 3.0.0](https://newreleases.io/project/npm/tailwind-merge/release/3.0.0), and the npm registry for versions and peer requirements.
