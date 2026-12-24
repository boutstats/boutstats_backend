import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { SYNTHETIC_PAGES } from './synthetic-pages.js';

export interface FixtureServer {
  baseUrl: string;
  close: () => Promise<void>;
}

function send(
  res: ServerResponse,
  status: number,
  body: string,
  contentType = 'text/html; charset=utf-8',
): void {
  res.writeHead(status, { 'content-type': contentType });
  res.end(body);
}

function route(req: IncomingMessage, res: ServerResponse): void {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');

  if (url.pathname === '/results' && url.searchParams.get('page') === '2') {
    send(res, 200, SYNTHETIC_PAGES.page2);
    return;
  }
  if (url.pathname === '/results') {
    send(res, 200, SYNTHETIC_PAGES.page1);
    return;
  }
  if (url.pathname === '/results-corrected') {
    send(res, 200, SYNTHETIC_PAGES.correctedPage1);
    return;
  }
  if (url.pathname === '/ambiguous') {
    send(res, 200, SYNTHETIC_PAGES.ambiguous);
    return;
  }
  if (url.pathname === '/forbidden') {
    send(res, 403, SYNTHETIC_PAGES.forbidden);
    return;
  }
  if (url.pathname === '/rate-limited') {
    send(res, 429, SYNTHETIC_PAGES.rateLimited);
    return;
  }
  if (url.pathname === '/network-drop') {
    req.socket.destroy();
    return;
  }

  send(res, 404, 'Not found', 'text/plain; charset=utf-8');
}

export async function startFixtureServer(): Promise<FixtureServer> {
  const server = createServer(route);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Fixture server failed to bind to a TCP port');
  }

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}
