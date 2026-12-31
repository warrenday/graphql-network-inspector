# Phase 8: GitHub issues

All 30 open issues, checked one by one on 2026-12-30 against `master` (0017c85, v2.26.1).
Tested live in Chrome 159 and Firefox 162 unless a row says otherwise.

These are worked on **after** the general upgrade, one at a time. For each one:

1. Write a failing test that reproduces it on the upgraded code. If it no longer fails, record that and stop.
2. Fix it.
3. Run types, lint, unit tests and the browser smoke tests.
4. Tick it off here. Close it on GitHub only once the fix has been released.

Rule: no workarounds for temporary Chrome bugs. A bug that started with a Chrome release is only fixed here if it is still present in stable Chrome and the change is deliberate.

## Bugs, in order

### 1. #205: log clears on client-side route changes
- **Seen:** `history.pushState` empties the list with Preserve Log off.
- **Cause:** `onNavigate` uses `devtools.network.onNavigated`. Since Chrome 153 that event also fires for same-document navigation. The upstream change (DevTools commit b20d97a5) was deliberate, to track URLs in single-page apps, and it is still there in 159.
- **Same cause, also seen (phase 1):** in 4 of 20 reloads the event arrived after the new page's first request, and the panel dropped that request because it was still pending, even with Preserve Log on. Remove the `reload` wait in `e2e/smoke.test.mjs` once fixed.
- **Fix:** detect real page loads instead. PR #208 listens for `main_frame` requests through `webRequest`. That PR has not been tested here, and it must go through the new capture layer because Firefox panels have no `webRequest`.
- **Done when:** pushState, replaceState and hash changes keep the log; reload and full navigation clear it; Preserve Log still works; pending requests survive a pushState.

