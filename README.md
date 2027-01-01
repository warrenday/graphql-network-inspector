<div align="center">
  <h1>GraphQL Network Inspector</h1>
  <h3>A better network inspector for viewing and debugging GraphQL requests.</h3>
  <img alt="MIT License" src="https://img.shields.io/github/license/warrenday/graphql-network-inspector" />
  <a href="https://github.com/sponsors/warrenday">
    <img alt="GitHub Sponsors" src="https://img.shields.io/github/sponsors/warrenday">
  </a>
  <br />
  <br />
</div>

![Application Preview](docs/main.jpg)

A platform agnostic network inspector specifically built for GraphQL. Clearly see individual GraphQL requests including support for query batching. [View the full docs](https://www.overstacked.io/docs/graphql-network-inspector)

The plugin is available for both Chrome and Firefox:

1. [Chrome Webstore](https://chrome.google.com/webstore/detail/graphql-network-inspector/ndlbedplllcgconngcnfmkadhokfaaln)

2. [Firefox Addons](https://addons.mozilla.org/en-US/firefox/addon/graphql-network-inspector)

## Test Server

You can test the functionality at our mock server https://graphql-mock-service-de771830b5b1.herokuapp.com

## Features

We provide a number of productivity features to help you debug and understand your GraphQL requests:

- Automatically parse and display requests as GraphQL queries
- Support for query batching, displaying each query individually
- Support for persisted queries (Automatic Persisted Queries)
- Support for incremental delivery (@defer/@stream directives)
- Export requests to re-run and share with https://www.graphdev.app

### Subscription Support

GraphQL Network Inspector supports monitoring GraphQL subscriptions over:

- **WebSocket** - Full support for GraphQL over WebSocket protocol (graphql-ws)
- **Server-Sent Events (SSE)** - Support for GraphQL subscriptions over SSE transport

Enable subscription monitoring from the operation type filters in the toolbar.

### Keyboard Shortcuts

- `Up`, `Down`, `Home` and `End` move through the requests, and `Esc` closes the details
- `Cmd/Ctrl + F` searches every request, or only the response when the raw response is open
- `Enter` and `Shift + Enter` go to the next and previous match in the raw response
- `Cmd/Ctrl + click` in the response tree opens or closes every level

In the Headers tab, hover a header to copy its value. JWT tokens have a button to decode them.

## Issue with extension not loading

Some users have raised issues with the extension not loading. This may be due to custom settings in your devtools or conflicts with other extensions. If you are experiencing this issue please try the following:

1. Open the devtools and navigate to the settings (cog icon in the top right).
2. Scroll down to the bottom of the "Preferences" tab and click "Restore defaults and reload".

If the issue persists please raise an issue with the details of your browser and we'll try to help.

## Local Development

You need Node 24 and pnpm. `corepack enable` gives you the right pnpm version.

```bash
pnpm install
pnpm dev
```

Then load the extension once:

1. Open `chrome://extensions` and turn on Developer mode.
2. Click "Load unpacked" and pick `.output/chrome-mv3-dev`.
3. Open devtools on any page and choose the "GraphQL Network" tab.

Changes to the panel appear straight away and keep the captured requests. Changing `src/entrypoints/background.ts` reloads the whole extension, so reopen devtools after that.

For Firefox, run `pnpm dev:firefox`, open `about:debugging#/runtime/this-firefox`, click "Load Temporary Add-on" and pick `.output/firefox-mv3-dev/manifest.json`.

You can also work on the panel in a normal tab with mock requests. Run `pnpm dev` and open http://localhost:3100/src/entrypoints/panel/index.html. Press `1` to send the requests again, or `2` for a subscription. Add `?theme=light` for light mode.

### Checks

```bash
pnpm check-types
pnpm lint
pnpm format
pnpm test
pnpm test:coverage # fails when too little of the code is tested

pnpm build
pnpm test:e2e      # drives the built extension in a real Chrome
pnpm test:visual   # compares screenshots, after saving a baseline with --save
```

### Release

Update `version` in `package.json`, then run `pnpm zip`. It creates these files in `.output/`:

- `*-chrome.zip` for the Chrome Web Store
- `*-firefox.zip` for Firefox Add-ons
- `*-sources.zip`, which Mozilla asks for along with the Firefox zip. To rebuild from it, run `pnpm install && pnpm build:firefox`

### Testing Locally

`pnpm test:server` opens a page at http://localhost:3200 with a button for each kind of request the tests cover, such as batches, uploads, `@defer`, redirects and service workers.

There is also a small example app in the `mock-server` directory, with a real GraphQL server:

```bash
cd mock-server
npm install
npm run dev
```

The mock server includes a transport toggle button allowing you to test both WebSocket and SSE subscriptions.

## Architecture Overview

Everything is in `src/`:

- **`entrypoints/`** - What the browser loads: the panel, devtools page, background script and share page script
- **`app/`** - Puts the panel together
- **`capture/`** - Collects requests and subscriptions from the browser. Only `capture/platform/` knows about browser APIs
- **`graphql/`** - Parses requests, responses, streams and errors
- **`features/`** - The screens: network, search, toolbar, sharing and settings
- **`browser/`** - Storage, messages and theme
- **`components/`**, **`hooks/`**, **`lib/`** - Reusable pieces

## Contribute

PRs are welcome! The best way to do this is to first fork the repository, create a branch and open a pull request back to this repository.

If you want to add a large feature please first raise an issue to discuss. This avoids wasted effort.

## Sponsors

GraphQL Network Inspector is proudly sponsored by:

- The Guild https://the-guild.dev

## License

The MIT License (MIT)

Copyright (c) 2026 GraphQL Network Inspector authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
