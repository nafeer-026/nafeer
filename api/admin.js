/* /api/admin?action=… — the careers admin API used by /admin/careers/.
   Auth: POST action=login with { password } (env ADMIN_PASSWORD) sets a signed, httpOnly
   session cookie (signed with env ADMIN_SECRET). Every other action requires that cookie.

   GET  me                                  -> { authenticated }
   POST login   { password }                -> sets cookie
   POST logout                              -> clears cookie
   GET  config                              -> seats / open per position
   POST config  { positions: { slug: { seats, open } } }
   GET  list    &position=slug              -> application summaries, newest first
   GET  app     &position=slug&id=…         -> one application
   GET  file    &position=slug&id=…&kind=cv|photo[&inline=1] -> streams the file
   GET  dl      &t=<signed token>         -> streams a file from an emailed link (no login)
   POST delete  { position, id }            -> deletes an application and its files */
const crypto = require('crypto');
const { send, handler, HttpError, readJSON, query, clientIp, rateLimit, sameOrigin, sign, verify } = require('./_lib/http');
const storage = require('./_lib/storage');
const { POSITIONS, bySlug } = require('./_lib/positions');
const { readConfig, writeConfig, publicPositions, APP_ID_RE, appPath } = require('./_lib/careers');

const COOKIE = 'nd_careers_admin';
const SESSION_MS = 8 * 60 * 60 * 1000;

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function isSecure(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  return !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}
function setSession(req, res, value, maxAge) {
  res.setHeader('Set-Cookie', `${COOKIE}=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${isSecure(req) ? '; Secure' : ''}`);
}
function authed(req) {
  const s = verify('session', cookies(req)[COOKIE]);
  return Boolean(s && s.role === 'admin');
}
function passwordMatches(given) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real || real.length < 8) throw new HttpError(503, 'not_configured');
  const a = crypto.createHash('sha256').update(String(given || '')).digest();
  const b = crypto.createHash('sha256').update(real).digest();
  return crypto.timingSafeEqual(a, b);
}
function requireAuth(req) { if (!authed(req)) throw new HttpError(401, 'unauthorized'); }
function requirePost(req) {
  if (req.method !== 'POST') throw new HttpError(405, 'method_not_allowed');
  if (!sameOrigin(req)) throw new HttpError(403, 'forbidden');
  if (req.headers['x-requested-with'] !== 'fetch') throw new HttpError(403, 'forbidden');
}
function positionAndId(slug, id) {
  if (!bySlug(slug)) throw new HttpError(400, 'invalid_position');
  if (!APP_ID_RE.test(String(id || ''))) throw new HttpError(400, 'invalid_id');
  return appPath(slug, id);
}
async function loadApp(slug, id) {
  const app = await storage.getJSON(positionAndId(slug, id));
  if (!app) throw new HttpError(404, 'not_found');
  return app;
}
function publicApp(app) {
  const { files, ...rest } = app;
  return { ...rest, files: { cv: files && files.cv ? { name: files.cv.name, size: files.cv.size, type: files.cv.type } : null, photo: files && files.photo ? { name: files.photo.name, size: files.photo.size, type: files.photo.type } : null } };
}
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

