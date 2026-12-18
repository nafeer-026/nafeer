'use strict';
/** HTTP helpers: errors, JSON responses, body parsing (JSON + multipart), cookies, client identity. */
const crypto = require('crypto');
const config = require('./config');

class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}
const fail = (status, message, extra) => { throw new HttpError(status, message, extra); };

const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'same-origin'
};

function send(res, status, body, headers) {
  if (res.headersSent) return;
  const h = Object.assign({}, SECURITY_HEADERS, headers || {});
  if (res.getHeader('Cache-Control') && !(headers && headers['Cache-Control'])) delete h['Cache-Control']; // a route set its own cache policy
  if (body === undefined || body === null) { res.writeHead(status, h); return res.end(); }
  if (Buffer.isBuffer(body) || typeof body === 'string') {
    if (!h['Content-Type']) h['Content-Type'] = 'text/plain; charset=utf-8';
    res.writeHead(status, h); return res.end(body);
  }
  h['Content-Type'] = 'application/json; charset=utf-8';
  res.writeHead(status, h);
  res.end(JSON.stringify(body));
}

/* ---------- cookies ---------- */
function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  raw.split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) { const k = p.slice(0, i).trim(); const v = p.slice(i + 1).trim(); try { out[k] = decodeURIComponent(v); } catch (_) { out[k] = v; } }
  });
  return out;
}
function cookie(name, value, { maxAge, httpOnly = true, path = '/', sameSite = 'Strict' } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `SameSite=${sameSite}`];
  if (httpOnly) parts.push('HttpOnly');
  if (!config.insecureCookies) parts.push('Secure');
  if (maxAge !== undefined) parts.push(`Max-Age=${Math.floor(maxAge)}`);
  return parts.join('; ');
}
function addCookie(res, c) {
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, c) : [c]);
}

/* ---------- client identity ---------- */
function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  if (xf) return String(xf).split(',')[0].trim();
  return req.headers['x-real-ip'] || (req.socket && req.socket.remoteAddress) || '0.0.0.0';
}
function hashValue(v) {
  return crypto.createHmac('sha256', config.sessionSecret || 'nafeer').update(String(v)).digest('hex').slice(0, 32);
}
const ipHash = req => hashValue('ip:' + clientIp(req));

/* ---------- body ---------- */
async function rawBody(req, limit) {
  if (Buffer.isBuffer(req.rawBodyBuffer)) return req.rawBodyBuffer;
  // On Vercel the runtime may already have buffered the body (req.body is a Buffer/string for non-JSON types)
  let pre;
  try { pre = req.body; } catch (_) { pre = undefined; }
  if (Buffer.isBuffer(pre) || typeof pre === 'string') {
    const b = Buffer.isBuffer(pre) ? pre : Buffer.from(pre);
    if (b.length > limit) throw new HttpError(413, 'Request is too large.');
    req.rawBodyBuffer = b; return b;
  }
  const chunks = []; let size = 0;
  await new Promise((resolve, reject) => {
    req.on('data', c => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Request is too large.')); req.destroy(); } else chunks.push(c); });
    req.on('end', resolve); req.on('error', reject);
  });
  req.rawBodyBuffer = Buffer.concat(chunks);
  return req.rawBodyBuffer;
}

async function jsonBody(req, limit = 512 * 1024) {
  const ct = String(req.headers['content-type'] || '');
  if (!ct.startsWith('application/json')) fail(415, 'Expected application/json.');
  // Vercel may have parsed it already
  let pre; try { pre = req.body; } catch (_) { fail(400, 'Malformed JSON.'); }
  if (pre && typeof pre === 'object' && !Buffer.isBuffer(pre)) { if (Array.isArray(pre)) fail(400, 'Expected a JSON object.'); return pre; }
  const buf = await rawBody(req, limit);
  if (!buf.length) return {};
  try { const v = JSON.parse(buf.toString('utf8')); if (!v || typeof v !== 'object' || Array.isArray(v)) fail(400, 'Expected a JSON object.'); return v; }
  catch (e) { if (e instanceof HttpError) throw e; fail(400, 'Malformed JSON.'); }
}

/** Minimal RFC 7578 multipart/form-data parser. Returns { fields: {name: [values]}, files: {name: {filename, contentType, data}} } */
async function multipartBody(req, limit) {
  const ct = String(req.headers['content-type'] || '');
  const m = ct.match(/^multipart\/form-data;\s*boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!m) fail(415, 'Expected multipart/form-data.');
  const boundary = Buffer.from('--' + (m[1] || m[2]).trim());
  const buf = await rawBody(req, limit);
  const fields = {}; const files = {};
  let pos = buf.indexOf(boundary);
  if (pos < 0) fail(400, 'Malformed form data.');
  let parts = 0;
  while (true) {
    pos += boundary.length;
    if (buf[pos] === 45 && buf[pos + 1] === 45) break; // closing --
    if (buf[pos] === 13 && buf[pos + 1] === 10) pos += 2;
    const headEnd = buf.indexOf('\r\n\r\n', pos);
    if (headEnd < 0) fail(400, 'Malformed form data.');
    const head = buf.slice(pos, headEnd).toString('utf8');
    const next = buf.indexOf(boundary, headEnd + 4);
    if (next < 0) fail(400, 'Malformed form data.');
    const data = buf.slice(headEnd + 4, next - 2); // strip CRLF before boundary
    if (++parts > 60) fail(400, 'Too many form fields.');
    const disp = (head.match(/content-disposition:([^\r\n]+)/i) || [])[1] || '';
    const name = (disp.match(/\bname="([^"]*)"/i) || [])[1];
    const filename = (disp.match(/\bfilename="([^"]*)"/i) || [])[1];
    const type = ((head.match(/content-type:\s*([^\r\n;]+)/i) || [])[1] || '').trim().toLowerCase();
    if (name) {
      if (filename !== undefined) { if (data.length) files[name] = { filename: filename.slice(0, 200), contentType: type, data }; }
      else (fields[name] = fields[name] || []).push(data.toString('utf8'));
    }
    pos = next;
  }
  return { fields, files };
}

function query(req) {
  const u = new URL(req.url, 'http://local');
  const out = {};
  for (const [k, v] of u.searchParams) out[k] = v;
  return out;
}

module.exports = { HttpError, fail, send, parseCookies, cookie, addCookie, clientIp, ipHash, hashValue, jsonBody, multipartBody, rawBody, query, SECURITY_HEADERS };
