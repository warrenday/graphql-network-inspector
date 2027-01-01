# Phase 4: Tailwind 4

**Goal:** Tailwind 4.3.5 with no visible change. Restyling is phase 7.

**Needs:** phases 2 and 3. Detail: [research/ui.md](research/ui.md) section 4.

- [x] **4.1 Prepare on v3.** Safe on both versions, and keeps the upgrade small:
  - `RequestView.tsx:221`: delete `justify-be align-center tween`. Do **not** "correct" it to `justify-between`; that would push the caret and title apart (S1).
  - `RequestView.tsx:213`: replace `ml-${...}` with a fixed class (S2).
  - Remove `text-md`, which is not a class (S3).
  - Add one `cn()` helper and use it wherever `className` is interpolated (S4, S5).
  - `PanelSection.tsx:7`: set a light divider colour (S12).
  - `Bar`: use `gap` instead of `space-x`, and drop the negative margins.
  - `index.css`: put base rules in `@layer base`, except the JSON viewer and divider overrides.
  - Delete `variants` from the config.
- [x] **4.2 Upgrade together:** `tailwindcss` 4, its build plugin, `@tailwindcss/forms` 0.5.11, `tailwind-merge` 3. Remove `autoprefixer`, and `postcss` if nothing else needs it.
- [x] **4.3 Convert the config by hand.** The official tool cannot convert this one. Start from `prototypes/ui/tailwind4-start.css`. Keep both colour aliases: `gray` is really neutral and `yellow` is really amber.
- [x] **4.4 Apply the class renames** and check for classes with no CSS (`prototypes/ui/classes.js`).
- [x] **4.5 Set minimum browsers:** Chrome 111, Firefox 128.
- [x] **4.6 Compare against the baseline.** Three things broke in the trial, so check them by name:
  1. the filter box overlapping Clear
  2. near-black lines between sections in light mode
  3. the disabled cursor on the search arrows

**Accepted change:** some blues and greens are slightly more vivid in v4.

**Done when:** screenshots match the baseline apart from that.

## Results (2026-12-30)

- With the old colours put back, 114 of 120 screenshots match Tailwind 3 exactly. The other six are the `@defer` view, where the bottom edge of the blue label is 1px higher from rounding.
- With the new colours, only the shades differ. The baseline was saved again with them.
- The three things that broke in the trial are fine: the filter box, the lines in light mode and the disabled cursor.

**Found on the way**
- Chrome adds its own `body` font to devtools panels. It beat our rule once that was in a layer, so all text shrank to 7.5px. The `body` rule stays outside the layers, and the smoke test checks the size.
- Classes now always beat the forms plugin, which removed the blue border from a focused field in light mode. `Textfield` sets it itself.
- The screenshots did not cover hover, focus, checked or disabled styles, so 30 were added, with their baseline taken from the Tailwind 3 version.
- `classnames` is gone; `cn()` does its job.
