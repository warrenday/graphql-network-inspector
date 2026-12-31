chrome.devtools.panels.create('GraphQL Network', '/icon.png', '/panel.html')

// Firefox only keeps requests for getHAR once something listens for them. This
// page is open from the start, and the panel only once its tab is clicked.
if (import.meta.env.FIREFOX) {
  chrome.devtools.network.onRequestFinished.addListener(() => {})
}
