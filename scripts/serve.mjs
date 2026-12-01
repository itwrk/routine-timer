import { createServer } from 'node:http';
import { open, realpath } from 'node:fs/promises';
import { constants } from 'node:fs';
import { extname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const port = Number(process.env.PORT || process.argv[2] || 8000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535');
const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};
const server = createServer(async (request, response) => {
  let handle;
  try {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end(); return;
    }
    let pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    // Match the GitHub Pages project URL as well as localhost root.
    if (pathname.startsWith('/routine-timer/')) pathname = pathname.slice('/routine-timer'.length);
    if (pathname === '/') pathname = '/index.html';
    if (pathname !== '/index.html' && !pathname.startsWith('/assets/') && !pathname.startsWith('/src/styles/')) {
      response.writeHead(404).end(); return;
    }
    const file = await realpath(resolve(root, '.' + pathname));
    if (!file.startsWith(root + sep)) {
      response.writeHead(404).end(); return;
    }
    const local = relative(root, file).split(sep).join('/');
    if ((local !== 'index.html' && !local.startsWith('assets/') && !local.startsWith('src/styles/')) || local.split('/').some(part => part.startsWith('.'))) {
      response.writeHead(404).end(); return;
    }
    // Validate and read the same open descriptor. Do not stat a path and then
    // reopen it; another process could replace it between those operations.
    handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
    if (!(await handle.stat()).isFile()) {
      response.writeHead(404).end(); return;
    }
    const content = await handle.readFile();
    response.writeHead(200, {
      'Content-Type': mimeTypes[extname(file)] || 'application/octet-stream',
      'Content-Length': content.byteLength,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(404).end();
  } finally {
    await handle?.close();
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Routine timer: http://127.0.0.1:${port}/routine-timer/ (Ctrl+C to stop)`));
server.on('error', error => { console.error(error.message); process.exitCode = 1; });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close());
