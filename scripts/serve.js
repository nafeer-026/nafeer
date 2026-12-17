#!/usr/bin/env node
/** Local preview server that mimics the Vercel config (cleanUrls, trailingSlash, redirects, 404). Usage: node scripts/serve.js [port] */
const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.argv[2] || 4173);
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
function matchRedirect(p) {
  for (const r of cfg.redirects || []) {
    const re = new RegExp('^' + r.source.replace(/:path\*/, '(.*)') + '$');
    const m = p.match(re);
    if (m) return r.destination.replace(':path*', m[1] || '');
  }
  return null;
}
function resolveFile(p) {
  const clean = decodeURIComponent(p).replace(/\/+$/, '');
  const cands = [path.join(ROOT, clean), path.join(ROOT, clean, 'index.html'), path.join(ROOT, clean + '.html')];
  return cands.find(f => f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isFile());
}
/* /api/<name> runs api/<name>.js like a Vercel Function. For local testing without a Blob store,
   start with CAREERS_LOCAL_STORE=/tmp/careers ADMIN_SECRET=... ADMIN_PASSWORD=... */
function apiHandler(p) {
  const m = p.match(/^\/api\/([a-z0-9-]+)\/?$/);
  if (!m) return null;
  const file = path.join(ROOT, 'api', m[1] + '.js');
  return fs.existsSync(file) ? require(file) : null;
}
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let p = u.pathname;
  if (p.startsWith('/api/')) {
    const h = apiHandler(p);
    if (h) return h(req, res);
    res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{"ok":false,"error":"not_found"}');
  }
  const red = matchRedirect(p);
  if (red) { res.writeHead(308, { Location: red + u.search }); return res.end(); }
  if (p.endsWith('.html')) { const to = p.replace(/(index)?\.html$/, '').replace(/\/?$/, '/'); res.writeHead(308, { Location: to + u.search }); return res.end(); }
  const ext = path.extname(p);
  if (!ext && !p.endsWith('/')) { res.writeHead(308, { Location: p + '/' + u.search }); return res.end(); }
  const file = resolveFile(p);
  if (!file) { res.writeHead(404, { 'Content-Type': TYPES['.html'] }); return fs.createReadStream(path.join(ROOT, '404.html')).pipe(res); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`Preview on http://localhost:${PORT}`));
