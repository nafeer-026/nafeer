'use strict';
/**
 * Minimal Supabase client (PostgREST, GoTrue, Storage) built on fetch.
 * The service/secret key (sb_secret_...) is sent ONLY in the `apikey` header, never as a Bearer token.
 * User-scoped GoTrue calls send the user's own access token as the Bearer.
 */
const config = require('./config');

class SupabaseError extends Error {
  constructor(status, body, where) {
    const msg = (body && (body.msg || body.message || body.error_description || body.error)) || `Supabase ${where} failed (${status})`;
    super(msg);
    this.status = status; this.body = body; this.where = where;
    this.code = body && (body.code || body.error_code || body.error);
  }
}

function baseHeaders(extra) {
  return Object.assign({ apikey: config.serviceKey }, extra || {});
}
function userKey() { return config.anonKey || config.serviceKey; }

async function call(url, opts, where) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeout || 15000);
  let res;
  try { res = await fetch(url, Object.assign({}, opts, { signal: ctrl.signal })); }
  catch (e) { throw new SupabaseError(503, { message: 'Upstream unavailable: ' + (e.name === 'AbortError' ? 'timeout' : e.message) }, where); }
  finally { clearTimeout(timer); }
  if (opts.rawResponse) return res;
  const text = await res.text();
  let body = null;
  if (text) { try { body = JSON.parse(text); } catch (_) { body = { message: text.slice(0, 300) }; } }
  if (!res.ok) throw new SupabaseError(res.status, body, where);
  return { body, res };
}

function qs(params) {
  if (!params) return '';
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) v.forEach(x => u.append(k, x)); else u.append(k, String(v));
  }
  const s = u.toString();
  return s ? '?' + s : '';
}

/* ---------------- PostgREST ---------------- */
const db = {
  async select(table, params, { count = false, single = false } = {}) {
    const headers = baseHeaders({ Accept: 'application/json' });
    if (count) headers.Prefer = 'count=exact';
    const { body, res } = await call(`${config.supabaseUrl}/rest/v1/${table}${qs(params)}`, { method: 'GET', headers }, `select ${table}`);
    if (count) {
      const range = res.headers.get('content-range') || '';
      const total = Number(range.split('/')[1]);
      return { rows: body || [], count: Number.isFinite(total) ? total : (body || []).length };
    }
    return single ? (body && body[0]) || null : body || [];
  },
  async count(table, params) {
    const headers = baseHeaders({ Prefer: 'count=exact', Range: '0-0', 'Range-Unit': 'items' });
    const { res } = await call(`${config.supabaseUrl}/rest/v1/${table}${qs(Object.assign({ select: 'id' }, params))}`, { method: 'HEAD', headers }, `count ${table}`);
    const total = Number((res.headers.get('content-range') || '').split('/')[1]);
    return Number.isFinite(total) ? total : 0;
  },
  async insert(table, rows, { upsert = false, onConflict, ignoreDuplicates = false, returning = true } = {}) {
    const prefer = [returning ? 'return=representation' : 'return=minimal'];
    if (upsert) prefer.push(ignoreDuplicates ? 'resolution=ignore-duplicates' : 'resolution=merge-duplicates');
    const params = onConflict ? { on_conflict: onConflict } : null;
    const { body } = await call(`${config.supabaseUrl}/rest/v1/${table}${qs(params)}`, {
      method: 'POST', headers: baseHeaders({ 'Content-Type': 'application/json', Prefer: prefer.join(',') }), body: JSON.stringify(rows)
    }, `insert ${table}`);
    return body;
  },
  async update(table, filters, patch) {
    if (!filters || !Object.keys(filters).length) throw new Error('update without filter refused');
    const { body } = await call(`${config.supabaseUrl}/rest/v1/${table}${qs(filters)}`, {
      method: 'PATCH', headers: baseHeaders({ 'Content-Type': 'application/json', Prefer: 'return=representation' }), body: JSON.stringify(patch)
    }, `update ${table}`);
    return body || [];
  },
  async remove(table, filters) {
    if (!filters || !Object.keys(filters).length) throw new Error('delete without filter refused');
    const { body } = await call(`${config.supabaseUrl}/rest/v1/${table}${qs(filters)}`, {
      method: 'DELETE', headers: baseHeaders({ Prefer: 'return=representation' })
    }, `delete ${table}`);
    return body || [];
  },
  async rpc(fn, args) {
    const { body } = await call(`${config.supabaseUrl}/rest/v1/rpc/${fn}`, {
      method: 'POST', headers: baseHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(args || {})
    }, `rpc ${fn}`);
    return body;
  }
};

