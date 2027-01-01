# 3.0.0

**Firefox is back.** It needs Firefox 153 or later. Pending requests and live subscriptions are only available in Chrome.

**New**

- Each subscription has its own row, named after its operation, and subscriptions sent with `fetch` show messages as they arrive
- Open a batched request to see a row for each operation
- A Timeline column
- Traces from Apollo Server 4 and later
- Persisted operations sent by document ID, or with the hash in the address

**Fixed**

- Requests from `ky`, service workers and mocks such as MSW now appear
- The log is no longer cleared when a page only changes its address
- The first requests of a new page are no longer lost
- The newer `@defer` and `@stream` format is merged correctly
- Copied cURL commands work with quotes, line breaks and brackets
- Export waits for the response, and works in Firefox
- Failed requests no longer stay pending
- Far less memory is used in long sessions

**Changed**

- A cleaner design in light and dark, that follows the theme of your devtools
- The download is 0.3 MB instead of 18 MB
- Needs Chrome 111 or later
