# Phase 0: Clean start

**Goal:** a clean `master` with a recorded starting point.

- [x] **0.1 Drop the uncommitted Chrome 152 workaround.** Done 2026-12-30, all of it, on Warren's instruction. No patch was kept.
- [x] **0.2 Match `master` on GitHub.** Already up to date at 0017c85.
- [x] **0.3 Move the real bugs it touched to phase 8:** failed requests stay pending forever, and `getRequestBody` does not catch async errors.
- [x] **0.4 Correct `CLAUDE.md`** so it describes `master`, not the workaround.
- [x] **0.5 Record the baseline.** `master` on 2026-12-30: types pass, 26 test files, 197 tests passing, 78.6% line coverage. Published manifests are saved in `prototypes/published-manifests/`.
- [ ] **0.6 Remove stray tracked files:** `.serverless/meta.json`, which is unrelated and holds account IDs in a public repo, and `mock-server/tsconfig.tsbuildinfo`. Ignore both. The IDs stay in git history; they are identifiers, not passwords.

**Done when:** `git status` is clean apart from this plan, and types, lint and tests pass.
