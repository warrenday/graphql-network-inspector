# Build tooling: replacing craco / CRA

Line refs are to the clean master clone. **[V]** = I ran it or read it at source. **[I]** = inferred, not proven. Registry data read 2026-12-30.

## 1. Decision

- **Use WXT 0.21.5 on Vite 8.** Fallback: **CRXJS 3.0.x on Vite 8**. Both ran the real app source, still on React 17 and Tailwind 3, in a real Chrome 159 devtools panel with working HMR **[V]**.
- **Do the build swap first, before React, Tailwind or UI changes.** The prototypes prove it does not depend on them.
- Package manager: pnpm. Node: 24 LTS. TypeScript: 6.0.x, not 7 (section 8).

Why WXT over CRXJS, given that both pass HMR:

| Need | WXT | CRXJS |
|---|---|---|
| Chrome/Firefox manifests | One config function with `browser`; emits `service_worker` or `scripts` itself [V] | You write the per-browser branch [V] |
| Store zips | `wxt zip`, including the Firefox sources zip [V] | Own script |
| Store upload | `wxt submit` (documented, not run) | Own script |
| Per-browser code | `import.meta.env.FIREFOX` (documented) | Own `define` |
| Firefox track record | First-class target | Dev-mode Firefox fixes appear in the 3.0.1 changelog; npm `latest` is 3.0.0. Docs gap is open as issue #1222 |
| Worker URL unchanged in dev | **No, freezes the panel** (section 3) | **Yes** [V] |
| Background edit in dev | Reloads the extension; DevTools closed [V] | Not tested |

CRXJS wins on the worker. WXT needs one small worker change, and saves the manifest and packaging scripts.

## 2. Options compared

| Option | Latest (date) | Vite | State | Verdict |
|---|---|---|---|---|
| WXT | 0.21.5 (2026-10-26) | ^6.3.4, 7, 8 | Repo pushed 2026-12-29; 10.9k stars; 1.15M weekly downloads | **Pick** |
| @crxjs/vite-plugin | 3.0.0 (2026-09-24) | 3 to 8 | Pushed 2026-12-21; 522k weekly downloads | **Fallback** |
| vite-plugin-web-extension | 4.5.1 (2026-04-06) | 4 to 8 | Last push is that release; same original author as WXT | No |
| extension (Extension.js) | 4.6.0 (2026-12-24) | not Vite-based as far as I know [I] | Very active; 17k weekly downloads | No: small user base, not prototyped |
| Plasmo | 0.90.5 (2025-05-17) | not Vite [I] | No release for 19 months, though the repo has recent pushes | No |
| @samrum/vite-plugin-web-extension | 5.1.1 (2024-09-26) | 4, 5 only | Stale | No |
| Plain Vite + own scripts | 8.4.6 | n/a | n/a | No: you would rebuild dev HTML, CSP, reload and IIFE content scripts |
| Stay on CRA | react-scripts 5.0.1 (2022-04-12), craco 7.1.0 (2023-03-11) | n/a | react-scripts peers TypeScript ^3 or ^4 | No: blocks the TypeScript upgrade |

WXT is pre-1.0. Its upgrade guide calls 0.20 the 1.0 release candidate, yet 0.21 still had breaking changes. Pin the exact version.

## 3. What the prototypes proved

Location: `/private/tmp/claude-501/s/693625673100/scratchpad/proto-build/` (`wxt/`, `crx/`, `vt/`; test drivers `hmr.js`, `tab.js`, `ff.py`). It is temporary storage: copy `wxt/wxt.config.ts` and `wxt/src/entrypoints/` if wanted. Chrome runs were headless Chrome for Testing 159; Firefox was 162.0.2 headless.

