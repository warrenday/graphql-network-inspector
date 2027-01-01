# Phase 9: Firefox

**Goal:** the extension works smoothly on current Firefox, with tests that prove it, so releases can resume.

**Where it stands:** Firefox users have 2.19.0 from December 2023. Current code crashes as soon as the panel opens, because Firefox does not give DevTools panels `webRequest` or `debugger`.

**Issues:** #167, #157, #160, #124, #140, #173, #179.

## Two ways to capture requests

| | Simple | Full |
|---|---|---|
| How | DevTools' own finished-request events | Those, plus start events relayed from the background script |
| Pending requests | Not shown; a row appears when the request finishes | Shown |
| Permissions | None, like the published 2.19.0 | `webRequest` and access to all sites |
| Proven in Firefox 162 | The event reaches the panel | The relay reaches the panel, with request bodies |

**Recommendation: ship the simple version first** (D9). The matching work for #197 already builds rows from finished requests alone, so it adds little code. It also avoids asking existing users for new access. Add the relay later if people miss pending requests.

Live subscriptions need `debugger`, so they are not available in either version.

## Steps

- [ ] **9.1 Firefox adapter** behind the capture interface from phase 6. The panel opens without crashing.
- [ ] **9.2 Hide what cannot work:** the Subscriptions filter.
- [ ] **9.3 Firefox smoke test:** same checks as Chrome. Start from `prototypes/tests/ff-read.mjs`.
- [ ] **9.4 Check the capture cases:** plain query, mutation, batch, persisted, large response (#140, 5 MB), compressed, `@defer`, service workers, requests made before the panel opened, page reload, Preserve Log.
- [ ] **9.5 Check the rest:** theme and theme changes, copy, search including `[` (#173, #179), Export (#124), settings, keyboard, highlighting.
- [ ] **9.6 Store requirements:** data collection wording (D12), minimum version, `web-ext lint` clean, and a rebuild from the source zip that matches.
- [ ] **9.7 Upgrade test:** install 2.19.0, update to the new version, confirm settings survive and see what the user is asked.
- [ ] **9.8 Use it by hand** in the latest Firefox and Firefox ESR on a real GraphQL site.
- [ ] **9.9 Make the Firefox smoke test required** in CI.

## Only if the relay is built later

- Whether an open connection keeps the background script alive, and how the panel reconnects.
- Whether existing users get the new site access on update, or have to grant it. If not granted, the relay sees nothing.
- A finished request arriving before its start event must still give one row.

**Done when:** 9.1 to 9.9 pass on current Firefox.
