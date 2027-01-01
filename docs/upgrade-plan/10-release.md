# Phase 10: Release

**Goal:** both stores updated, and every GitHub issue answered.

- [ ] **10.1 Final audit:** outdated packages, security advisories, bundle size and memory, compared with the starting figures below.
- [ ] **10.2 Version:** 3.0.0 is suggested, given the size of the change. Write release notes.
- [ ] **10.3 Test the exact zips** in clean Chrome and Firefox profiles, not a dev build.
- [ ] **10.4 Update from the published version** in Chrome and confirm there is no new permission prompt.
- [ ] **10.5 Store pages:** new screenshots in light and dark.
- [ ] **10.6 Chrome release,** gradually if the store offers it. Watch for reports before continuing.
- [ ] **10.7 Firefox release.**
- [ ] **10.8 Reply to and close each issue,** naming the version that fixes it. Close PR #208 with thanks if its approach was used another way.
- [ ] **10.9 Optional:** automate uploads with `wxt submit`. Store credentials come from Warren.
- [ ] **10.10 Tidy up:** remove `research/` and `prototypes/`, and update `CLAUDE.md` and the README.

| Measure | Start |
|---|---|
| Published Chrome download | 18 MB |
| Main script | 2.13 MB |
| Memory, 600 requests of 100 KB | 403 MB |
| Known advisories (production) | 243 (5) |
| Tests | 197 |

**Done when:** both stores serve the new version and no open issue is left without a decision.