/* ---------------- GoTrue ---------------- */
const authUrl = p => `${config.supabaseUrl}/auth/v1${p}`;
function userHeaders(token, extra) {
  return Object.assign({ apikey: userKey(), 'Content-Type': 'application/json' }, token ? { Authorization: `Bearer ${token}` } : {}, extra || {});
}
const auth = {
  async passwordGrant(email, password) {
    const { body } = await call(authUrl('/token?grant_type=password'), { method: 'POST', headers: userHeaders(null), body: JSON.stringify({ email, password }) }, 'auth.token');
    return body;
  },
  async refresh(refreshToken) {
    const { body } = await call(authUrl('/token?grant_type=refresh_token'), { method: 'POST', headers: userHeaders(null), body: JSON.stringify({ refresh_token: refreshToken }) }, 'auth.refresh');
    return body;
  },
  async getUser(accessToken) {
    const { body } = await call(authUrl('/user'), { method: 'GET', headers: userHeaders(accessToken) }, 'auth.user');
    return body;
  },
  async logout(accessToken, scope = 'local') {
    try { await call(authUrl(`/logout?scope=${scope}`), { method: 'POST', headers: userHeaders(accessToken) }, 'auth.logout'); } catch (_) { /* already gone */ }
  },
  async recover(email, redirectTo) {
    await call(authUrl(`/recover${qs({ redirect_to: redirectTo })}`), { method: 'POST', headers: userHeaders(null), body: JSON.stringify({ email }) }, 'auth.recover');
  },
  async verifyTokenHash(type, tokenHash) {
    const { body } = await call(authUrl('/verify'), { method: 'POST', headers: userHeaders(null), body: JSON.stringify({ type, token_hash: tokenHash }) }, 'auth.verify');
    return body;
  },
  mfa: {
    async enroll(token, friendlyName) {
      const { body } = await call(authUrl('/factors'), { method: 'POST', headers: userHeaders(token), body: JSON.stringify({ factor_type: 'totp', friendly_name: friendlyName, issuer: 'NAFEER DIGITAL Admin' }) }, 'mfa.enroll');
      return body;
    },
    async challenge(token, factorId) {
      const { body } = await call(authUrl(`/factors/${encodeURIComponent(factorId)}/challenge`), { method: 'POST', headers: userHeaders(token), body: '{}' }, 'mfa.challenge');
      return body;
    },
    async verify(token, factorId, challengeId, code) {
      const { body } = await call(authUrl(`/factors/${encodeURIComponent(factorId)}/verify`), { method: 'POST', headers: userHeaders(token), body: JSON.stringify({ challenge_id: challengeId, code }) }, 'mfa.verify');
      return body;
    },
    async unenroll(token, factorId) {
      const { body } = await call(authUrl(`/factors/${encodeURIComponent(factorId)}`), { method: 'DELETE', headers: userHeaders(token) }, 'mfa.unenroll');
      return body;
    }
  },
  admin: {
    async createUser(attrs) {
      const { body } = await call(authUrl('/admin/users'), { method: 'POST', headers: baseHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(attrs) }, 'auth.admin.create');
      return body;
    },
    async getUser(id) {
      const { body } = await call(authUrl(`/admin/users/${encodeURIComponent(id)}`), { method: 'GET', headers: baseHeaders() }, 'auth.admin.get');
      return body;
    },
    async updateUser(id, attrs) {
      const { body } = await call(authUrl(`/admin/users/${encodeURIComponent(id)}`), { method: 'PUT', headers: baseHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(attrs) }, 'auth.admin.update');
      return body;
    },
    async deleteUser(id) {
      await call(authUrl(`/admin/users/${encodeURIComponent(id)}`), { method: 'DELETE', headers: baseHeaders() }, 'auth.admin.delete');
    },
    async listUsers(page = 1, perPage = 200) {
      const { body } = await call(authUrl(`/admin/users${qs({ page, per_page: perPage })}`), { method: 'GET', headers: baseHeaders() }, 'auth.admin.list');
      return body.users || [];
    },
    async invite(email, data, redirectTo) {
      const { body } = await call(authUrl(`/invite${qs({ redirect_to: redirectTo })}`), { method: 'POST', headers: baseHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ email, data }) }, 'auth.invite');
      return body;
    },
    async generateLink(type, email, redirectTo, data) {
      const { body } = await call(authUrl('/admin/generate_link'), { method: 'POST', headers: baseHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ type, email, redirect_to: redirectTo, data }) }, 'auth.generate_link');
      return body;
    }
  }
};

