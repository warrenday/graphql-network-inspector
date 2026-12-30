/**
 * Plays the scenarios over a real network, for end-to-end tests and for trying
 * the extension by hand: run `pnpm test:server`, then open the address it
 * prints with the extension installed.
 */
import http from 'node:http'
import path from 'node:path'
import { WebSocketServer } from 'ws'
import { eventSources, scenarios, sockets } from '../test/scenarios.ts'

const DEFAULT_HEADERS = {
  'content-type': 'application/json',
  'cache-control': 'no-store',
}

/** Runs in the page. Sends a scenario by name */
const client = async () => {
  const load = async () => (await fetch('/scenarios.json')).json()
  const { requests, conversations, streams } = await load()

  const useServiceWorker = async () => {
    await navigator.serviceWorker.register('/service-worker.js')
    await navigator.serviceWorker.ready
    if (navigator.serviceWorker.controller) return
    await new Promise((resolve) =>
      navigator.serviceWorker.addEventListener('controllerchange', resolve, {
        once: true,
      })
    )
  }

  const send = async (name) => {
    const { method, path, headers, text, bytes, form, via } = requests[name]
    if (via?.startsWith('service-worker')) await useServiceWorker()
    const options = { method, headers, body: text }
    if (bytes) options.body = new Uint8Array(bytes)
    if (form) {
      options.body = new FormData()
      for (const [field, value] of form) {
        options.body.append(
          field,
          value.filename ? new File([value.content], value.filename) : value
        )
      }
    }
    const response = await (via === 'request-object'
      ? fetch(new Request(path, options).clone())
      : fetch(path, options))
    await response.arrayBuffer()
  }

  const openSocket = (name) =>
    new Promise((resolve) => {
      const { protocol, frames } = conversations[name]
      const socket = new WebSocket(`/graphql?socket=${name}`, protocol)
      let position = 0
      const advance = () => {
        while (frames[position]?.type === 'send') {
          socket.send(JSON.stringify(frames[position++].data))
        }
        if (position === frames.length) resolve()
      }
      socket.onopen = advance
      socket.onmessage = () => {
        position++
        advance()
      }
    })

  const openEventSource = (name) =>
    new Promise((resolve) => {
      const source = new EventSource(`/events/${name}`)
      source.addEventListener('complete', () => {
        source.close()
        resolve()
      })
    })

  const actions = {
    ...Object.fromEntries(
      Object.keys(requests).map((name) => [name, () => send(name)])
    ),
    ...Object.fromEntries(
      Object.keys(conversations).map((name) => [name, () => openSocket(name)])
    ),
    ...Object.fromEntries(
      streams.map((name) => [`EventSource${name}`, () => openEventSource(name)])
    ),
  }
  Object.assign(window, { actions })

  for (const [name, action] of Object.entries(actions)) {
    const button = document.createElement('button')
    button.textContent = name
    button.onclick = () => action().catch(console.log)
    document.body.append(button, ' ')
  }
}

/** Runs in the service worker */
const serviceWorker = () => {
  self.addEventListener('install', () => self.skipWaiting())
  self.addEventListener('activate', (event) =>
    event.waitUntil(self.clients.claim())
  )
  self.addEventListener('fetch', (event) => {
    const name = event.request.headers.get('x-scenario')
    if (name === 'ServiceWorker') event.respondWith(fetch(event.request))
    if (name === 'ServiceWorkerMock') {
      event.respondWith(Response.json({ data: { ok: true } }))
    }
  })
}

const describeScenarios = () => ({
  requests: Object.fromEntries(
    Object.entries(scenarios).map(([name, scenario]) => [
      name,
      {
        method: scenario.method ?? 'POST',
        path: scenario.path ?? '/graphql',
        via: scenario.via,
        text: typeof scenario.body === 'string' ? scenario.body : undefined,
        bytes:
          scenario.body instanceof Uint8Array ? [...scenario.body] : undefined,
        form: scenario.form,
        headers: {
          ...(scenario.body && { 'content-type': 'application/json' }),
          'x-scenario': name,
          ...scenario.headers,
        },
      },
    ])
  ),
  conversations: sockets,
  streams: Object.keys(eventSources),
})

const handleScenario = ({ response, redirectTo }, request, reply) => {
  if (redirectTo && request.url !== redirectTo) {
    reply.writeHead(307, { location: redirectTo }).end()
    return
  }
  if (response === 'fails') {
    request.socket.destroy()
    return
  }
  if (response === 'hangs') return

  reply.writeHead(response.status ?? 200, {
    ...DEFAULT_HEADERS,
    ...response.headers,
  })
  reply.end(response.body)
}

const createMessage = (event, data) => `event: ${event}\ndata: ${data}\n\n`

export const startTestServer = async (port = 0) => {
  const server = http.createServer(async (request, reply) => {
    // Read the whole body first, or Chrome can see the connection reset
    await request.resume().toArray()

    const name = request.headers['x-scenario']
    if (name) {
      handleScenario(scenarios[name], request, reply)
      return
    }

    const send = (type, body) =>
      reply
        .writeHead(200, { ...DEFAULT_HEADERS, 'content-type': type })
        .end(body)
    switch (request.url) {
      case '/scenarios.json':
        return send('application/json', JSON.stringify(describeScenarios()))
      case '/service-worker.js':
        return send('text/javascript', `(${serviceWorker})()`)
      case '/events/Distinct':
      case '/events/Single':
        return send(
          'text/event-stream',
          [
            ...eventSources[path.basename(request.url)].map((message) =>
              createMessage('next', JSON.stringify(message))
            ),
            createMessage('complete', ''),
          ].join('')
        )
      default:
        return send(
          'text/html',
          `<!doctype html><title>Test server</title><body><script>window.ready = (${client})()</script>`
        )
    }
  })

  const socketServer = new WebSocketServer({ server, path: '/graphql' })
  socketServer.on('connection', (socket, request) => {
    const name = new URL(request.url, 'http://localhost').searchParams.get(
      'socket'
    )
    const { frames } = sockets[name]
    let position = 0
    socket.on('message', () => {
      position++
      while (frames[position]?.type === 'receive') {
        socket.send(JSON.stringify(frames[position++].data))
      }
    })
  })

  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
  const { port: usedPort } = server.address()
  return {
    url: `http://127.0.0.1:${usedPort}`,
    close: () => {
      server.closeAllConnections()
      socketServer.close()
      server.close()
    },
  }
}

if (import.meta.main) {
  const { url } = await startTestServer(3200)
  console.log(`Test server ready at ${url}`)
}
