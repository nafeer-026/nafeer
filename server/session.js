'use strict';
/**
 * Sessions: the Supabase access + refresh tokens live in ONE encrypted, httpOnly, Secure, SameSite=Strict
 * cookie. Every request verifies the access token signature (ES256 via the project's JWKS, falling back to
 * GoTrue /user), refreshes it when close to expiry, and checks the server-side admin_sessions row for
 * revocation, idle timeout and absolute lifetime. CSRF: double-submit token + Origin check.
 */
const crypto = require('crypto');
const config = require('./config');
const { auth } = require('./supabase');
const { parseCookies, cookie, addCookie, fail, HttpError } = require('./http');

const SESSION_COOKIE = 'nd_admin';
const CSRF_COOKIE = 'nd_csrf';

/* ---------- encryption ---------- */
let _key;
function key() {
  if (!_key) {
    if (!config.sessionSecret || config.sessionSecret.length < 32) throw new HttpError(500, 'Server is not configured (SESSION_SECRET).');
    _key = crypto.hkdfSync('sha256', Buffer.from(config.sessionSecret), Buffer.from('nafeer-admin'), Buffer.from('session-cookie-v1'), 32);
    _key = Buffer.from(_key);
  }
  return _key;
}
function seal(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64url');
}
function unseal(str) {
  try {
    const b = Buffer.from(str, 'base64url');
    if (b.length < 29) return null;
    const d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
  } catch (_) { return null; }
}

/* ---------- JWT verification ---------- */
let jwks = { keys: [], at: 0 };
async function loadJwks(force) {
  if (!force && jwks.keys.length && Date.now() - jwks.at < 10 * 60 * 1000) return jwks.keys;
  try {
    const r = await fetch(`${config.supabaseUrl}/auth/v1/.well-known/jwks.json`, { headers: { apikey: config.anonKey || config.serviceKey } });
    if (r.ok) { const j = await r.json(); jwks = { keys: j.keys || [], at: Date.now() }; }
  } catch (_) { /* fall back to /user */ }
  return jwks.keys;
}
function decodeJwt(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  try {
    return { header: JSON.parse(Buffer.from(parts[0], 'base64url')), payload: JSON.parse(Buffer.from(parts[1], 'base64url')), signed: `${parts[0]}.${parts[1]}`, sig: Buffer.from(parts[2], 'base64url') };
  } catch (_) { return null; }
}
/** Returns the verified JWT payload or null. */
async function verifyAccessToken(token) {
  const d = decodeJwt(token);
  if (!d) return null;
  const now = Math.floor(Date.now() / 1000);
  if (!d.payload.exp || d.payload.exp < now) return null;
  if (d.header.alg === 'ES256' || d.header.alg === 'RS256') {
    let keys = await loadJwks(false);
    let jwk = keys.find(k => k.kid === d.header.kid);
    if (!jwk) { keys = await loadJwks(true); jwk = keys.find(k => k.kid === d.header.kid); }
    if (jwk) {
      try {
        const pub = crypto.createPublicKey({ key: jwk, format: 'jwk' });
        const ok = d.header.alg === 'ES256'
          ? crypto.verify('sha256', Buffer.from(d.signed), { key: pub, dsaEncoding: 'ieee-p1363' }, d.sig)
          : crypto.verify('sha256', Buffer.from(d.signed), pub, d.sig);
        if (!ok) return null;
        if (d.payload.role !== 'authenticated') return null;
        return d.payload;
      } catch (_) { return null; }
    }
  }
  // Legacy HS256 projects (or JWKS unavailable): ask GoTrue to validate the token
  try { const u = await auth.getUser(token); return u && u.id === d.payload.sub ? d.payload : null; } catch (_) { return null; }
}

/* ---------- cookies ---------- */
function readSession(req) {
  const c = parseCookies(req)[SESSION_COOKIE];
  return c ? unseal(c) : null;
}
function writeSession(res, data) {
  addCookie(res, cookie(SESSION_COOKIE, seal(data), { maxAge: config.absoluteMinutes * 60 }));
}
function clearSession(res) {
  addCookie(res, cookie(SESSION_COOKIE, '', { maxAge: 0 }));
}
function issueCsrf(req, res) {
  let t = parseCookies(req)[CSRF_COOKIE];
  if (!t || !/^[A-Za-z0-9_-]{32,}$/.test(t)) {
    t = crypto.randomBytes(24).toString('base64url');
    addCookie(res, cookie(CSRF_COOKIE, t, { httpOnly: false, maxAge: config.absoluteMinutes * 60 }));
  }
  return t;
}

/* ---------- CSRF / Origin ---------- */
function allowedHosts(req) {
  const hosts = new Set();
  try { hosts.add(new URL(config.siteUrl).host); } catch (_) { /* ignore */ }
  const h = req.headers['x-forwarded-host'] || req.headers.host;
  if (h) hosts.add(String(h).split(',')[0].trim());
  return hosts;
}
function checkOrigin(req) {
  const origin = req.headers.origin;
  if (origin) {
    let host;
    try { host = new URL(origin).host; } catch (_) { fail(403, 'Cross-site request blocked.'); }
    if (!allowedHosts(req).has(host)) fail(403, 'Cross-site request blocked.');
    return;
  }
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') fail(403, 'Cross-site request blocked.');
}
function checkCsrf(req) {
  checkOrigin(req);
  const c = parseCookies(req)[CSRF_COOKIE];
  const h = req.headers['x-csrf-token'];
  if (!c || !h || c.length !== String(h).length || !crypto.timingSafeEqual(Buffer.from(c), Buffer.from(String(h)))) fail(403, 'Security token missing or invalid. Reload the page and try again.');
}

module.exports = { seal, unseal, verifyAccessToken, decodeJwt, readSession, writeSession, clearSession, issueCsrf, checkCsrf, checkOrigin, SESSION_COOKIE, CSRF_COOKIE };
