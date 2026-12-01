const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');

function localFile(url) {
  const pathname = decodeURIComponent(new URL(url, 'http://localhost/').pathname);
  const file = path.resolve(root, '.' + pathname);
  if (file !== root && !file.startsWith(root + path.sep)) throw new Error('Path outside application');
  return file === root ? path.join(root, 'index.html') : file;
}

// The old VM suites select function blocks by source markers. Reconstruct one
// source document for those tests only; browser tests always load real assets.
function readAppSource() {
  const scripts = [];
  let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (tag, attrs, inline) => {
    const src = attrs.match(/\bsrc=["']([^"']+)["']/i);
    scripts.push(src ? fs.readFileSync(localFile(src[1]), 'utf8') : inline);
    return '';
  });
  html = html.replace(/<link\b[^>]*\brel=["']stylesheet["'][^>]*>/gi, tag => {
    const href = tag.match(/\bhref=["']([^"']+)["']/i);
    return href ? '<style>\n' + fs.readFileSync(localFile(href[1]), 'utf8') + '\n</style>' : tag;
  });
  return html + '\n<script>\n' + scripts.join('\n') + '\n</script>\n';
}

const mimeTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

function serveApp(req, res) {
  try {
    const file = localFile(req.url);
    const relative = path.relative(root, file).split(path.sep).join('/');
    if (relative !== 'index.html' && !relative.startsWith('src/') && !relative.startsWith('assets/')) {
      res.writeHead(404).end(); return;
    }
    const content = fs.readFileSync(file);
    res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
    res.end(content);
  } catch {
    res.writeHead(404).end();
  }
}

module.exports = { readAppSource, serveApp };
