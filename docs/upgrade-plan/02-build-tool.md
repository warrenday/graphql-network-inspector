# Phase 2: Build tool

**Goal:** replace craco, Create React App and Jest with WXT, Vite 8 and Vitest. Same app, same behaviour, still on React 17 and Tailwind 3.

**Choice:** [WXT](https://wxt.dev) 0.21.5, pinned exactly because it is not 1.0 yet. It handles the Chrome and Firefox manifests, dev reload and store zips. If it lets us down, CRXJS 3 is the fallback; it also ran this app.

**Already proven** with this app's real source in Chrome 159:
- Edits to components, CSS and Tailwind classes appear in the open DevTools panel in about 50 to 315 ms, with captured requests kept.
- The production build captures live requests.

Detail: [research/build.md](research/build.md). Starting files: `prototypes/wxt/`.

## Steps

- [ ] **2.1 pnpm 12 and Node 24** (needs D7), pinned in `package.json`, `.nvmrc` and CI. Still on craco.
- [ ] **2.2 Vitest 5 replaces Jest.** Rename `jest.` to `vi.`, turn the inline `require()` calls in `networkHelpers.test.ts` into imports, and fix the mock in the `CopyButton` test. All 197 `master` tests passed this way in the trial. Do not use WXT's own Vitest plugin: its fake `chrome` replaced ours and broke 56 tests.
- [ ] **2.3 WXT config and entry points:** panel, DevTools page, background and share script. Copy names, IDs and permissions from the published manifests. Firefox stays on Manifest V3 and drops `debugger`.
- [ ] **2.4 Highlight worker.** In WXT dev mode the current way of loading it **freezes the whole panel**. Build it as its own script, and highlight on the main thread in plain browser-tab mode. The two parts have not been tried together.
- [ ] **2.5 Theme CSS.** Import the highlight themes instead of switching `<link>` tags, which fail in dev mode.
- [ ] **2.6 Share address.** `https://www.graphdev.app`, confirmed in both published versions, exists only in an ignored file that is missing on this machine. Commit it in `.env.production`, stop ignoring that file, and fail the build when it is missing. Today the build succeeds with Share broken.
- [ ] **2.7 Delete the old tooling:** `craco.config.js`, the four `scripts/set-*.js`, `public/manifest.json`, `react-app-env.d.ts`, and the packages they needed.
- [ ] **2.8 Zips.** One command for Chrome, Firefox and the Firefox source zip Mozilla asks for. The source zip must include `.env.production`. **Check that each zip holds only the current build:** the published Chrome download is 18 MB because it carries about 30 old builds. The trial zip was 1.2 MB.
- [ ] **2.9 CI:** install from the lockfile, types, lint, tests, both builds, `web-ext lint`, Chrome smoke test, zips kept as artifacts. Update the old actions and stop running everything twice on branches.
- [ ] **2.10 README:** how to run it, load it in each browser, use the browser-tab mode, and release.

## Check by hand in a normal Chrome window

The trials used an automated, windowless Chrome, so look at these yourself:
- [ ] Edit a component with the panel open: it updates and keeps its rows.
- [ ] Open a response over 500 characters: highlighted, no freeze.
- [ ] Share opens graphdev.app with the request filled in.
- [ ] Settings survive reopening DevTools.
- [ ] Compare the new Chrome manifest with the published one. New permissions would prompt every user.

**Known limit:** editing the background script reloads the extension, which may close DevTools. Panel edits do not.

**Done when:** no craco, react-scripts or Jest remains, CI is green, and the visual baseline from phase 1 matches.