| Check | WXT | CRXJS |
|---|---|---|
| Production build of the real app, both browsers | Pass, about 3s | Pass, <1s Vite time |
| Production panel captures live requests in DevTools | Pass | Not run |
| Production worker highlights >500 chars | Pass (Chrome and Firefox) | Not run |
| Bundled TS background with an `@/` import, reached by `runtime.connect` from the panel | Pass (Chrome and Firefox) | Pass (Chrome dev) |
| **Component edit appears in the open panel** | **158 to 315ms, no reload, captured rows kept** | **157ms, same** |
| CSS edit / brand-new Tailwind class | 103 to 157ms / 53 to 105ms | 106ms / 153ms |
| Plain tab with mocks, HMR | Pass: `localhost:<port>/src/entrypoints/panel/index.html`, press `1` | Pass: `/panel.html` |
| Firefox dev build loads panel code from localhost | Pass | Not run |

"No reload" was checked with a `window` marker that survived each edit.

### Traps found

1. **The highlight worker freezes the panel under WXT dev [V].**
   - `src/hooks/useHighlight/index.ts:19` resolves to `http://localhost/...`. Constructing that worker from the extension panel does not throw, so the `try/catch` at :18-22 does not help. The whole panel then stops responding.
   - Reproduced with the automation tool disconnected (a 1s ticker stopped at construction). Not reproduced in a headed browser.
   - Fix A: a WXT unlisted script, `src/entrypoints/highlight-worker.ts`, loaded as `/highlight-worker.js`. Proven in the dev panel. It will not exist in plain-tab mode, so use the main thread there.
   - Fix B: `if (import.meta.env.DEV) return undefined`. Used for the HMR proof, but the worker then only runs in production builds.
   - Recommend A, with a main-thread fallback when not on an extension origin. That combined version is not built yet.
2. **highlight.js theme links 404 in WXT dev [V].** `/css/atom-one-*.css` in the HTML is rewritten to `/@fs/css/...`. Import the CSS instead, scoped under `.dark` / light, and delete the link toggling in `src/hooks/useTheme.ts:9-21`. Production is fine.
3. **Background edits reload the extension, and DevTools closed [V, headless].** Reopen it after background changes. UI edits are unaffected. Headed behaviour is untested.
4. **Do not use WXT's `browser` import for devtools APIs.** WXT issue #2039: `browser.devtools` was undefined in early Chrome 144, later fixed in Chrome. The repo already goes through `chromeProvider`, so keep `chrome`. The prototype sets `imports: false` to avoid auto-imports.
5. **Firefox rejects ports in match patterns [V].** `http://localhost:3000/draft?*` logs "Hostname cannot include a port". Dev only; use a portless pattern for Firefox dev.
6. **`prettier` is a devDependency but ships in the app** (`src/hooks/useFormattedCode.ts:1-2`). Move it to dependencies.
7. `uniqid` pulls in Node's `os`, giving a Vite warning. It works; replacing it with `crypto.randomUUID()` removes the warning.
8. WXT adds `tabs`, `scripting`, a localhost CSP and an Alt+R command to **dev** manifests only. Production manifests were clean [V].

### Firefox

- The panel currently crashes on Firefox 162 with `webRequest is undefined`, in both WXT builds [V]. That is the known app bug, not a build fault. The background script and worker both ran in the same panel.
- Localhost in the MV3 CSP is allowed only for temporarily loaded add-ons, from Firefox 147 (Mozilla bug 1864284, fixed). So Firefox dev needs 147+.
- **HMR updates inside a Firefox panel are not proven**; I only saw the code load from the dev server.

## 4. Target layout

```
wxt.config.ts
public/icon.png
src/entrypoints/background.ts           TS, bundled; hosts the Firefox webRequest relay
src/entrypoints/devtools/{index.html,main.ts}
src/entrypoints/panel/index.html        loads src/index.tsx
src/entrypoints/share.content.ts
src/entrypoints/highlight-worker.ts
```

Config that built successfully (dev port and disabled browser launch omitted):