async function streamFile(res, slug, id, kind, inline) {
    if (kind !== 'cv' && kind !== 'photo') throw new HttpError(400, 'invalid_kind');
    const app = await loadApp(slug, id);
    const f = app.files && app.files[kind];
    if (!f || !/^careers\/uploads\//.test(f.path)) throw new HttpError(404, 'not_found');
    const r = await storage.getStream(f.path);
    if (!r) throw new HttpError(404, 'not_found');
    const ext = f.path.split('.').pop();
    const safeName = `${app.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-') || 'applicant'}-${kind}.${ext}`;
    inline = inline && kind === 'photo';
    res.statusCode = 200;
    res.setHeader('Content-Type', f.type || r.contentType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${kind}.${ext}"; filename*=UTF-8''${encodeURIComponent(safeName)}`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
    if (r.size) res.setHeader('Content-Length', String(r.size));
    r.stream.on('error', () => res.destroy());
    r.stream.pipe(res);
  }

const actions = {
  async me(req, res) { send(res, 200, { ok: true, authenticated: authed(req), storage: storage.isConfigured(), email: Boolean(process.env.RESEND_API_KEY && process.env.RECRUITMENT_EMAIL) }); },

  async login(req, res) {
    requirePost(req);
    if (!rateLimit('login:' + clientIp(req), 8, 15 * 60 * 1000)) throw new HttpError(429, 'rate_limited');
    const body = await readJSON(req, 4096);
    if (!passwordMatches(body.password)) throw new HttpError(401, 'wrong_password');
    const token = sign('session', { role: 'admin', exp: Date.now() + SESSION_MS });
    setSession(req, res, token, Math.floor(SESSION_MS / 1000));
    send(res, 200, { ok: true });
  },

  async logout(req, res) { requirePost(req); setSession(req, res, '', 0); send(res, 200, { ok: true }); },

  async config(req, res) {
    requireAuth(req);
    if (req.method === 'POST') {
      requirePost(req);
      if (!storage.isConfigured()) throw new HttpError(503, 'not_configured');
      const r = await writeConfig(await readJSON(req, 8192));
      if (!r.ok) return send(res, 422, { ok: false, error: 'validation', fields: r.errors });
    }
    const cfg = await readConfig({ fresh: true });
    send(res, 200, { ok: true, positions: POSITIONS.map(p => ({ slug: p.slug, title: p.en, seats: cfg.positions[p.slug].seats, open: cfg.positions[p.slug].open })), accepting: publicPositions(cfg), updatedAt: cfg.updatedAt });
  },

  async list(req, res) {
    requireAuth(req);
    const slug = query(req).get('position');
    if (!bySlug(slug)) throw new HttpError(400, 'invalid_position');
    if (!storage.isConfigured()) return send(res, 200, { ok: true, applications: [] });
    const blobs = (await storage.list(`careers/applications/${slug}/`)).filter(b => b.pathname.endsWith('.json'));
    blobs.sort((a, b) => (a.pathname < b.pathname ? 1 : -1));
    const page = blobs.slice(0, 300);
    const apps = await mapLimit(page, 8, async b => {
      try {
        const a = await storage.getJSON(b.pathname);
        return a && { id: a.id, name: a.name, email: a.email, phone: a.phone, country: a.country, submittedAt: a.submittedAt, lang: a.lang };
      } catch (e) { return null; }
    });
    send(res, 200, { ok: true, total: blobs.length, applications: apps.filter(Boolean) });
  },

  async app(req, res) {
    requireAuth(req);
    const q = query(req);
    send(res, 200, { ok: true, application: publicApp(await loadApp(q.get('position'), q.get('id'))) });
  },

  async file(req, res) {
    requireAuth(req);
    const q = query(req);
    await streamFile(res, q.get('position'), q.get('id'), q.get('kind'), q.get('inline') === '1');
  },

  /* Signed download link sent in the notification email, so the team can open the CV or
     photo straight from the email without signing in. Valid for 90 days. */
  async dl(req, res) {
    const t = verify('dl', query(req).get('t'));
    if (!t) throw new HttpError(403, 'link_expired');
    await streamFile(res, t.p, t.i, t.k, t.k === 'photo');
  },
  async delete(req, res) {
    requireAuth(req); requirePost(req);
    const body = await readJSON(req, 4096);
    const app = await loadApp(body.position, body.id);
    const paths = [appPath(body.position, body.id)];
    for (const k of ['cv', 'photo']) if (app.files && app.files[k] && /^careers\/uploads\//.test(app.files[k].path)) paths.push(app.files[k].path);
    await storage.del(paths);
    send(res, 200, { ok: true });
  }
};

module.exports = handler(async (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const action = query(req).get('action') || 'me';
  if (!Object.prototype.hasOwnProperty.call(actions, action)) throw new HttpError(404, 'unknown_action');
  await actions[action](req, res);
});
