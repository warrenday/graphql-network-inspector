import { createServer, IncomingMessage, ServerResponse } from 'http';
import next from 'next';
import { WebSocketServer } from 'ws';
import { useServer } from 'graphql-ws/use/ws';
import crypto from 'crypto';
import { parseCookies } from './lib/cookies';
import { schema } from './lib/schema';

const dev = process.env.NODE_ENV !== 'production';
const hostname = '0.0.0.0';
const port = parseInt(process.env.PORT || '3000', 10);

const COOKIE_NAME = 'userId';

function generateUserId(): string {
  return crypto.randomUUID();
}

function getUserIdFromRequest(req: IncomingMessage): string | null {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[COOKIE_NAME] || null;
}

function setUserIdCookie(res: ServerResponse, userId: string): void {
  const maxAge = 60 * 60 * 24 * 365; // 1 year
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${userId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`);
}

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer((req, res) => {
    // Ensure user has a userId cookie
    let userId = getUserIdFromRequest(req);
    if (!userId) {
      userId = generateUserId();
      setUserIdCookie(res, userId);
    }

    handle(req, res);
  });

  const wss = new WebSocketServer({ noServer: true });
  const handleNextUpgrade = app.getUpgradeHandler();

  // Everything except our own endpoint belongs to Next, such as hot reload
  server.on('upgrade', (req, socket, head) => {
    if (new URL(req.url!, 'http://localhost').pathname !== '/graphql') {
      handleNextUpgrade(req, socket, head);
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  useServer(
    {
      schema,
      context: (ctx) => {
        const req = ctx.extra.request;
        let userId = getUserIdFromRequest(req);
        // If no cookie, generate a temporary ID for this connection
        if (!userId) {
          userId = generateUserId();
        }
        return { userId };
      },
    },
    wss
  );

  server.listen(port, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
    console.log(`> WebSocket server running at ws://${hostname}:${port}/graphql`);
  });
});
