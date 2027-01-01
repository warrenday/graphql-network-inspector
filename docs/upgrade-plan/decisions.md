# Decisions for Warren

If there is no answer by the time a phase needs one, work on that step waits.

## Needed first

| # | Question | Recommendation | Needed by |
|---|---|---|---|
| D0 | Remove the uncommitted Chrome 152 workaround? | **Decided 2026-12-30: yes, all of it.** Nothing kept | Phase 0 |
| D7 | Move from Yarn 1 to pnpm? | **Yes.** Yarn 1 is no longer developed. npm is the lower-effort alternative | Phase 2 |

## Look and layout

| # | Question | Recommendation | Needed by |
|---|---|---|---|
| D1 | Keep the current look or match Chrome DevTools? | **Keep it, tidied** | Phase 7 |
| D2 | What happens in a narrow panel? | **Stack** details under the list below about 500px | Phase 7 |
| D3 | Response and Response (Raw): two tabs, or one with a switch? | **Keep two,** and make Raw show exactly what was received | Phase 7 |
| D4 | Docs and Learn links take a third of the toolbar | **Move them into the "more" menu** | Phase 7 |
| D5 | Active colour is sometimes grey, sometimes blue | **Blue** everywhere | Phase 7 |
| D6 | Subscriptions are pinned above requests | **Use time order,** like everything else | Phase 7 |

## Behaviour and release

| # | Question | Recommendation | Needed by |
|---|---|---|---|
| D8 | Export while a request is pending | **Disable it** until the response arrives | Phase 8 |
| D9 | Firefox: simple version first, or full version? | **Simple first.** Finished requests only, no extra permissions. See [phase 9](09-firefox.md) | Phase 9 |
| D10 | Should the Chrome smoke test block merging? | **Yes,** once it has been stable for two weeks. Firefox once phase 9 is done | Phase 5 |
| D11 | Which issues to close without a code change | #201, #202, #117, #182, #192, reasons in [phase 8](08-issues.md) | Phase 8 |
| D12 | Firefox asks what data the extension collects. Export sends a request to graphdev.app when the user clicks it | Warren to decide the wording | Phase 9 |

## Assumed unless told otherwise

- `mock-server` stays, because the README links to a hosted copy as the public demo.
- The extension names, IDs and Chrome permissions do not change.
