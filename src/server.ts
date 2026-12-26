import { createServer, type ServerResponse, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FILES: Record<string, [string, string]> = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] };

/** Local, read-only spectator site. The single write route is the documented emergency stop. */
export function serve(port: number, state: () => string, onStop: ((reason: string) => void) | null): Promise<{ server: Server; push: () => void; close: () => void }> {
  const clients = new Set<ServerResponse>(), web = join(import.meta.dirname, '..', 'web');
  const server = createServer((q, r) => {
    const path = (q.url ?? '/').split('?')[0]!, host = q.headers.host ?? '';
    if (host !== `localhost:${port}` && host !== `127.0.0.1:${port}`) { r.writeHead(403).end(); return; }
    r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('Cache-Control', 'no-store');
    if (q.method === 'GET' && FILES[path]) { const [f, t] = FILES[path]; r.writeHead(200, { 'Content-Type': t + '; charset=utf-8' }).end(readFileSync(join(web, f))); return; }
    if (q.method === 'GET' && path === '/api/state') { r.writeHead(200, { 'Content-Type': 'application/json' }).end(state()); return; }
    if (q.method === 'GET' && path === '/api/stream') {
      r.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive' }); r.write('data: hello\n\n');
      clients.add(r); q.on('close', () => clients.delete(r)); return;
    }
    if (q.method === 'POST' && path === '/api/emergency-stop' && onStop) {
      const origin = q.headers.origin;
      if (q.headers['x-confirm'] !== 'STOP' || (origin && origin !== `http://${host}`)) { r.writeHead(403).end(); return; }
      onStop('emergency stop used by the spectator'); r.writeHead(202).end(); return;
    }
    r.writeHead(q.method === 'GET' ? 404 : 405).end();
  });
  const push = (): void => { for (const c of clients) c.write('data: update\n\n'); };
  return new Promise((ok, no) => {
    server.on('error', no);
    server.listen(port, '127.0.0.1', () => ok({ server, push, close: () => { for (const c of clients) c.end(); server.close(); server.closeAllConnections(); } }));
  });
}
