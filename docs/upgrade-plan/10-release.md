# Phase 10: Release

**Goal:** both stores updated, and every GitHub issue answered.

- [x] **10.1 Final audit:** outdated packages, security advisories, bundle size and memory, compared with the starting figures below.
- [x] **10.2 Version:** 3.0.0 is suggested, given the size of the change. Write release notes.
- [x] **10.3 Test the exact zips** in clean Chrome and Firefox profiles, not a dev build.
- [x] **10.4 Update from the published version** in Chrome and confirm there is no new permission prompt.
- [ ] **10.5 Store pages:** new screenshots in light and dark.
- [ ] **10.6 Chrome release,** gradually if the store offers it. Watch for reports before continuing.
- [ ] **10.7 Firefox release.**
- [ ] **10.8 Reply to and close each issue,** naming the version that fixes it. Close PR #208 with thanks if its approach was used another way.
- [ ] **10.9 Optional:** automate uploads with `wxt submit`. Store credentials come from Warren.
- [ ] **10.10 Tidy up:** remove `research/` and `prototypes/`, and update `CLAUDE.md` and the README.

| Measure | Start | Now |
|---|---|---|
| Published Chrome download | 18 MB | 0.32 MB |
| Main script | 2.13 MB | 0.70 MB |
| Memory after 600 requests | 403 MB | 11 MB, measured in phase 8 |
| Known advisories (production) | 243 (5) | 9 (0) |
| Tests | 197 | 382, and 60 in real browsers |

## Results so far

- **10.1** The nine advisories left are in build tools that do not ship. Not upgraded: graphql 17 (step 3.16) and TypeScript 7.
- **10.2** The version is 3.0.0. Notes are in `docs/release-notes-3.0.0.md`.
- **10.3** The zips hold exactly the builds that the browser tests drive, each in a new profile.
- **10.4** Compared, not installed over the old version: Chrome's permissions are the same as in the published 2.26.1, so there is nothing new to approve. Settings are stored under the same names.
- **10.5** Screenshots for the store are in `docs/store-screenshots/`. They still have to be uploaded.
- **10.8** Draft replies are in `issue-replies.md`. None have been posted.

Left for Warren: 10.5 to 10.8, and the two open steps of phase 9. 10.10 waits until the release is out, as the review still uses these files.

**Done when:** both stores serve the new version and no open issue is left without a decision.
