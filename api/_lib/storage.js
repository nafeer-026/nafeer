/* Storage for careers data.
   - Production: Vercel Blob (needs BLOB_READ_WRITE_TOKEN, set automatically when a Blob store
     is connected to the project). Blobs are written with access 'private' by default, so they
     can only be read with the token, through the authenticated admin API. Set BLOB_ACCESS=public
     only if your store was created as a public store; paths are still unguessable and files are
     still only linked through the admin proxy.
   - Local development / tests: set CAREERS_LOCAL_STORE=/some/dir to use the file system instead. */
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

function localRoot() { return process.env.CAREERS_LOCAL_STORE || ''; }
function access() { return process.env.BLOB_ACCESS === 'public' ? 'public' : 'private'; }
function isConfigured() { return Boolean(localRoot() || process.env.BLOB_READ_WRITE_TOKEN || (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID)); }

const SAFE_PATH = /^careers\/[a-z0-9/_.-]+$/i;
function checkPath(p) {
  if (!SAFE_PATH.test(p) || p.includes('..')) throw new Error('Invalid storage path');
  return p;
}

let blobLib = null;
function blob() {
  if (!blobLib) blobLib = require('@vercel/blob');
  return blobLib;
}

/* ---------- local file system adapter ---------- */
const local = {
  file(p) { return path.join(localRoot(), checkPath(p)); },
  async put(p, buf, contentType, { overwrite = false } = {}) {
    const f = local.file(p);
    if (!overwrite && fs.existsSync(f)) throw new Error('Blob already exists');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, buf);
    fs.writeFileSync(f + '.meta', JSON.stringify({ contentType }));
    return { pathname: p };
  },
  async getBuffer(p) {
    const f = local.file(p);
    if (!fs.existsSync(f)) return null;
    let contentType = 'application/octet-stream';
    try { contentType = JSON.parse(fs.readFileSync(f + '.meta', 'utf8')).contentType || contentType; } catch (e) { /* no meta */ }
    return { buffer: fs.readFileSync(f), contentType };
  },
  async getStream(p) {
    const r = await local.getBuffer(p);
    if (!r) return null;
    return { stream: Readable.from(r.buffer), contentType: r.contentType, size: r.buffer.length };
  },
  async exists(p) { return fs.existsSync(local.file(p)); },
  async list(prefix) {
    const dir = local.file(prefix.replace(/\/$/, ''));
    if (!fs.existsSync(dir)) return [];
    const out = [];
    (function walk(d) {
      for (const name of fs.readdirSync(d)) {
        const full = path.join(d, name);
        if (fs.statSync(full).isDirectory()) walk(full);
        else if (!name.endsWith('.meta')) out.push({ pathname: path.relative(localRoot(), full).split(path.sep).join('/'), uploadedAt: fs.statSync(full).mtime, size: fs.statSync(full).size });
      }
    })(dir);
    return out;
  },
  async del(paths) {
    for (const p of [].concat(paths)) { const f = local.file(p); for (const x of [f, f + '.meta']) if (fs.existsSync(x)) fs.unlinkSync(x); }
  }
};

/* ---------- Vercel Blob adapter ---------- */
async function streamToBuffer(webStream) {
  const chunks = [];
  for await (const c of Readable.fromWeb(webStream)) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks);
}
const remote = {
  async put(p, buf, contentType, { overwrite = false } = {}) {
    const r = await blob().put(checkPath(p), buf, { access: access(), contentType, addRandomSuffix: false, allowOverwrite: overwrite, cacheControlMaxAge: 60 });
    return { pathname: r.pathname };
  },
  async getBuffer(p) {
    const r = await blob().get(checkPath(p), { access: access(), useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return { buffer: await streamToBuffer(r.stream), contentType: r.blob.contentType };
  },
  async getStream(p) {
    const r = await blob().get(checkPath(p), { access: access(), useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return { stream: Readable.fromWeb(r.stream), contentType: r.blob.contentType, size: r.blob.size };
  },
  async exists(p) {
    try { await blob().head(checkPath(p)); return true; } catch (e) { if (e && /not ?found/i.test(e.name + ' ' + e.message)) return false; throw e; }
  },
  async list(prefix) {
    const out = []; let cursor;
    do {
      const r = await blob().list({ prefix: checkPath(prefix), cursor, limit: 1000 });
      out.push(...r.blobs.map(b => ({ pathname: b.pathname, uploadedAt: b.uploadedAt, size: b.size })));
      cursor = r.hasMore ? r.cursor : undefined;
    } while (cursor && out.length < 5000);
    return out;
  },
  async del(paths) { const list = [].concat(paths).map(checkPath); if (list.length) await blob().del(list); }
};

function store() { return localRoot() ? local : remote; }

module.exports = {
  isConfigured,
  put: (...a) => store().put(...a),
  getBuffer: (...a) => store().getBuffer(...a),
  getStream: (...a) => store().getStream(...a),
  exists: (...a) => store().exists(...a),
  list: (...a) => store().list(...a),
  del: (...a) => store().del(...a),
  async getJSON(p) { const r = await store().getBuffer(p); if (!r) return null; return JSON.parse(r.buffer.toString('utf8')); },
  async putJSON(p, obj, opts) { return store().put(p, Buffer.from(JSON.stringify(obj, null, 2)), 'application/json', opts); }
};
