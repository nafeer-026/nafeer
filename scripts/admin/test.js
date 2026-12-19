#!/usr/bin/env node
/**
 * Admin system tests. No dependencies (Node 18+).
 *
 *   node scripts/admin/test.js            offline tests: route protection, validation, sessions/CSRF,
 *                                         multipart parsing, settings schema, admin pages and headers.
 *   ADMIN_TEST_LIVE=1 node scripts/admin/test.js
 *                                         also runs end-to-end tests against the Supabase project in
 *                                         SUPABASE_URL / SUPABASE_SERVICE_KEY through a local server:
 *                                         sign-in, lockout, CSRF/Origin, RBAC denials, privilege guards,
 *                                         suspension and logout revocation, public vacancy API.
 *
 * Live tests create temporary accounts named hark-test+<random>@nafeerdigital.com and a temporary role,
 * and delete them (and their sign-in attempts/rate-limit rows) at the end. The live run then continues with
 * scripts/admin/test-live.js (Super Admin, Co-Founder, Content Editor, Recruitment Assistant, /api/apply,
 * audit log), whose cleanup also removes every hark-test+ activity-log row through the Management API
 * (SUPABASE_ACCESS_TOKEN), re-enabling the append-only trigger in the same statement batch.
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '../..');
process.env.SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
process.env.ADMIN_INSECURE_COOKIES = process.env.ADMIN_INSECURE_COOKIES || '1';
const LIVE = process.env.ADMIN_TEST_LIVE === '1';
if (!LIVE) { process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://example.invalid'; process.env.SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || 'offline-test'; }

const results = [];
async function test(name, fn) {
  try { await fn(); results.push({ name, ok: true }); console.log('  ✓ ' + name); }
  catch (e) { results.push({ name, ok: false, e }); console.log('  ✗ ' + name + '\n      ' + (e && e.message)); }
}
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

/* ------------------------------------------------------------------ offline ------------------------------------------------------------------ */
async function offline() {
  console.log('\nOffline');
  const { routes } = require(path.join(ROOT, 'server/router'));
  const v = require(path.join(ROOT, 'server/validate'));
  const S = require(path.join(ROOT, 'server/session'));
  const H = require(path.join(ROOT, 'server/http'));
  const rbac = require(path.join(ROOT, 'server/rbac'));

  await test('every /api/admin route requires sign-in and a permission', () => {
    const admin = routes.filter(r => /\\\/api\\\/admin/.test(r.re.source));
    assert.ok(admin.length > 40, 'expected the admin routes to be registered, got ' + admin.length);
    // The one exception: Google's OAuth redirect (signed state + browser nonce, permissions re-checked from the DB).
    const callbacks = admin.filter(r => !r.opts.auth);
    assert.deepStrictEqual(callbacks.map(r => r.method + ' ' + r.re.source.replace(/\\/g, '')), ['GET ^/api/admin/google/callback/?$'], 'only the Google OAuth callback may be public');
    assert.ok(callbacks[0].opts.oauthCallback);
    for (const r of admin.filter(x => x.opts.auth)) {
      assert.ok(r.opts.auth, 'no auth on ' + r.method + ' ' + r.re.source);
      assert.ok(Array.isArray(r.opts.perm) && r.opts.perm.length, 'no permission on ' + r.method + ' ' + r.re.source);
    }
  });
  await test('public mutating routes are limited to sign-in, recovery, job applications and website enquiries', () => {
    const open = routes.filter(r => !r.opts.auth && r.method !== 'GET').map(r => r.method + ' ' + r.re.source.replace(/\\/g, ''));
    const allowed = ['/api/auth/login', '/api/auth/logout', '/api/auth/recover', '/api/auth/reset', '/api/auth/accept-invite', '/api/apply', '/api/lead'];
    for (const o of open) assert.ok(allowed.some(a => o.includes(a)), 'unexpected public route ' + o);
  });
  await test('auth routes other than login/recovery need a CSRF token', () => {
    for (const r of routes.filter(x => /api\\\/auth/.test(x.re.source) && x.method === 'POST' && !x.opts.auth)) assert.ok(r.opts.csrf, 'csrf missing on ' + r.re.source);
  });
  await test('SESSION_SECRET / CRON_SECRET: derived from the service key when unset, env overrides', () => {
    const { execFileSync } = require('child_process');
    const probe = env => JSON.parse(execFileSync(process.execPath, ['-e', `
      const c = require('./server/config'); const { cronAuth } = require('./server/routes/publish');
      const r = h => cronAuth({ headers: h });
      console.log(JSON.stringify({ s: c.sessionSecret, src: c.sessionSecretSource, c: c.cronSecret, fromEnv: c.cronSecretFromEnv,
        bearer: r({ authorization: 'Bearer ' + c.cronSecret }), wrong: r({ authorization: 'Bearer nope' }),
        header: r({ 'x-vercel-cron': '1' }), ua: r({ 'user-agent': 'vercel-cron/1.0' }), none: r({}) }));`], { cwd: ROOT, env: Object.assign({ PATH: process.env.PATH }, env) }).toString());
    const key = 'sb_secret_test_' + crypto.randomBytes(8).toString('hex');
    const hk = info => Buffer.from(crypto.hkdfSync('sha256', Buffer.from(key), Buffer.alloc(0), Buffer.from(info), 32)).toString('hex');
    const d = probe({ SUPABASE_SERVICE_KEY: key });
    assert.strictEqual(d.s, hk('nafeer-session-v1')); assert.strictEqual(d.src, 'derived'); assert.ok(d.s.length >= 32);
    assert.strictEqual(d.c, hk('nafeer-cron-v1')); assert.notStrictEqual(d.s, d.c); assert.strictEqual(d.fromEnv, false);
    assert.strictEqual(d.bearer, 'secret'); assert.strictEqual(d.wrong, null); assert.strictEqual(d.none, null);
    assert.strictEqual(d.header, 'vercel-cron', 'Vercel cron marker accepted while CRON_SECRET is unset');
    assert.strictEqual(d.ua, 'vercel-cron');
    assert.strictEqual(probe({ SUPABASE_SERVICE_KEY: 'other-key' }).s !== d.s, true, 'depends on the key');
    const e = probe({ SUPABASE_SERVICE_KEY: key, SESSION_SECRET: 'x'.repeat(40), CRON_SECRET: 'explicit-cron-secret-123' });
    assert.strictEqual(e.s, 'x'.repeat(40)); assert.strictEqual(e.src, 'env');
    assert.strictEqual(e.c, 'explicit-cron-secret-123'); assert.strictEqual(e.bearer, 'secret');
    assert.strictEqual(e.header, null, 'markers refused once CRON_SECRET is set'); assert.strictEqual(e.ua, null);
    const n = probe({});
    assert.strictEqual(n.s, ''); assert.strictEqual(n.src, 'missing'); assert.strictEqual(n.bearer, null); assert.strictEqual(n.wrong, null);
  });
  await test('validation rejects bad input', () => {
    assert.throws(() => v.email('not-an-email'), /valid email/);
    assert.strictEqual(v.email(' Owner@NafeerDigital.com '), 'owner@nafeerdigital.com');
    assert.throws(() => v.uuid('1; drop table'), /not valid/);
    assert.throws(() => v.slug('Bad Slug'), /lowercase/);
    assert.throws(() => v.password('short1'), /12 characters/);
    assert.throws(() => v.password('onlyletterslong'), /letters and numbers/);
    assert.throws(() => v.url('javascript:alert(1)', 'Link'), /https|full URL/);
    assert.strictEqual(v.url('/en/blog/', 'Link'), '/en/blog/');
    assert.throws(() => v.url('//evil.example', 'Link'));
    assert.strictEqual(v.str('a\u0000b', 'x'), 'ab');
  });
  await test('session cookies are encrypted and tamper-proof', () => {
    const t = S.seal({ sid: 'abc', uid: 'u' });
    assert.deepStrictEqual(S.unseal(t), { sid: 'abc', uid: 'u' });
    const b = Buffer.from(t, 'base64url'); b[b.length - 1] ^= 1;
    assert.strictEqual(S.unseal(b.toString('base64url')), null);
    assert.ok(!t.includes('abc'));
  });
  await test('CSRF: missing, wrong or cross-site tokens are rejected', () => {
    const req = (headers) => ({ headers: Object.assign({ host: 'nafeerdigital.com' }, headers) });
    assert.throws(() => S.checkCsrf(req({ cookie: 'nd_csrf=' + 'a'.repeat(32) })), /Security token/);
    assert.throws(() => S.checkCsrf(req({ cookie: 'nd_csrf=' + 'a'.repeat(32), 'x-csrf-token': 'b'.repeat(32) })), /Security token/);
    assert.throws(() => S.checkCsrf(req({ cookie: 'nd_csrf=' + 'a'.repeat(32), 'x-csrf-token': 'a'.repeat(32), origin: 'https://evil.example' })), /Cross-site/);
    assert.throws(() => S.checkOrigin(req({ 'sec-fetch-site': 'cross-site' })), /Cross-site/);
    S.checkCsrf(req({ cookie: 'nd_csrf=' + 'a'.repeat(32), 'x-csrf-token': 'a'.repeat(32), origin: 'https://nafeerdigital.com' }));
  });
  await test('cookies are HttpOnly, SameSite=Strict (and Secure in production)', () => {
    const c = H.cookie('nd_admin', 'x', { maxAge: 10 });
    assert.ok(/HttpOnly/.test(c) && /SameSite=Strict/.test(c));
    const src = read('server/http.js'); assert.ok(/if \(!config\.insecureCookies\) parts\.push\('Secure'\)/.test(src));
  });
  await test('forged JWTs are rejected', async () => {
    const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
    const forged = enc({ alg: 'none' }) + '.' + enc({ sub: 'x', exp: 9999999999, role: 'authenticated' }) + '.';
    assert.strictEqual(await S.verifyAccessToken(forged), null);
    assert.strictEqual(await S.verifyAccessToken('garbage'), null);
  });
  await test('multipart parser reads fields and files and enforces limits', async () => {
    const boundary = 'XyZ';
    const body = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="name"\r\n\r\nAisha\r\n--${boundary}\r\nContent-Disposition: form-data; name="cv"; filename="cv.pdf"\r\nContent-Type: application/pdf\r\n\r\n%PDF-1.4 test\r\n--${boundary}--\r\n`);
    const mk = () => Object.assign(require('stream').Readable.from([body]), { headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } });
    const r = await H.multipartBody(mk(), 1e6);
    assert.strictEqual(r.fields.name[0], 'Aisha');
    assert.strictEqual(r.files.cv.contentType, 'application/pdf');
    assert.strictEqual(r.files.cv.data.toString(), '%PDF-1.4 test');
    await assert.rejects(H.multipartBody(mk(), 10), /too large/);
  });
  await test('RBAC is deny-by-default; Super Admin bypasses', () => {
    const ctx = { user: { is_super_admin: false }, perms: new Set(['articles.view']) };
    assert.ok(rbac.can(ctx, 'articles.view'));
    assert.ok(!rbac.can(ctx, 'users.manage'));
    assert.throws(() => rbac.requirePermission(ctx, 'users.manage', 'roles.manage'), /permission/);
    assert.ok(rbac.can({ user: { is_super_admin: true }, perms: new Set() }, 'anything'));
    assert.throws(() => rbac.requireSuper(ctx), /Super Admin/);
  });
  await test('settings: languages cannot be switched off and social links must be https', async () => {
    const { routes: rs } = require(path.join(ROOT, 'server/router'));
    assert.ok(rs.some(r => r.method === 'PUT' && /settings/.test(r.re.source)));
    const src = read('server/routes/settings.js');
    assert.ok(/both languages must stay enabled/.test(src) && /must start with https/.test(src));
  });
  await test('every admin menu page has an HTML shell loading all admin scripts', () => {
    const core = read('admin/assets/core.js');
    const keys = [...core.matchAll(/\{ key: '([a-z-]+)'/g)].map(m => m[1]);
    assert.ok(keys.length >= 15);
    for (const k of keys.concat(['accept-invite', 'reset-password'])) {
      const f = `admin/${k}/index.html`; assert.ok(fs.existsSync(path.join(ROOT, f)), 'missing ' + f);
      const html = read(f);
      assert.ok(html.includes(`data-page="${k}"`), 'wrong page id in ' + f);
      for (const s of ['core.js', 'auth.js', 'recruit.js', 'cms.js', 'system.js']) assert.ok(html.includes('/admin/assets/' + s), s + ' not loaded in ' + f);
      assert.ok(/noindex, nofollow/.test(html));
    }
    assert.ok(read('admin/index.html').includes('data-page="login"'));
  });
  await test('every page the UI links to is implemented', () => {
    const js = ['core.js', 'auth.js', 'recruit.js', 'leads.js', 'cms.js', 'system.js'].map(f => read('admin/assets/' + f)).join('\n');
    const keys = [...read('admin/assets/core.js').matchAll(/\{ key: '([a-z-]+)'/g)].map(m => m[1]);
    for (const k of keys) {
      const direct = new RegExp(`A\\.pages(\\.${k}\\b|\\['${k}'\\])`).test(js);
      const viaKind = /A\.pages\[KIND\[kind\]\.page\]/.test(js) && ['services', 'projects', 'articles'].includes(k);
      assert.ok(direct || viaKind, 'no page handler for ' + k);
    }
  });
  await test('admin UI never injects raw HTML', () => {
    for (const f of fs.readdirSync(path.join(ROOT, 'admin/assets')).filter(f => f.endsWith('.js'))) {
      const s = read('admin/assets/' + f);
      assert.ok(!/\.innerHTML\s*=|insertAdjacentHTML|document\.write\(|\beval\(|new Function\(/.test(s), 'unsafe DOM API in ' + f);
    }
  });
  await test('every endpoint the UI calls exists in the API', () => {
    const js = ['core.js', 'auth.js', 'recruit.js', 'leads.js', 'cms.js', 'system.js'].map(f => read('admin/assets/' + f)).join('\n');
    const U = '00000000-0000-0000-0000-000000000000';
    const calls = [...js.matchAll(/A\.api\('(GET|POST|PATCH|PUT|DELETE)', ([^,)]+)/g)].map(m => [m[1], m[2].trim()]);
    assert.ok(calls.length > 30);
    const missing = [];
    for (const [method, expr] of calls) {
      const parts = expr.split(/\s*\+\s*/);
      if (!/^'/.test(parts[0])) continue; // path built elsewhere (e.g. o.endpoint)
      const lit = x => /^'.*'$/.test(x);
      const build = ps => ps.map(x => lit(x) ? x.slice(1, -1) : U).join('').replace(/\?.*$/, '').replace(/\/$/, '');
      const variants = [build(parts)];
      if (!lit(parts[parts.length - 1])) variants.push(build(parts.slice(0, -1)));
      if (!variants.some(sample => routes.some(r => r.method === method && r.re.test(sample)))) missing.push(method + ' ' + expr);
    }
    assert.deepStrictEqual(missing, [], 'no API route for: ' + missing.join('; '));
  });
  await test('vercel.json: admin and API are noindex/no-store, internals redirected, strict CSP', () => {
    const cfg = JSON.parse(read('vercel.json'));
    const hdr = src => (cfg.headers.find(x => x.source === src) || { headers: [] }).headers.reduce((o, x) => (o[x.key] = x.value, o), {});
    assert.strictEqual(hdr('/admin/(.*)')['X-Robots-Tag'], 'noindex, nofollow');
    assert.strictEqual(hdr('/admin/(.*)')['Cache-Control'], 'no-store');
    assert.strictEqual(hdr('/api/(.*)')['Cache-Control'], 'no-store');
    const csp = hdr('/((?!admin/).*)')['Content-Security-Policy'];
    assert.ok(/frame-ancestors 'none'/.test(csp) && !/script-src[^;]*unsafe-inline/.test(csp));
    assert.strictEqual(hdr('/((?!admin/).*)')['X-Frame-Options'], 'DENY');
    assert.ok(!hdr('/(.*)')['Content-Security-Policy'] && !hdr('/(.*)')['X-Frame-Options'], 'CSP / framing are set per area, never twice');
    // The admin shows CVs inline (PDF in a blob: iframe) and may frame itself, nothing else.
    const acsp = hdr('/admin/(.*)')['Content-Security-Policy'];
    assert.strictEqual(hdr('/admin/(.*)')['X-Frame-Options'], 'SAMEORIGIN');
    assert.ok(/frame-src 'self' blob:/.test(acsp) && /object-src blob:/.test(acsp) && /frame-ancestors 'self'/.test(acsp), acsp);
    assert.ok(!/script-src[^;]*(unsafe-inline|unsafe-eval|https:)/.test(acsp) && /connect-src 'self';/.test(acsp));
    for (const p of ['/server/:path*', '/scripts/:path*', '/supabase/:path*', '/docs/:path*', '/package.json']) assert.ok(cfg.redirects.some(r => r.source === p), p + ' is not hidden');
    assert.ok(/Disallow: \/admin\//.test(read('scripts/build_site.js')));
  });
  await test('Clarity: tag on public pages only, CSP allows it, project ID validated', () => {
    const site = read('assets/js/site.js'); const build = read('scripts/build_site.js');
    assert.ok(/data-clarity/.test(site) && /https:\/\/www\.clarity\.ms\/tag\//.test(site), 'site.js loads the Clarity tag');
    assert.ok(/clarity_project_id \|\| process\.env\.CLARITY_PROJECT_ID/.test(build), 'build reads settings then env');
    for (const f of fs.readdirSync(path.join(ROOT, 'admin/assets'))) assert.ok(!/clarity\.ms\/tag/.test(read('admin/assets/' + f)), 'Clarity tag must not load in the admin (' + f + ')');
    assert.ok(!/site\.js/.test(read('admin/dashboard/index.html')), 'admin shells never load the public site.js');
    const cfg = JSON.parse(read('vercel.json')); const csp = cfg.headers.find(x => x.source === '/((?!admin/).*)').headers.find(x => x.key === 'Content-Security-Policy').value;
    assert.ok(/script-src[^;]*https:\/\/\*\.clarity\.ms/.test(csp) && /connect-src[^;]*https:\/\/\*\.clarity\.ms/.test(csp));
    const src = read('server/routes/settings.js'); assert.ok(/clarity_project_id/.test(src) && /\[a-z0-9\]\{6,20\}/.test(src));
  });
  await test('Clarity: build adds data-clarity from env and leaves it out when empty', () => {
    const { execFileSync } = require('child_process');
    const run = env => execFileSync(process.execPath, ['-e', `const s=require('./scripts/site/source');const b=require('./scripts/build_site');const r=b.buildSite(s.loadLocal(),{collect:true});const f=r.files;const k=Object.keys(f);const html=k.filter(x=>x.endsWith('.html'));console.log(JSON.stringify({n:html.length,with:html.filter(x=>/data-clarity="zv9qxe5dwp"/.test(f[x])).length,careers:/data-clarity/.test(f['en/careers/index.html'])}))`], { cwd: ROOT, env: Object.assign({ PATH: process.env.PATH }, env) }).toString();
    const on = JSON.parse(run({ CLARITY_PROJECT_ID: 'zv9qxe5dwp' }));
    assert.ok(on.n > 20 && on.with === on.n && on.careers, 'every public page carries the Clarity ID: ' + JSON.stringify(on));
    const off = JSON.parse(run({}));
    assert.strictEqual(off.with, 0);
  });
  await test('Clarity export parsing: real figures only, unknown shapes stay empty', () => {
    const I = require(path.join(ROOT, 'server/routes/integrations'));
    const d = I.parseClarity([
      { metricName: 'Traffic', information: [{ totalSessionCount: '100', totalBotSessionCount: '5', distantUserCount: '80', PagesPerSessionPercentage: 2 }, { totalSessionCount: '50', totalBotSessionCount: '0', distantUserCount: '40', PagesPerSessionPercentage: 1 }] },
      { metricName: 'ScrollDepth', information: [{ averageScrollDepth: 55.55 }] },
      { metricName: 'DeadClickCount', information: [{ sessionsCount: '12', sessionsWithMetricPercentage: 8, subTotal: '30' }] },
      { metricName: 'RageClickCount', information: [{ sessionsCount: '2', sessionsWithMetricPercentage: 1.3, subTotal: '4' }] },
      { metricName: 'PopularPages', information: [{ url: 'https://nafeerdigital.com/en/careers/', visitsCount: '9' }, { url: 'https://nafeerdigital.com/', visitsCount: '20' }] }
    ]);
    assert.strictEqual(d.sessions, 150); assert.strictEqual(d.users, 120); assert.strictEqual(d.bot_sessions, 5);
    assert.strictEqual(d.pages_per_session, 1.67); assert.strictEqual(d.scroll_depth, 55.6);
    assert.deepStrictEqual(d.dead_clicks, { sessions: 12, percent: 8, total: 30 }); assert.strictEqual(d.rage_clicks.total, 4);
    assert.strictEqual(d.top_pages[0].label, 'https://nafeerdigital.com/'); assert.strictEqual(d.top_pages[0].value, 20);
    const e = I.parseClarity(null); assert.strictEqual(e.sessions, null); assert.strictEqual(e.scroll_depth, null); assert.deepStrictEqual(e.top_pages, []);
  });
  await test('Clarity: daily request budget stays under the 10/day API limit; cache is used', () => {
    const I = require(path.join(ROOT, 'server/routes/integrations'));
    assert.ok(I.CLARITY_DAILY_BUDGET <= 9);
    const src = read('server/routes/integrations.js');
    assert.ok(/numOfDays=3/.test(src) && /_cache_clarity/.test(src) && /lock_until/.test(src) && /status === 429/.test(src));
  });
  await test('Search Console: 28-day window, service-account JWT signed with node:crypto', () => {
    const I = require(path.join(ROOT, 'server/routes/integrations'));
    const r = I.gscRange(new Date('2026-12-19T03:00:00Z'));
    assert.deepStrictEqual(r, { start: '2026-11-21', end: '2026-12-18', prevStart: '2026-10-24', prevEnd: '2026-11-20' });
    const G = require(path.join(ROOT, 'server/google'));
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
    const json = JSON.stringify({ type: 'service_account', client_email: 'gsc@example.iam.gserviceaccount.com', private_key: pem });
    const creds = G.parseServiceAccount(json);
    assert.strictEqual(creds.client_email, 'gsc@example.iam.gserviceaccount.com');
    assert.deepStrictEqual(G.parseServiceAccount(Buffer.from(json).toString('base64')), creds, 'base64 JSON accepted');
    assert.strictEqual(G.parseServiceAccount('{"nope":1}'), null); assert.strictEqual(G.parseServiceAccount(''), null);
    const jwt = G.signedAssertion(creds, 'https://www.googleapis.com/auth/webmasters.readonly', 1000);
    const [hd, pl, sig] = jwt.split('.');
    assert.ok(crypto.verify('RSA-SHA256', Buffer.from(hd + '.' + pl), publicKey, Buffer.from(sig, 'base64url')));
    const claims = JSON.parse(Buffer.from(pl, 'base64url').toString());
    assert.strictEqual(claims.scope, 'https://www.googleapis.com/auth/webmasters.readonly'); assert.strictEqual(claims.exp, 4600);
  });
  await test('Achievements: validation, categories, leaderboard', () => {
    const Ach = require(path.join(ROOT, 'server/routes/achievements'));
    const U = '11111111-1111-4111-8111-111111111111';
    const ok = Ach.validate({ user_id: U, title: ' Signed client ', description: '', achieved_on: '2026-12-01', category: 'client_win', link: 'https://example.com/x', points: '25' }, false);
    assert.strictEqual(ok.title, 'Signed client'); assert.strictEqual(ok.points, 25); assert.strictEqual(ok.link, 'https://example.com/x');
    assert.throws(() => Ach.validate({ user_id: U, title: '', achieved_on: '2026-12-01', category: 'client_win' }, false), /Title/);
    assert.throws(() => Ach.validate({ user_id: U, title: 'x', achieved_on: '2026-12-01', category: 'bribery' }, false), /Category/);
    assert.throws(() => Ach.validate({ user_id: U, title: 'x', achieved_on: '2026-12-01', category: 'content', points: 5000 }, false), /Points/);
    assert.throws(() => Ach.validate({ user_id: U, title: 'x', achieved_on: '2026-12-01', category: 'content', link: 'javascript:alert(1)' }, false));
    assert.throws(() => Ach.validate({ user_id: 'nope', title: 'x', achieved_on: '2026-12-01', category: 'content' }, false), /Team member/);
    assert.deepStrictEqual(Object.keys(Ach.validate({ points: null }, true)), ['points'], 'PATCH validates only fields sent');
    assert.deepStrictEqual(Ach.CATEGORIES.slice(0, 5), ['client_win', 'content', 'lead_generation', 'certification', 'milestone']);
    const s = Ach.summarize([
      { user_id: 'a', points: 10, category: 'content', achieved_on: '2026-12-01' }, { user_id: 'b', points: 30, category: 'client_win', achieved_on: '2026-12-03' },
      { user_id: 'a', points: 10, category: 'content', achieved_on: '2026-12-05' }, { user_id: 'c', points: null, category: 'milestone', achieved_on: '2026-11-05' }
    ], [{ id: 'a', full_name: 'Aisha' }, { id: 'b', email: 'b@x.com' }]);
    assert.deepStrictEqual(s.map(x => [x.rank, x.name, x.count, x.points]), [[1, 'b@x.com', 1, 30], [2, 'Aisha', 2, 20], [3, 'Former member', 1, 0]]);
    assert.strictEqual(s[1].latest, '2026-12-05'); assert.deepStrictEqual(s[1].by_category, { content: 2 });
  });
  await test('Achievements RBAC: managers write, viewers read all, everyone else only their own; audited', () => {
    const { routes: rs } = require(path.join(ROOT, 'server/router'));
    const find = (m, p) => rs.find(r => r.method === m && r.re.test(p));
    const id = '/api/admin/achievements/11111111-1111-4111-8111-111111111111';
    for (const [m, p] of [['POST', '/api/admin/achievements'], ['PATCH', id], ['DELETE', id]]) {
      const r = find(m, p); assert.ok(r, m + ' route'); assert.deepStrictEqual(r.opts.perm.slice().sort(), ['achievements.manage', 'users.manage']);
    }
    const g = find('GET', '/api/admin/achievements'); assert.ok(g.opts.auth && g.opts.perm.includes('achievements.view'));
    const src = read('server/routes/achievements.js');
    assert.ok(/if \(!all\) filter\.user = ctx\.user\.id/.test(src), 'employees are scoped to their own rows');
    for (const a of ['achievement.create', 'achievement.update', 'achievement.delete']) assert.ok(src.includes(`'${a}'`), a + ' audited');
    const mig = read('supabase/migrations/0006_achievements.sql');
    assert.ok(/create table if not exists public\.achievements/.test(mig) && /_achievements/.test(mig) && /achievements\.manage/.test(mig) && /enable row level security/.test(mig));
    const P = require(path.join(ROOT, 'scripts/admin/ensure-permissions'));
    assert.deepStrictEqual(P.PERMISSIONS.map(p => p.key).slice(0, 2), ['achievements.view', 'achievements.manage']);
  });
  await test('Achievements JSON store (no migration): create, edit, delete with optimistic concurrency', async () => {
    const sb = require(path.join(ROOT, 'server/supabase'));
    const Ach = require(path.join(ROOT, 'server/routes/achievements'));
    const mem = { row: null, conflicts: 1 }; const orig = Object.assign({}, sb.db);
    let tick = 0; const stamp = () => new Date(Date.UTC(2026, 0, 1, 0, 0, ++tick)).toISOString();
    sb.db.select = async (t, p, o) => { assert.strictEqual(t, 'site_settings'); const r = mem.row ? { value: JSON.parse(JSON.stringify(mem.row.value)), updated_at: mem.row.updated_at } : null; return o && o.single ? r : (r ? [r] : []); };
    sb.db.insert = async (t, rows) => { if (mem.row) { const e = new Error('dup'); e.status = 409; throw e; } mem.row = { value: rows[0].value, updated_at: stamp() }; return []; };
    sb.db.update = async (t, f, patch) => {
      if (mem.conflicts-- > 0) { mem.row.updated_at = stamp(); return []; } // someone else saved in between
      if (f.updated_at !== `eq.${mem.row.updated_at}`) return [];
      mem.row = { value: patch.value, updated_at: stamp() }; return [mem.row];
    };
    try {
      Ach._setTableMode(false);
      const a = await Ach.store.create({ user_id: 'u1', title: 'One', achieved_on: '2026-12-02', category: 'content', points: 5 });
      const b = await Ach.store.create({ user_id: 'u2', title: 'Two', achieved_on: '2026-11-02', category: 'milestone', points: null });
      assert.strictEqual(mem.row.value.items.length, 2, 'second write survived a concurrent update');
      assert.deepStrictEqual((await Ach.store.list({ month: '2026-12' })).map(x => x.title), ['One']);
      assert.deepStrictEqual((await Ach.store.list({ user: 'u2' })).map(x => x.title), ['Two']);
      const e = await Ach.store.update(a.id, { title: 'One!' }); assert.strictEqual(e.title, 'One!');
      await Ach.store.remove(b.id); assert.deepStrictEqual((await Ach.store.list({})).map(x => x.id), [a.id]);
      await assert.rejects(Ach.store.remove(b.id), /not found/);
    } finally { Object.assign(sb.db, orig); Ach._setTableMode(null); }
  });
  await test('internal site_settings keys are hidden from Website settings and the site build', () => {
    assert.ok(/charAt\(0\) !== '_'/.test(read('server/routes/settings.js')));
    assert.ok(/charAt\(0\) !== '_'/.test(read('scripts/site/source.js')));
    const kv = require(path.join(ROOT, 'server/kv'));
    assert.ok(kv.isInternal('_cache_gsc') && !kv.isInternal('analytics'));
  });
  await require(path.join(ROOT, 'scripts/admin/test-recruit'))(test, ROOT);
  await require(path.join(ROOT, 'scripts/admin/test-leads'))(test, ROOT);
  await test('no secrets committed', () => {
    const files = require('child_process').execSync('git ls-files', { cwd: ROOT }).toString().split('\n').filter(f => /\.(js|json|sql|md|html|sh)$/.test(f) && f !== 'scripts/admin/test.js'); // this file holds the patterns themselves
    for (const f of files) {
      const s = read(f);
      assert.ok(!/sb_secret_[A-Za-z0-9_-]{10,}|eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{20,}|-----BEGIN PRIVATE KEY-----|github_pat_[A-Za-z0-9_]{20,}/.test(s), 'possible secret in ' + f);
    }
  });
}

/* ------------------------------------------------------------------ live ------------------------------------------------------------------ */
async function live() {
  console.log('\nLive (Supabase: ' + process.env.SUPABASE_URL + ')');
  const { db, auth } = require(path.join(ROOT, 'server/supabase'));
  const { handle } = require(path.join(ROOT, 'server/router'));
  const server = http.createServer((req, res) => handle(req, res));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const host = `127.0.0.1:${server.address().port}`;
  const tag = crypto.randomBytes(4).toString('hex');
  const created = { users: [], roles: [], emails: [] };

  // Plain http.request so local calls never go through an outbound proxy.
  function local(method, p, headers, body) {
    return new Promise((resolve, reject) => {
      const req = http.request(base + p, { method, headers }, res => {
        const chunks = []; res.on('data', c => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8'), setCookies: [].concat(res.headers['set-cookie'] || []) }));
      });
      req.on('error', reject); if (body) req.write(body); req.end();
    });
  }
  function client() {
    const jar = {};
    const c = async (method, p, body, opts = {}) => {
      const headers = Object.assign({ Accept: 'application/json', Host: host }, opts.headers || {});
      const ck = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
      if (ck) headers.Cookie = ck;
      if (method !== 'GET' && !opts.noCsrf && jar.nd_csrf) headers['X-CSRF-Token'] = decodeURIComponent(jar.nd_csrf);
      if (method !== 'GET' && !opts.noOrigin && !headers.Origin) headers.Origin = base;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const r = await local(method, p, headers, body !== undefined ? JSON.stringify(body) : undefined);
      for (const sc of r.setCookies) {
        const [kv] = sc.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i); const v = kv.slice(i + 1);
        if (/Max-Age=0/.test(sc)) delete jar[k]; else jar[k] = v;
        c.raw.push(sc);
      }
      let data = null; try { data = JSON.parse(r.text); } catch (_) { /* empty */ }
      return { status: r.status, data, headers: r.headers };
    };
    c.jar = jar; c.raw = [];
    c.login = async (email, password) => { await c('GET', '/api/auth/csrf'); return c('POST', '/api/auth/login', { email, password }); };
    return c;
  }
  async function makeUser(label, roleNames, status = 'active') {
    const email = `hark-test+${label}-${tag}@nafeerdigital.com`;
    const password = 'T3st-' + crypto.randomBytes(12).toString('base64url');
    const u = await auth.admin.createUser({ email, password, email_confirm: true });
    created.users.push(u.id); created.emails.push(email);
    await db.insert('admin_users', [{ id: u.id, email, full_name: 'Test ' + label, status }], { returning: false });
    if (roleNames.length) {
      const roles = await db.select('roles', { name: `in.(${roleNames.map(n => `"${n}"`).join(',')})`, select: 'id' });
      await db.insert('user_roles', roles.map(r => ({ user_id: u.id, role_id: r.id })), { returning: false });
    }
    return { id: u.id, email, password };
  }

  try {
    const anon = client();
    await test('signed-out requests get 401', async () => {
      assert.strictEqual((await anon('GET', '/api/auth/me')).status, 401);
      assert.strictEqual((await anon('GET', '/api/admin/users')).status, 401);
      assert.strictEqual((await anon('GET', '/api/admin/applications')).status, 401);
    });
    await test('login without a CSRF token is refused', async () => {
      const c = client();
      const r = await c('POST', '/api/auth/login', { email: 'x@example.com', password: 'y' }, { noCsrf: true });
      assert.strictEqual(r.status, 403);
    });
    await test('login from another site is refused', async () => {
      const c = client(); await c('GET', '/api/auth/csrf');
      const r = await c('POST', '/api/auth/login', { email: 'x@example.com', password: 'y' }, { headers: { Origin: 'https://evil.example' } });
      assert.strictEqual(r.status, 403);
    });

    const editor = await makeUser('editor', ['Content Editor']);
    const manager = await makeUser('manager', []);
    const invited = await makeUser('invited', ['Content Editor'], 'invited');
    const [tmpRole] = await db.insert('roles', [{ name: 'Test team manager ' + tag, description: 'temporary test role', is_system: false }]);
    created.roles.push(tmpRole.id);
    await db.insert('role_permissions', ['users.view', 'users.manage', 'roles.manage', 'dashboard.view'].map(k => ({ role_id: tmpRole.id, permission_key: k })), { returning: false });
    await db.insert('user_roles', [{ user_id: manager.id, role_id: tmpRole.id }], { returning: false });

    await test('wrong password gives one generic message', async () => {
      const c = client(); const r = await c.login(editor.email, 'Wrong-password-123');
      assert.strictEqual(r.status, 401); assert.strictEqual(r.data.error, 'Incorrect email or password.');
      const r2 = await c.login(`hark-test+nobody-${tag}@nafeerdigital.com`, 'Wrong-password-123');
      assert.strictEqual(r2.data.error, r.data.error);
    });
    await test('invited members cannot sign in before accepting', async () => {
      const c = client(); const r = await c.login(invited.email, invited.password);
      assert.strictEqual(r.status, 401); assert.ok(/invitation/i.test(r.data.error));
    });

    const ed = client();
    await test('editor signs in with secure session cookies', async () => {
      const r = await ed.login(editor.email, editor.password);
      assert.strictEqual(r.status, 200, JSON.stringify(r.data)); assert.strictEqual(r.data.mfa_required, false);
      const sc = ed.raw.find(x => x.startsWith('nd_admin='));
      assert.ok(sc && /HttpOnly/.test(sc) && /SameSite=Strict/.test(sc));
    });
    await test('me returns exactly the role permissions', async () => {
      const r = await ed('GET', '/api/auth/me');
      assert.strictEqual(r.status, 200);
      assert.deepStrictEqual(r.data.permissions, ['articles.edit', 'articles.view', 'dashboard.view', 'media.upload', 'media.view', 'pages.edit', 'pages.view']);
      assert.strictEqual(r.data.user.is_super_admin, false);
    });
    await test('editor can read what the role allows', async () => {
      assert.strictEqual((await ed('GET', '/api/admin/dashboard')).status, 200);
      assert.strictEqual((await ed('GET', '/api/admin/entries?kind=article')).status, 200);
      assert.strictEqual((await ed('GET', '/api/admin/pages')).status, 200);
      assert.strictEqual((await ed('GET', '/api/admin/media')).status, 200);
    });
    await test('editor is denied everything else (403)', async () => {
      for (const p of ['/api/admin/users', '/api/admin/roles', '/api/admin/applications', '/api/admin/activity', '/api/admin/settings', '/api/admin/analytics', '/api/admin/vacancies', '/api/admin/applications/export'])
        assert.strictEqual((await ed('GET', p)).status, 403, p);
      assert.strictEqual((await ed('POST', '/api/admin/publish', { reason: 'test' })).status, 403);
      assert.strictEqual((await ed('POST', '/api/admin/users/invite', { email: 'x@example.com', role_ids: [] })).status, 403);
      assert.strictEqual((await ed('PUT', '/api/admin/settings/contact', { value: {} })).status, 403);
    });
    await test('mutations without the CSRF header are refused even when signed in', async () => {
      const r = await ed('PATCH', '/api/admin/users/' + editor.id, { full_name: 'x' }, { noCsrf: true });
      assert.strictEqual(r.status, 403);
    });

    const mg = client();
    await test('non-super manager cannot escalate', async () => {
      const r = await mg.login(manager.email, manager.password); assert.strictEqual(r.status, 200, JSON.stringify(r.data));
      const roles = (await mg('GET', '/api/admin/roles')).data.roles;
      const cofounder = roles.find(x => x.name === 'Co-Founder');
      // cannot change own roles
      assert.strictEqual((await mg('PUT', `/api/admin/users/${manager.id}/roles`, { role_ids: [cofounder.id] })).status, 403);
      // cannot widen a role it holds
      assert.strictEqual((await mg('PATCH', `/api/admin/roles/${tmpRole.id}`, { permissions: ['users.view', 'users.manage', 'roles.manage', 'dashboard.view', 'logs.view'] })).status, 403);
      // cannot create a role with privileged permissions
      assert.strictEqual((await mg('POST', '/api/admin/roles', { name: 'Escalate ' + tag, permissions: ['users.manage'] })).status, 403);
      // cannot grant its own privileged role to someone else
      assert.strictEqual((await mg('PUT', `/api/admin/users/${editor.id}/roles`, { role_ids: [tmpRole.id] })).status, 403);
      // cannot reset 2FA (Super Admin only)
      assert.strictEqual((await mg('POST', `/api/admin/users/${editor.id}/reset-mfa`, {})).status, 403);
    });
    await test('manager can change a normal member\'s roles, and it applies immediately', async () => {
      const roles = (await mg('GET', '/api/admin/roles')).data.roles;
      const hr = roles.find(x => x.name === 'HR Manager'); const ce = roles.find(x => x.name === 'Content Editor');
      assert.strictEqual((await mg('PUT', `/api/admin/users/${editor.id}/roles`, { role_ids: [hr.id] })).status, 200);
      assert.strictEqual((await ed('GET', '/api/admin/applications')).status, 200);
      assert.strictEqual((await ed('GET', '/api/admin/pages')).status, 403);
      assert.strictEqual((await mg('PUT', `/api/admin/users/${editor.id}/roles`, { role_ids: [ce.id] })).status, 200);
      assert.strictEqual((await ed('GET', '/api/admin/applications')).status, 403);
    });
    await test('suspension signs the member out at once; reactivation restores sign-in', async () => {
      assert.strictEqual((await mg('POST', `/api/admin/users/${editor.id}/suspend`, {})).status, 200);
      assert.strictEqual((await ed('GET', '/api/auth/me')).status, 401);
      const c = client(); assert.strictEqual((await c.login(editor.email, editor.password)).status, 401);
      assert.strictEqual((await mg('POST', `/api/admin/users/${editor.id}/reactivate`, {})).status, 200);
      const r = await ed.login(editor.email, editor.password); assert.strictEqual(r.status, 200, JSON.stringify(r.data));
    });
    await test('logout revokes the session server-side (a copied cookie stops working)', async () => {
      const stolen = ed.jar.nd_admin;
      assert.strictEqual((await ed('POST', '/api/auth/logout', {})).status, 200);
      const thief = client(); thief.jar.nd_admin = stolen;
      assert.strictEqual((await thief('GET', '/api/auth/me')).status, 401);
    });
    await test('repeated failures lock the account', async () => {
      const c = client(); let last;
      for (let i = 0; i < 6; i++) last = await c.login(manager.email, 'Wrong-password-' + i);
      assert.strictEqual(last.status, 429); assert.ok(/locked/.test(last.data.error));
      assert.strictEqual((await c.login(manager.email, manager.password)).status, 429, 'correct password must also be refused while locked');
    });
    await test('public vacancies API works without sign-in', async () => {
      const r = await anon('GET', '/api/vacancies'); assert.strictEqual(r.status, 200); assert.ok(Array.isArray(r.data.vacancies));
    });
    await test('job application to an unknown vacancy is refused', async () => {
      const b = 'TestBoundary' + tag;
      const body = ['vacancy', 'lang'].map((k, i) => `--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${i ? 'en' : 'no-such-vacancy-' + tag}\r\n`).join('') + `--${b}--\r\n`;
      const r = await local('POST', '/api/apply', { Origin: base, Host: host, 'Content-Type': 'multipart/form-data; boundary=' + b, 'Content-Length': Buffer.byteLength(body) }, body);
      assert.ok([404, 410].includes(r.status), 'got ' + r.status);
    });
  } finally {
    // cleanup
    for (const id of created.users) {
      await db.remove('user_roles', { user_id: `eq.${id}` }).catch(() => {});
      await db.remove('admin_sessions', { user_id: `eq.${id}` }).catch(() => {});
      await db.remove('admin_users', { id: `eq.${id}` }).catch(e => console.error('cleanup admin_users', e.message));
      await auth.admin.deleteUser(id).catch(e => console.error('cleanup auth user', e.message));
    }
    for (const id of created.roles) await db.remove('roles', { id: `eq.${id}` }).catch(e => console.error('cleanup role', e.message));
    await db.remove('roles', { name: `like.Escalate ${tag}` }).catch(() => {});
    await db.remove('login_attempts', { email: `like.hark-test+*-${tag}@nafeerdigital.com` }).catch(e => console.error('cleanup login_attempts', e.message));
    server.close();
  }
}

(async () => {
  await offline();
  if (LIVE) {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_KEY for live tests.'); process.exit(2); }
    process.env.ADMIN_TEST_STARTED = new Date(Date.now() - 5000).toISOString();
    await live();
    // Recruitment, Super Admin, Co-Founder, Content Editor, audit-log and cleanup checks (scripts/admin/test-live.js)
    if (process.env.ADMIN_TEST_E2E !== '0') results.push(...await require('./test-live').run());
  } else console.log('\n(Live tests skipped: set ADMIN_TEST_LIVE=1 with SUPABASE_URL and SUPABASE_SERVICE_KEY to run them.)');
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
  process.exit(failed.length ? 1 : 0);
})();
