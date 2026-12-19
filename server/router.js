'use strict';
/**
 * Single entry router for every /api/* request (one Vercel function keeps us well inside plan limits).
 * Route options:
 *   auth: true            -> authenticate (401 otherwise); mutating methods also require CSRF
 *   perm: ['a','b']       -> any-of permission check after auth (deny by default)
 *   mfaOk: true           -> allowed while the 2FA step is still pending
 *   origin: true          -> public mutating route: Origin check only (no session)
 *   oauthCallback: true   -> public GET that Google redirects the browser to (signed state + nonce cookie, see routes/google.js)
 */
const config = require('./config');
const { send, HttpError, query } = require('./http');
const rbac = require('./rbac');
const S = require('./session');
const { audit } = require('./audit');

const routes = [];
function add(method, pattern, opts, handler) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/\/:([a-zA-Z_]+)/g, (_, k) => { keys.push(k); return '/([^/]+)'; }) + '/?$');
  routes.push({ method, re, keys, opts, handler });
}
const api = {
  get: (p, o, h) => add('GET', p, o, h),
  post: (p, o, h) => add('POST', p, o, h),
  patch: (p, o, h) => add('PATCH', p, o, h),
  put: (p, o, h) => add('PUT', p, o, h),
  del: (p, o, h) => add('DELETE', p, o, h)
};

['auth', 'public', 'team', 'applications', 'vacancies', 'content', 'media', 'settings', 'insights', 'integrations', 'achievements', 'publish', 'google', 'recruit', 'leads'].forEach(m => require('./routes/' + m)(api));

function routePath(req) {
  const u = new URL(req.url, 'http://local');
  // Vercel rewrite passes the original path in ?__p= ; local servers pass the real path
  let p = u.searchParams.get('__p');
  p = p ? '/api/' + p.replace(/^\/+/, '') : u.pathname;
  return p.replace(/\/+$/, '') || '/';
}

async function handle(req, res) {
  const method = req.method === 'HEAD' ? 'GET' : req.method;
  const path = routePath(req);
  try {
    if (!config.supabaseUrl || !config.serviceKey) throw new HttpError(503, 'Admin backend is not configured.');
    let matched = null; let allowed = false;
    for (const r of routes) {
      const m = path.match(r.re);
      if (!m) continue;
      allowed = true;
      if (r.method !== method) continue;
      matched = { r, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
      break;
    }
    if (!matched) throw new HttpError(allowed ? 405 : 404, allowed ? 'Method not allowed.' : 'Not found.');
    const { r, params } = matched;
    const mutating = method !== 'GET';
    const ctx = { req, res, params, query: query(req), method };
    if (r.opts.auth) {
      Object.assign(ctx, await rbac.authenticate(req, res, { allowMfaPending: !!r.opts.mfaOk }));
      if (mutating) S.checkCsrf(req);
      if (r.opts.perm) rbac.requirePermission(ctx, ...r.opts.perm);
      ctx.can = k => rbac.can(ctx, k);
      ctx.audit = (action, target, context) => audit(req, ctx.user, action, target, context);
    } else {
      if (mutating && r.opts.csrf) S.checkCsrf(req);
      else if (mutating) S.checkOrigin(req);
      ctx.audit = (action, target, context) => audit(req, null, action, target, context);
    }
    const out = await r.handler(ctx);
    if (out && out.__raw) return send(res, out.status || 200, out.body, out.headers);
    return send(res, (out && out.__status) || 200, out && out.__status ? out.body : (out === undefined ? { ok: true } : out));
  } catch (e) {
    if (e instanceof HttpError) {
      const body = Object.assign({ error: e.message }, e.extra || {});
      const headers = e.status === 429 && e.extra && e.extra.retryAfter ? { 'Retry-After': String(e.extra.retryAfter) } : undefined;
      return send(res, e.status, body, headers);
    }
    // Supabase errors and anything unexpected: log details server-side, return a safe message
    console.error('[api]', method, path, e && e.status, e && e.message, e && e.body ? JSON.stringify(e.body).slice(0, 500) : '');
    if (e && e.status === 409) return send(res, 409, { error: 'This conflicts with an existing record (for example a duplicate slug or email).' });
    if (e && e.code === '23505') return send(res, 409, { error: 'This conflicts with an existing record (duplicate).' });
    return send(res, 500, { error: 'Something went wrong. Please try again.' });
  }
}

module.exports = { handle, routes };
