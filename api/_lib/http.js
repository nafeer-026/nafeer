/* Small helpers shared by the careers API functions (plain Node http req/res, no framework). */
const crypto = require('crypto');

class HttpError extends Error {
  constructor(status, code, message) { super(message || code); this.status = status; this.code = code; }
}

function send(res, status, body, headers = {}) {
  const json = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!headers['Cache-Control']) res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(json);
}

/* Read the raw request body with a hard size cap. Never touches req.body, so Vercel's lazy
   body parser does not consume the stream first. */
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    if (Buffer.isBuffer(req.rawBody)) return resolve(req.rawBody);
    // Safety net: if a platform helper already consumed the stream, fall back to its parsed body.
    if (req.readableEnded) {
      const b = req.body;
      if (Buffer.isBuffer(b)) return b.length > limit ? reject(new HttpError(413, 'too_large')) : resolve(b);
      if (typeof b === 'string') return resolve(Buffer.from(b));
      if (b && typeof b === 'object') return resolve(Buffer.from(JSON.stringify(b)));
      return resolve(Buffer.alloc(0));
    }
    const declared = Number(req.headers['content-length'] || 0);
    if (declared && declared > limit) return reject(new HttpError(413, 'too_large'));
    const chunks = []; let size = 0; let done = false;
    req.on('data', c => {
      if (done) return;
      size += c.length;
      if (size > limit) { done = true; reject(new HttpError(413, 'too_large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => { if (!done) { done = true; resolve(Buffer.concat(chunks)); } });
    req.on('error', e => { if (!done) { done = true; reject(e); } });
  });
}

async function readJSON(req, limit = 32 * 1024) {
  const ct = String(req.headers['content-type'] || '');
  if (!/^application\/json\b/i.test(ct)) throw new HttpError(415, 'json_required');
  const buf = await readBody(req, limit);
  try { const v = JSON.parse(buf.toString('utf8') || '{}'); if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(); return v; }
  catch (e) { throw new HttpError(400, 'bad_json'); }
}

function clientIp(req) {
  const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xf || String(req.headers['x-real-ip'] || '') || (req.socket && req.socket.remoteAddress) || 'unknown';
}

function query(req) { return new URL(req.url, 'http://localhost').searchParams; }

/* Requests that change state must come from our own pages. Browsers send Origin on POST. */
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // non-browser clients; other checks still apply
  try { return new URL(origin).host === (req.headers['x-forwarded-host'] || req.headers.host); } catch (e) { return false; }
}

function siteOrigin(req) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, '');
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'nafeerdigital.com';
  const proto = req.headers['x-forwarded-proto'] || (/^localhost|^127\./.test(host) ? 'http' : 'https');
  return `${proto}://${host}`;
}

/* ---------- signing (HMAC-SHA256, base64url) ---------- */
function secret(purpose) {
  const s = process.env.ADMIN_SECRET;
  if (!s || s.length < 16) throw new HttpError(503, 'not_configured', 'ADMIN_SECRET is missing or shorter than 16 characters');
  return crypto.createHmac('sha256', s).update('nafeer-careers:' + purpose).digest();
}
const b64u = buf => Buffer.from(buf).toString('base64url');
function sign(purpose, payload) {
  const body = b64u(JSON.stringify(payload));
  const mac = b64u(crypto.createHmac('sha256', secret(purpose)).update(body).digest());
  return `${body}.${mac}`;
}
function verify(purpose, token) {
  if (typeof token !== 'string' || token.length > 4096) return null;
  const [body, mac] = token.split('.');
  if (!body || !mac) return null;
  const expected = crypto.createHmac('sha256', secret(purpose)).update(body).digest();
  let given;
  try { given = Buffer.from(mac, 'base64url'); } catch (e) { return null; }
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload || (payload.exp && Date.now() > payload.exp)) return null;
    return payload;
  } catch (e) { return null; }
}

/* ---------- best-effort in-memory rate limiting (per function instance) ---------- */
const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now > b.reset) { buckets.set(key, { count: 1, reset: now + windowMs }); return true; }
  b.count += 1;
  if (buckets.size > 5000) for (const [k, v] of buckets) if (now > v.reset) buckets.delete(k);
  return b.count <= max;
}

function randomId(bytes = 16) { return crypto.randomBytes(bytes).toString('hex'); }

/* Wrap a handler: consistent JSON errors, never leaks internals. */
function handler(fn) {
  return async (req, res) => {
    try { await fn(req, res); }
    catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { ok: false, error: e.code });
      console.error('[careers api]', e && e.stack || e);
      return send(res, 500, { ok: false, error: 'server_error' });
    }
  };
}

module.exports = { HttpError, send, readBody, readJSON, clientIp, query, sameOrigin, siteOrigin, sign, verify, rateLimit, randomId, handler };