### 2. #197, #138, #176: finished requests are missing
- **Seen:** requests sent with `ky` (#197), through a passthrough service worker, and answered by a mocking service worker such as MSW (#138, #176) never appear. `fetch(new Request(...))` on its own works.
- **Cause:** `handleRequestFinished` drops any DevTools request that has no matching `webRequest` entry. Raw events recorded:

  | Case | webRequest | DevTools finished |
  |---|---|---|
  | ky | body is `{"error":"Unknown error."}` | 1 event, with body |
  | Passthrough service worker | tabId is -1, so our tab filter excludes it | **2 events**, with body |
  | Mocking service worker | no events | 1 event, with body |

- **Fix:** match in this order:
  1. Same method, URL and body: take the start time nearest to the finished request.
  2. Same method and URL, where the start body could not be read (ky): nearest start within about a second.
  3. No match: build the row from the DevTools request alone.
- **Rules that keep it safe:**
  - Ignore an unmatched request that started before the last Clear, or cleared rows come back.
  - The passthrough case must give one row. Pair its two events using Chrome's service worker fields and their overlapping times.
  - Identical requests sent together stay separate rows.
  - Merge requests loaded from history with live ones, never replace them.
- **Check while building:** whether start times still agree under throttling and caching.
- **Detail:** [research/code.md](research/code.md) section 3.
- **Limit:** these rows can only appear once finished, not as pending.

### 3. #132: tab dies
- **Seen:** 60 MB of responses left 406 MB of heap after forced garbage collection. 800 responses of 100 KB reached 1.2 GB.
- **Cause (proven by heap snapshot):** `components/Table/index.tsx:81` passes react-table's whole state to every cell, and React 17 keeps each row's first copy. Every row therefore holds all the rows before it, so memory grows with the square of the row count.
- **Second cause:** bodies of ordinary, non-GraphQL uploads are kept until Clear.
- **Fixed by:** steps 3.9 and 6.3. A trial fix took 600 requests from 403 MB to 82 MB.
- **Clear does work, but late:** memory was released after the next few requests, not straight away. This comes from React 17, so remeasure on React 19 before changing anything.
- **Not proven:** the reporter's crash was not triggered. This is the likely cause.
- **Done when:** 600 small requests stay under about 40 MB, and memory drops after Clear.

### 4. #200: crash "Cannot read properties of undefined (reading 'length')"
- **Seen:** open a Rails ActionCable subscription message with "full message" turned off. It does not crash with the default setting.
- **Fixed in phase 6** (6.7). Close once released.
- **Cause:** `MessageView` stringifies `message.data.payload`. Rails messages have no `payload`, so `CodeView` receives `undefined`.
- **Fix:** give every message format one normalised shape, and show the whole message when there is no payload.

### 5. #184, #180: persisted operations
- **Seen:** `{documentId, variables, operationName}` bodies, and hash URLs such as `/graphql/<hash>/<operationName>`, never appear. Only `extensions.persistedQuery` is recognised.
- **Fix:** accept `documentId`. Recognise hash URLs using the `application/graphql-response+json` Accept header as well as the URL, so ordinary REST calls are not picked up.
- **Watch for:** false positives. Add negative tests with ordinary REST requests.

### 6. #168: newer `@defer` / `@stream` format
- **Seen:** the older `path` format merges correctly. In the newer `pending` / `id` / `completed` format the deferred data is lost from the merged view, and `pending` leaks into it.
- **Fix:** resolve `id` (and `subPath`) through `pending`, support `items` for `@stream`, and hide the protocol fields.

### 7. #194, #170: exporting a pending request fails
- **Seen:** the exported payload has `response: {"body": {}}` with no `headers`, which graphdev.app rejects.
- **Fix:** disable Export until the response arrives, and always send `headers` as an array.

### 8. #169: queries with fragments
- **Seen:** the reported request now works. An unnamed query containing only a fragment spread, `query { ...F }`, is still dropped (unit-level check only).
- **Cause:** `getFirstGraphqlOperation` needs a name or a plain field.
- **Fix:** fall back to the fragment name, then to a generic label. Never drop a valid operation because it has no name.

## Firefox

#167, #157, #160, #124, #140, #173 and #179 are handled in [phase 9](09-firefox.md).

- **#167, #157, #160:** the panel crashes on opening. Confirmed.
- **#124:** Export. Cannot be tested until the panel opens.
- **#140:** large responses show `{}`. Firefox 162 delivered a 5 MB body complete, so retest with the working panel.
- **#173, #179:** searching for `[`. Fixed in the code in February 2024 (976e06b), but never released to Firefox.

## Feature requests, in order

| Issue | Request | Today |
|---|---|---|
| #193 | Copy only a header's value | Clicking copies `"name": "value"` |
| #196 | Live messages for `graphql-sse` | Fetch-based streams stay pending until they end. `EventSource` messages without a `payload` wrapper are ignored |
| #195 | Group events by subscription | Two subscriptions on one socket are mixed in one list. Every row is named "subscription" |
| #127 | Expand batched requests | Shown as `One +1`. An error in the second operation is not flagged |
| #152 | Timeline / waterfall column | Not present |
| #144 | Apollo `ftv1` tracing | No Tracing tab for it. The data is base64 protobuf, so this needs a decoder |

## Close without a code change

Nothing is closed until Warren approves it.

| Issue | Reason |
|---|---|
| #201 | Chrome does not load any extension's DevTools panel on another extension's page |
| #202 | Queries with newlines work. The example given, `query () {`, is not valid GraphQL |
| #117 | Pending requests are shown |
| #182 | WebSocket subscriptions work with `graphql-transport-ws`. The reporters' own sites were not tested |
| #192 | Question about permissions, already answered |

## Extra bugs found

Not reported on GitHub. Ticked ones were fixed by phase 6, apart from the first `getRequestBody` one, fixed in phase 5. C numbers refer to section 2 of [research/code.md](research/code.md). Fix these after the reported bugs.

### Requests
- [x] Failed requests (blocked, offline, connection refused) stay pending forever. Show them as failed
- [x] `getRequestBody` returns a promise without `await`, so its `catch` misses async errors
- [x] Requests already loaded can wipe out ones captured meanwhile (C4)
- [x] A 307 redirect gives two rows with one ID and never shows the final response (C7)
- [x] GET requests with a dot in the path, such as `/v1.0/graphql`, are skipped (C13)
- [x] Errors in batched responses are not flagged (C12)
- [x] With several operations in one document, the wrong type can be shown (C23)
- [x] Characters split across upload chunks are corrupted (C31)
- [x] Non-English text in base64 responses is garbled (C32). Seen in a unit test only; check whether browsers send these

### Copy and Export
- [x] Copied cURL commands break when the query or a header contains `'`, and on binary or multipart bodies (C14)
- [x] Export does nothing for responses that are not JSON (C27)
- [x] The share page script assumes a response exists (C33)

### Subscriptions
- [x] Clear permanently stops messages from an open WebSocket (C8)
- [x] Some valid frames throw an error (C15)
- [x] Page navigation clears subscriptions even with Preserve Log on (C17)
- [x] Changing the URL filter does nothing until the next message (C18)
- [x] Two inspected tabs may mix their messages (C19). From reading only; reproduce first
- [x] Closed connections vanish at an unrelated later moment (C30)
- [x] SSE events are merged into each other, so lists repeat items (C21)

### Fixed in earlier phases
| Bugs | Step |
|---|---|
| C1 memory | 3.9 |
| C3 lost requests on newer React | 1.1 |
| C5, C6 Raw tab crash and blank | 6.5 |
| C9 errors logged for ordinary requests | 6.2 |
| C10 status colours | 7.5 |
| C11 message times | 7.6 |
| C22 only the first streamed part is kept | 6.5 |
| C24 blank panel after Tracing | 7.7 |
| C25, C26 lost settings | 6.6 |
| C28 stolen keys | 7.18 |
| C29 stuck find shortcut | 6.8 |

C2, C16 and C20 are the reported issues #197, #200 and #168.

## Results

Done on 2026-12-31. Every reported bug and feature above is fixed, along with the extra bugs. Nothing has been closed or commented on in GitHub: that waits for the release and for Warren.

| Issue | What changed |
|---|---|
| #205 | The log is cleared only when the page has a new document, told by its time of origin. No `main_frame` listener was needed, so this does not depend on `webRequest` |
| #197, #138, #176 | The end of a request is matched to its start by what was sent, then by the nearest time. Without a start, the end makes a row by itself |
| #132 | Measured again: 600 requests take the panel from 4 MB to 11 MB |
| #184, #180 | `documentId`, and `/graphql/<hash>/<name>` addresses |
| #168 | Parts found by `id`, and `items` of `@stream` |
| #194, #170 | Export is disabled until there is a response, and `headers` is always a list |
| #169 | Fragment name, then "Unnamed query" |
| #196 | Streams answered to `fetch` show each message as it arrives, with the Subscriptions filter on |
| #195 | A row for each subscription, named after its operation. The filter works on them too |
| #127 | A batch opens into a row for each operation, with its own errors and details |
| #152 | A Timeline column, when the table is at least 860px wide |
| #144 | `extensions.ftv1`, checked against a trace made with Apollo's own encoder |

**How it differs from the plan**
- Requests with an unreadable body (`ky`) are not matched by address and time. Their end has everything, so it makes the row. Guessing could pair the wrong two.
- Chrome's start times for the two APIs were at most 3.1 ms apart, over 93 requests: up to 60 at once, twelve throttled, and ten to a cacheable address.
- A request the browser blocks before sending, such as by a content security policy, is reported by neither API and cannot be shown.

**Limits**
- What a service worker answers, and what `ky` sends, appears once finished and not while pending.
- Persisted subscriptions sent with `fetch` are not shown live, as nothing says they are subscriptions.
- There is no combined list of all subscription messages, which #195 also mentioned.

**Checks:** 373 unit tests with no expected failures left, 49 browser tests in Chrome 159, and 150 screenshots reviewed in part, for the screens that changed. A new browser test sends every scenario and compares the panel's rows, live and loaded from history.