/* ---------------- Storage ---------------- */
const storageUrl = p => `${config.supabaseUrl}/storage/v1${p}`;
const encPath = p => p.split('/').map(encodeURIComponent).join('/');
const storage = {
  async upload(bucket, path, buffer, contentType, { upsert = false, cacheControl = '3600' } = {}) {
    const { body } = await call(storageUrl(`/object/${bucket}/${encPath(path)}`), {
      method: 'POST', headers: baseHeaders({ 'Content-Type': contentType, 'x-upsert': upsert ? 'true' : 'false', 'cache-control': `max-age=${cacheControl}` }), body: buffer, timeout: 30000
    }, 'storage.upload');
    return body;
  },
  async remove(bucket, paths) {
    if (!paths.length) return [];
    const { body } = await call(storageUrl(`/object/${bucket}`), { method: 'DELETE', headers: baseHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ prefixes: paths }) }, 'storage.remove');
    return body;
  },
  async signedUrl(bucket, path, expiresIn = 60, download) {
    const { body } = await call(storageUrl(`/object/sign/${bucket}/${encPath(path)}`), { method: 'POST', headers: baseHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ expiresIn }) }, 'storage.sign');
    let url = `${config.supabaseUrl}/storage/v1${body.signedURL || body.signedUrl}`;
    if (download) url += `&download=${encodeURIComponent(download)}`;
    return url;
  },
  /** Many signed URLs in one call. Returns { path: url } (paths that could not be signed are left out). */
  async signedUrls(bucket, paths, expiresIn = 600) {
    if (!paths.length) return {};
    const { body } = await call(storageUrl(`/object/sign/${bucket}`), { method: 'POST', headers: baseHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ expiresIn, paths }) }, 'storage.sign_many');
    const out = {};
    for (const x of Array.isArray(body) ? body : []) { const u = x && (x.signedURL || x.signedUrl); if (u && !x.error) out[x.path] = `${config.supabaseUrl}/storage/v1${u}`; }
    return out;
  },
  async download(bucket, path) {
    const res = await call(storageUrl(`/object/${bucket}/${encPath(path)}`), { method: 'GET', headers: baseHeaders(), rawResponse: true }, 'storage.download');
    if (!res.ok) throw new SupabaseError(res.status, { message: 'download failed' }, 'storage.download');
    return Buffer.from(await res.arrayBuffer());
  },
  async exists(bucket, path) {
    const res = await call(storageUrl(`/object/${bucket}/${encPath(path)}`), { method: 'HEAD', headers: baseHeaders(), rawResponse: true }, 'storage.head');
    return res.ok;
  },
  publicUrl(bucket, path) { return `${config.supabaseUrl}/storage/v1/object/public/${bucket}/${encPath(path)}`; }
};

module.exports = { db, auth, storage, SupabaseError, qs };
