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

- [x] **9.1 Firefox adapter** behind the capture interface from phase 6. The panel opens without crashing.
- [x] **9.2 Hide what cannot work:** the Subscriptions filter.
- [x] **9.3 Firefox smoke test:** same checks as Chrome. Start from `prototypes/tests/ff-read.mjs`.
- [x] **9.4 Check the capture cases:** plain query, mutation, batch, persisted, large response (#140, 5 MB), compressed, `@defer`, service workers, requests made before the panel opened, page reload, Preserve Log.
- [x] **9.5 Check the rest:** theme and theme changes, copy, search including `[` (#173, #179), Export (#124), settings, keyboard, highlighting.
- [ ] **9.6 Store requirements:** data collection wording (D12), minimum version, `web-ext lint` clean, and a rebuild from the source zip that matches.
- [x] **9.7 Upgrade test:** install 2.19.0, update to the new version, confirm settings survive and see what the user is asked.
- [ ] **9.8 Use it by hand** in the latest Firefox and Firefox ESR on a real GraphQL site.
- [x] **9.9 Make the Firefox smoke test required** in CI.

## Results

Uses the simple version (D9). Eleven tests drive the built extension in real Firefox 162. They also passed in 153.0, ESR 153.9, beta 163 and nightly 164.

| Issue | Result |
|---|---|
| #167, #157, #160 | The panel opens and works. It no longer needs `webRequest` |
| #124 Export | Fixed. Firefox gives a page's message to the background script only, which now passes it on to the panel. Tested with a stand-in for graphdev.app |
| #173, #179 | Searching for `[` works |
| #140 large responses | Partly. See below |

- **Large responses.** Firefox itself does not give extensions all of a response over about 1 MB, in every version tried from 153 to nightly. The end is zeros, or missing if compressed. One 5.5 MB brotli response was not reported at all, three times out of three. The panel says that the end may be missing, and shows what there is.
- **A freeze.** Long code blocked Firefox for 4 to 19 seconds. One line of CSS fixed it.
- **Permissions.** Only `storage`. Updating from the published 2.19.0 asks the user nothing, and it had no settings to keep.
- **Minimum version is now 153**, the oldest Mozilla supports apart from 115 for old systems. Export does not work in 140. Older versions keep 2.19.0.
- **Source zip.** A build from it is identical to ours. Mozilla's linter reports no errors.
- **Requests from before the panel is opened** are listed, once devtools is open. One that is still being received at the moment the panel opens can stay "(failed)". Firefox itself reports it that way, 1 time in 12 when provoked.
- **Found in Chrome on the way:** the list could stop following new requests, in a burst or when they arrived before devtools had shown the panel. Both fixed.
- **Not available in Firefox:** pending requests and live subscriptions.

**Still open, for Warren**

- 9.6: the data collection wording (D12). Mozilla's linter warns that it is missing.
- 9.8: use on a real GraphQL site by hand. The tests only use a local server.

## Only if the relay is built later

- Whether an open connection keeps the background script alive, and how the panel reconnects.
- Whether existing users get the new site access on update, or have to grant it. If not granted, the relay sees nothing.
- A finished request arriving before its start event must still give one row.

**Done when:** 9.1 to 9.9 pass on current Firefox.
