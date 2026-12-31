# Phase 7: UI sweep

**Goal:** a consistent, accessible UI in light and dark, from 400px wide up.

**Needs:** phases 4 and 6, and answers to D1 to D6 in [decisions.md](decisions.md). Each code below is a row in [research/ui.md](research/ui.md) with line numbers, evidence and a proposed fix.

Take light and dark screenshots for every step.

## 7A. Foundations
- [x] **7.1 Tokens** for surfaces, lines, text, accent, status, operation colours, search marks, type sizes, radius and layers. Fixes most light/dark mismatches. Drop the 10px root size without changing the layout. (S10, S11, S13, S17)
- [x] **7.2 Shared components,** extending what exists: `Button` (size, pressed, link), `IconButton` (label required), `CopyButton`, `ToggleGroup`, `Toolbar`, `Tabs`, `TextField`, `EmptyState`, `CollapsibleSection`, `Badge`, `StatusDot`, `Icon`. (S6, S7, S8, S9)
- [x] **7.3 Theme.** Follow DevTools when it changes, and set the colour before first paint to avoid a flash. (B5, S14)
- [x] **7.4 Page and styles clean-up:** leftover Create React App tags in `index.html`, duplicate highlight themes, inline styles, unused CSS. (S15, S16, S18, S19)

## 7B. Wrong information
- [x] **7.5 Status colours by range.** 201, 204 and 304 show red today. (B4)
- [x] **7.6 Subscription times** are multiplied by 1000. (B2)
- [x] **7.7 Tabs by name, not position.** Fixes the blank panel after Tracing. (B3)
- [x] **7.8 Responses that are not JSON.** Show the text; Raw should be raw, including `extensions`. A plain string such as `"Unauthorized"` crashes the panel today. (B6, B7, C5, C6)
- [x] **7.9 Clear empty states:** no requests, no filter matches, no search results, waiting for a response, too large. Dashes instead of `0 B` and `0ms`. (B9, B11, B12, B13)
- [x] **7.10 Second error boundary** around the details, so one bad message does not take down the list. Make the error screen readable and copyable. (B18, L10)

## 7C. Layout
- [x] **7.11 Panes.** Confirm the list no longer jumps on click; sensible sizes and the narrow layout from D2. (B1, L6)
- [x] **7.12 Action buttons** in a real toolbar instead of floating over the content. (L1, L9)
- [x] **7.13 Table.** Column widths, truncated names with tooltips, error count always visible, and only visible rows rendered. (L4, L16)
- [x] **7.14 Filters always reachable,** version label out of the way, scrollable tabs. (L2, L3, L5)
- [x] **7.15 Toolbars overflow by container width,** including the WebSocket bar. (L7, L8)
- [x] **7.16 Smaller fixes:** no shift or overlap when copying, truncated search snippets, no empty flash before highlighting, readable tracing labels. (L11, L12, L13, L14, L15)

## 7D. Search and keyboard
- [x] **7.17 Search state:** clear marks on close, keep the query on reopen, only look inside the viewer, and decide on subscriptions. (B8, B10, B16)
- [x] **7.18 Keys:** arrows only act on the table, either Ctrl/Cmd key opens search. (B14, B15)
- [x] **7.19 Keyboard access** to rows, search results, tabs and the divider. (A1, A2, A3, A11)
- [x] **7.20 Names and states** for icon buttons, inputs, toggles, popover and live messages. Remove nested links and duplicate IDs. (A4, A5, A6, A7, A8, A9, A10, A13, A14)
- [x] **7.21 Headers:** selectable text with explicit Copy and Decode buttons. Do this together with #193. (A12)
- [x] **7.22 Contrast** of at least 4.5 for text and 3 for icons; no text below 11px. The light badges are 1.7 to 3.0 today.

**Covered elsewhere:** S1 to S5 and S12 in phase 4; B17 is issue #200.

**Done when:** every row in the UI report is fixed or marked "leave", with screenshots at three widths in both themes.

## Results (2026-12-31)

- Every row in the UI report is fixed, apart from those listed under "Left".
- The app has one set of colours, text sizes and corners, in `src/index.css`. `dark:` appears once in the components.
- Contrast was measured on the enabled text in every screenshot. All of it was at least 4.5 except `NULL` in the response tree, which was then fixed. No text is below 11px.
- 305 unit tests pass and 14 are marked as known bugs. 44 tests pass in real Chrome.
- Four states joined the screenshots: the menu, a filter that hides everything, an invalid regular expression, and a response that is not JSON.

**Decisions taken as recommended, easy to change**
- D1: the same neutral look, tidied.
- D2: below 500px the details open under the list.
- D3: Raw shows everything, including `extensions`. Auto Format can be switched off to see the exact text.
- D4: Docs and Learn GraphQL moved to the "more" menu.
- D5: blue means active everywhere.
- D6: subscriptions are listed in time order with the requests.

**Changed from the plan**
- No separate `ToggleGroup` or `Toolbar`: a pressed `Button` in a `Bar` does the same.
- Headers and Messages use the same toolbar and section components as the other tabs.

**Left**
- Subscriptions are still not searchable (B10). The search field says it covers headers, requests and responses.
- GraphQL errors are listed in a tooltip on the count, and in full in the Response tab. The count itself takes no focus (A14).
- The panel inside DevTools was driven by the browser tests, but not looked at by eye: Chrome cannot take a picture of it there.
- Firefox was not run. That is phase 9.