```ts
export default defineConfig({
  srcDir: 'src', modules: ['@wxt-dev/module-react'], imports: false,
  targetBrowsers: ['chrome', 'firefox'],
  manifestVersion: 3,               // needed: WXT defaults Firefox to MV2
  vite: () => ({ define: { __APP_VERSION__: JSON.stringify(pkg.version) } }),
  manifest: ({ browser, command }) => ({ /* name, icons, permissions, gecko id */ }),
})
```

- Register background listeners synchronously inside `main()`; WXT imports the file in Node at build time, so no runtime API calls outside it.
- WXT derives `version` from package.json and `@/` from `srcDir`.
- Set `webExt.chromiumArgs` to `--auto-open-devtools-for-tabs` plus a persistent profile for daily dev [I]. WXT only opens a browser if `web-ext` is installed.
- The panel moves from `/index.html` to `/panel.html`, and output from `build/` to `.output/`. The extension IDs are unaffected.

## 5. File-by-file

| File | Action |
|---|---|
| `craco.config.js` | Delete. PostCSS (:14-18), alias (:25-28), public copy (:31-42), write-to-disk (:45-53) are all covered |
| `scripts/set-chrome-settings.js`, `set-firefox-settings.js` | Delete; WXT writes the right background key. Gecko id (`set-firefox-settings.js:9`) moves to config **unchanged** |
| `scripts/set-manifest-version.js` | Delete |
| `scripts/set-manifest-content-script.js` | Delete; `matches` is computed in `share.content.ts` |
| `public/manifest.json` | Delete; generated |
| `public/index.html` | Rewrite as the panel HTML. Drops `%PUBLIC_URL%`, a missing `logo192.png` (:13), and the web-app manifest link (:18) |
| `public/background.js` | Move to `src/entrypoints/background.ts` |
| `public/contentScript_export.js` | Move to `share.content.ts` |
| `public/devtools/*` | Move to `src/entrypoints/devtools/`; panel path becomes `/panel.html` |
| `public/css/*` | Move into src as imported CSS (trap 2) |
| `public/highlight.js/styles/atom-one-dark.css` | Delete; 0 bytes |
| `public/icon.png` | Keep. Only a 128 icon is declared; consider 16/32/48 |
| `src/react-app-env.d.ts` | Delete; declare `__APP_VERSION__` and env types |
| `src/components/VersionNumber/index.tsx:4` | Use `__APP_VERSION__` |
| `src/hooks/useShareMessage.tsx:78` | Use `import.meta.env.WXT_SHARE_TARGET_URL` |
| `src/hooks/useHighlight/*` | Trap 1 |
| `tsconfig.json`, `tsconfig.base.json` | One file extending `.wxt/tsconfig.json`. Target is ES5 today (:3), and it includes a nonexistent `devtools` dir (:26) |
| `jest.config.js`, `jest.setup.ts`, package.json `jest` | Delete; replace with `vitest.config.ts`. The setup file in use looks to be `src/setupTests.ts`, making the root pair dead [I] |
| `.eslintrc.json`, package.json `eslintConfig` | Replace with flat `eslint.config.js`. The `react-app` block looks unused because `.eslintrc.json` is root [I] |
| `tailwind.config.js` | Update `content` path; replaced later by the Tailwind 4 work |
| `.nvmrc` | `lts/*` to `24` |
| `.gitignore` | Add `.output`, `.wxt`; drop `/build*`; change `.env.*` (:31) |
| `.vscode/settings.json` | Set Prettier as formatter; add an extensions recommendation |
| `README.md` | Rewrite Local Development: dev, tab mode, load-unpacked path, Firefox, release |
| `.serverless/meta.json` | Delete; unrelated, tracked, and holds account and org IDs in a public repo |
| `mock-server/tsconfig.tsbuildinfo` | Untrack |

Dependencies removed: `@craco/craco`, `react-scripts`, `copy-webpack-plugin`, `bestzip`, `dotenv`, `util`, `@types/jest`. `@testing-library/react-hooks` belongs in devDependencies until React 18+ replaces it.

