# Upgrade plan

Modernise the whole repo first, then fix the open issues, then release to Chrome and Firefox. Written 2026-12-30 against `master` (0017c85, v2.26.1).

## Phases

Work top to bottom. Tick steps off in each file as they land.

| # | Phase | Result | Status |
|---|---|---|---|
| 0 | [Clean start](00-clean-start.md) | Chrome 152 workaround gone, known starting point | Done |
| 1 | [Safety net](01-safety-net.md) | Tests that notice a broken upgrade | Done |
| 2 | [Build tool](02-build-tool.md) | craco replaced by WXT and Vite, hot reload inside DevTools | Not started |
| 3 | [Packages](03-packages.md) | Everything current, including React 19 and TypeScript 6 | Not started |
| 4 | [Tailwind 4](04-tailwind.md) | Upgraded with no visible change | Not started |
| 5 | [Tests and fixtures](05-test-foundations.md) | One set of realistic mock data, one fake Chrome | Not started |
| 6 | [Code quality](06-code-quality.md) | Clear structure, capture code separate from React | Not started |
| 7 | [UI sweep](07-ui-sweep.md) | Consistent and accessible in light and dark | Not started |
| 8 | [Issues](08-issues.md) | All 30 GitHub issues and the extra bugs found | Not started |
| 9 | [Firefox](09-firefox.md) | Working on current Firefox, proven by tests | Not started |
| 10 | [Release](10-release.md) | Both stores updated, issues closed | Not started |

Choices that need Warren are in [decisions.md](decisions.md), each with a recommendation and the phase that needs it.

## Why this order

- **Tests come first.** Today's tests stay green even when main features are broken.
- **The build tool comes before packages.** The current one blocks new TypeScript, and several new packages do not work with its test runner.
- **React comes before the UI work.** Several replacement UI libraries need React 18 or later.
- **Fixtures come before the capture rewrite,** which is the riskiest code change.
- **Some bugs are fixed early.** Where an upgrade step replaces the faulty code, the fix lands there.

## How each step is done

1. Each phase is one branch and one PR, stacked on the phase before it. Small commits inside. Warren reviews the stack on GitHub and merges it.
2. For a bug: write a failing test first, then fix it.
3. Before moving on, run types, lint, unit tests, the build and the Chrome smoke test.
4. Look at the real panel for anything visible, in light and dark.
5. Tick the step. If something unexpected turns up, write it in the phase file.

If a step fails its checks, stop there. Do not start the next one.

Commands: `yarn check-types`, `yarn lint`, `CI=true yarn test`, then `yarn build` followed by `yarn test:e2e` and `yarn test:visual`.

## Ground rules

- No workarounds for temporary Chrome bugs. Wait for Chrome to fix them.
- Phases 2 to 4 change no behaviour or appearance on purpose, except where a step says so.
- Merging, closing or commenting on issues, and store releases need Warren's go-ahead.

## Supporting material

- `research/`: the five audits behind this plan, with line numbers and evidence. They label what was proven and what was inferred. Where an audit and a phase file disagree, the phase file wins. `/private/tmp` paths in them were temporary.
- `prototypes/`: scripts and config from the trials, to copy from. They are not finished code, and some contain paths that need changing.

Remove both folders when the plan is finished.
