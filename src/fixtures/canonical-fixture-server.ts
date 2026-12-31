import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { CANONICAL_HTML_PAGES } from './canonical-pages.js';

export interface CanonicalFixtureServer {
  baseUrl: string;
  close: () => Promise<void>;
}

function send(res: ServerResponse, status: number, body: string): void {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8' });
  res.end(body);
}

function route(req: IncomingMessage, res: ServerResponse): void {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');

  if (url.pathname === '/canonical/results') {
    send(res, 200, CANONICAL_HTML_PAGES.complete);
    return;
  }
  if (url.pathname === '/canonical/results-reimport') {
    send(res, 200, CANONICAL_HTML_PAGES.reimport);
    return;
  }
  if (url.pathname === '/canonical/results-corrected') {
    send(res, 200, CANONICAL_HTML_PAGES.corrected);
    return;
  }
  if (url.pathname === '/canonical/ambiguous') {
    send(res, 200, CANONICAL_HTML_PAGES.ambiguousWinner);
    return;
  }

  send(res, 404, 'Not found');
}

export async function startCanonicalFixtureServer(): Promise<CanonicalFixtureServer> {
  const server = createServer(route);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Canonical fixture server failed to bind to a TCP port');
  }

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}