Proposed scripts: `dev`, `dev:firefox`, `build`, `build:firefox`, `zip`, `zip:firefox`, `test`, `lint`, `check-types`, `postinstall: wxt prepare`. Keep `start` as an alias of `dev`.

## 6. Env vars

- Today: `REACT_APP_VERSION` (inlined by the build script) and `REACT_APP_SHARE_TARGET_URL`.
- **The production share URL lives only in an ignored, untracked file** (`.gitignore:31`; no `.env*` in git history or in the checkout on this machine). Without it the build still succeeds, but the content script matches `https://localhost:3000` (`set-manifest-content-script.js:11`; seen in the existing test build) and Share has no valid URL. A release from this machine or CI would silently break Share.
- Fix: commit `.env.production` with `WXT_SHARE_TARGET_URL`, and fail the production build if it is missing. It is a public URL. **I used `https://www.graphdev.app` as a guess; confirm the exact host against the published extension.**
- Only `WXT_` and `VITE_` prefixes reach runtime code.

## 7. CI, packaging, release

Current workflow problems (`.github/workflows/test.yml`):
- Node 18 (:12); current Vite, WXT, Vitest and jsdom all need newer.
- `checkout@v1`, `setup-node@v1`, `cancel-workflow-action@0.4.1` (:16-23). Use `checkout@v7`, `setup-node@v7` (latest releases v7.0.1, v7.2.0), and a built-in `concurrency` group.
- Yarn install is not frozen (:33); no cache; **no build step**, so a broken bundle passes CI.
- `push` and `pull_request` both trigger, doubling runs on in-repo branches.

**Lint skips most files [V].** The unquoted glob in `package.json` (`src/**/*.*`) expands one level in `sh`: 60 paths across src and public, against 153 files in src. Expect a backlog when it is fixed.

Target jobs:
1. Install (frozen), type check, lint, test.
2. Zip both browsers, run `web-ext lint`, upload artifacts.
3. A Chrome smoke test that opens the panel; `hmr.js` is a starting point.
4. Release: manual or tag trigger, protected environment, `wxt submit --dry-run` first. Store credentials must come from the owner.

Packaging:
- `wxt zip` gave a 1.24MB zip per browser [V].
- `wxt zip -b firefox` also made a sources zip [V], but it **omitted `.env.production`**, so a Mozilla reviewer's rebuild would differ. Add it through `zip.includeSources` / `zip.dotSources`, plus build instructions.
- `web-ext lint` on the Firefox build: 0 errors, 11 warnings (dynamic `innerHTML`, missing data-collection declaration).
- Firefox `data_collection_permissions`: required for new extensions since 2025-11-03, and for existing ones "at a later date". `PRIVACY.md` suggests `required: ["none"]`, but the graphdev.app export makes that the owner's call. Supported from Firefox 140.

Permissions:
- Chrome: keep `webRequest`, `storage`, `debugger`, `<all_urls>`. Adding permissions can trigger a re-approval prompt, so compare the generated manifest with the published one before release.
- Firefox: drop `debugger` (unsupported). Subscription monitoring then needs hiding or another approach.
- Set `strict_min_version` and `minimum_chrome_version` deliberately; neither is set today.

## 8. Package manager and versions

- **Move to pnpm 12.** Yarn 1's last release was 2024-03. An isolated pnpm install, build and test run of the app worked [V]. Neither yarn nor pnpm is on this machine's PATH (`corepack` is), and `mock-server` already uses npm. pnpm needed `allowBuilds` entries for `esbuild` and `spawn-sync`; the build worked with both denied.
- npm is a fine lower-effort choice; the WXT and CRXJS prototypes used it (with `--legacy-peer-deps`).
- The `@types/react` resolutions (package.json) become pnpm `overrides`, or go away with the React upgrade.
- **TypeScript 6.0.x, not 7.1.2:** `typescript-eslint` 8.79 peers `<6.1.0`. The prototype ran 5.9.
- Node 24.24 is active LTS; 26 is also LTS now. Vitest 5 needs 22.12+, 24 or 26+; jsdom 31 needs 22.22.2+ or 24.15+.
- Under WXT's stricter tsconfig, non-test code showed `override` errors in `ErrorBoundary/index.tsx:52-63` and `Uint8Array` typing errors in `gzip.ts:35` and `mock-requests.ts:213`. I had turned off `noUncheckedIndexedAccess` and `verbatimModuleSyntax`; expect more with them on.

### Tests

react-scripts supplies Jest, so removing it forces a runner change in the same phase. Vitest 5 with a mechanical `jest.` to `vi.` rename: **173 of 195 collected tests pass** [V]. What is left is small:
- All 22 failures: inline `require('./networkHelpers')` in `networkHelpers.test.ts` (:424 onwards). Use imports.
- The `CopyButton` suite does not load because its mock needs a `default` key, so its tests are not in the 195.

Do **not** use WXT's Vitest plugin yet: its fake `chrome` has `devtools`, so `chromeProvider` picks it over the repo's mock. It caused 56 failures (some from a missing version define). Plain Vitest with the `@` alias is enough.

## 9. Suggested order

1. Baseline: save the published Chrome and Firefox manifests and confirm the share URL.
2. pnpm and Node 24, still on CRA.
3. Vitest replaces Jest; all tests green.
4. WXT entrypoints and config; delete craco and scripts; fix the worker and theme CSS.
5. CI with build, lint and smoke test; fix the lint glob.
6. Compare manifests, then test both production zips by hand in headed browsers.
7. Only then upgrade TypeScript, ESLint, React and Tailwind.
8. Firefox relay in `background.ts`; release automation.

Steps 3 and 4 can each be reverted alone. The build phase is mostly file moves plus the worker and CSS changes.

## 10. Risks

| Risk | Mitigation |
|---|---|
| WXT breaks before 1.0 | Pin exact version. App code touches WXT only in entrypoints and config, so moving to CRXJS is contained |
| Worker freeze returns | Smoke test clicks a request with a body over 500 chars |
| Share breaks silently | Required env var, plus a manifest assertion in CI |
| Dev and production differ (CSP, worker, permissions) | Smoke-test the production zip, not only dev |
| Firefox signing rebuild differs | Include env file and lockfile; rebuild from the sources zip in CI |
| Bundle size: 1.95MB panel and 952kB worker, minified | Import only the `json` and `graphql` highlight.js languages, which are the only two used (`useHighlight/index.ts:4`) |

## 11. Not proven

- Anything in a headed browser, including daily use in a normal Chrome profile.
- HMR updates inside a Firefox panel; Firefox relay under this build.
- The combined worker fix (Fix A plus tab fallback).
- `wxt submit`, store acceptance, and the actual production share URL.
- The Share content script end to end. It was built and its match pattern checked, not exercised.
- WXT with React 19, Tailwind 4 or TypeScript 6 on this codebase.
- CRXJS production panel at runtime, and CRXJS on Firefox at runtime.

## Sources

- WXT: https://wxt.dev/guide/essentials/entrypoints.html, /config/browser-startup.html, /config/environment-variables.html, /publishing.html (same path), https://wxt.dev/guide/resources/upgrading.html
- WXT issue #2039: https://github.com/wxt-dev/wxt/issues/2039
- CRXJS changelog: https://github.com/crxjs/chrome-extension-tools/blob/main/packages/vite-plugin/CHANGELOG.md
- Firefox localhost CSP: https://bugzilla.mozilla.org/show_bug.cgi?id=1864284
- Firefox data consent: https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/
- Versions and downloads: registry.npmjs.org, api.npmjs.org, nodejs.org/dist/index.json, GitHub releases API
