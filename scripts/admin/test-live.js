#!/usr/bin/env node
/**
 * End-to-end permission + recruitment tests against the REAL Supabase project, through the local API
 * (server/router.js served in-process). No dependencies.
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_KEY=... SUPABASE_ACCESS_TOKEN=... node scripts/admin/test-live.js
 *   (also run by: ADMIN_TEST_LIVE=1 node scripts/admin/test.js)
 *
 * Creates throwaway users hark-test+<label>-<tag>@nafeerdigital.com via GoTrue admin (no emails are sent:
 * invitations use one-time links). If no Super Admin exists yet, a temporary test Super Admin is created and
 * deleted afterwards. If a real Super Admin exists, the Super Admin checks are skipped.
 * Cleanup removes every test user, role, vacancy, entry, application, applicant, stored file, session,
 * rate-limit row and login attempt. activity_log rows of the test run (and older hark-test+ rows) are removed
 * through the Supabase Management API (SUPABASE_ACCESS_TOKEN), briefly disabling the append-only trigger and
 * re-enabling it in the same statement batch; the trigger is verified to be enabled afterwards.
 */
'use strict';
const assert = require('assert');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '../..');
process.env.SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32 ? process.env.SESSION_SECRET : crypto.randomBytes(32).toString('hex');
process.env.ADMIN_INSECURE_COOKIES = '1';
process.env.INVITE_DELIVERY = 'link'; // never email anyone during tests

const results = [];
async function test(name, fn) {
  try { await fn(); results.push({ name, ok: true }); console.log('  ✓ ' + name); }
  catch (e) { results.push({ name, ok: false, e }); console.log('  ✗ ' + name + '\n      ' + (e && e.message)); }
}
function skip(name, why) { results.push({ name, ok: true, skipped: true }); console.log('  - ' + name + ' (skipped: ' + why + ')'); }

/* Management API (SQL as postgres) for the append-only audit log cleanup */
async function mgmtSql(query) {
  const ref = (process.env.SUPABASE_URL.match(/https:\/\/([a-z0-9]+)\.supabase\.co/) || [])[1];
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.SUPABASE_ACCESS_TOKEN) headers.Authorization = 'Bearer ' + process.env.SUPABASE_ACCESS_TOKEN;
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, { method: 'POST', headers, body: JSON.stringify({ query }) });
  const text = await r.text();
  if (!r.ok) throw new Error(`Management API ${r.status}: ${text.slice(0, 300)}`);
  try { return JSON.parse(text); } catch (_) { return text; }
}

async function run() {
  const { db, auth, storage } = require(path.join(ROOT, 'server/supabase'));
  const { handle, routes } = require(path.join(ROOT, 'server/router'));
  const server = http.createServer((req, res) => handle(req, res));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const host = `127.0.0.1:${server.address().port}`;
  const tag = crypto.randomBytes(3).toString('hex');
  const startedAt = process.env.ADMIN_TEST_STARTED || new Date(Date.now() - 5000).toISOString();
  const made = { users: [], roles: [], vacancies: [], entries: [], apps: [] };
  console.log(`\nLive end-to-end (${process.env.SUPABASE_URL}, tag ${tag})`);

  function local(method, p, headers, body) {
    return new Promise((resolve, reject) => {
      const req = http.request(base + p, { method, headers }, res => {
        const chunks = []; res.on('data', c => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(chunks) }));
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
      if (method !== 'GET' && !headers.Origin) headers.Origin = base;
      let payload;
      if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); headers['Content-Length'] = Buffer.byteLength(payload); }
      const r = await local(method, p, headers, payload);
      for (const sc of [].concat(r.headers['set-cookie'] || [])) {
        const kv = sc.split(';')[0]; const i = kv.indexOf('=');
        if (/Max-Age=0/.test(sc)) delete jar[kv.slice(0, i)]; else jar[kv.slice(0, i)] = kv.slice(i + 1);
      }
      let data = null; try { data = JSON.parse(r.buf.toString('utf8')); } catch (_) { /* not json */ }
      return { status: r.status, data, headers: r.headers };
    };
    c.jar = jar;
    c.login = async (email, password) => { await c('GET', '/api/auth/csrf'); return c('POST', '/api/auth/login', { email, password }); };
    return c;
  }
  const roleIds = Object.fromEntries((await db.select('roles', { select: 'id,name' })).map(r => [r.name, r.id]));
  async function makeUser(label, roles, extra = {}) {
    const email = `hark-test+${label}-${tag}@nafeerdigital.com`;
    const password = 'T3st-' + crypto.randomBytes(12).toString('base64url');
    const u = await auth.admin.createUser({ email, password, email_confirm: true });
    made.users.push(u.id);
    await db.insert('admin_users', [Object.assign({ id: u.id, email, full_name: 'Test ' + label, status: 'active' }, extra)], { returning: false });
    if (roles.length) await db.insert('user_roles', roles.map(n => ({ user_id: u.id, role_id: roleIds[n] })), { returning: false });
    return { id: u.id, email, password };
  }
  function multipart(fields, files) {
    const b = '----hark' + crypto.randomBytes(8).toString('hex'); const parts = [];
    for (const [k, v] of fields) parts.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
    for (const [k, f] of Object.entries(files || {})) parts.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="${k}"; filename="${f.name}"\r\nContent-Type: ${f.type}\r\n\r\n`), f.data, Buffer.from('\r\n'));
    parts.push(Buffer.from(`--${b}--\r\n`));
    return { body: Buffer.concat(parts), type: 'multipart/form-data; boundary=' + b };
  }
  const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  async function apply(slug, email, files, extraFields = []) {
    const m = multipart([['vacancy', slug], ['lang', 'en'], ['consent', 'yes'], ['name', 'Hark Test Applicant'], ['email', email], ['phone', '+60 11 0000 0000'],
      ['country', 'Malaysia'], ['why', 'Automated test application, please ignore. It will be deleted.'], ['positions', 'Content'], ['langs', 'English']].concat(extraFields), files);
    const ip = `198.51.100.${1 + crypto.randomInt(250)}`; // documentation range; separate rate-limit bucket per request
    const r = await local('POST', '/api/apply', { Host: host, Origin: base, 'X-Forwarded-For': ip, 'Content-Type': m.type, 'Content-Length': m.body.length }, m.body);
    let data = null; try { data = JSON.parse(r.buf.toString()); } catch (_) { /* */ }
    return { status: r.status, data };
  }

  const realSuper = await db.select('admin_users', { is_super_admin: 'eq.true', select: 'id,email' }, { single: true });
  let superU = null;
  try {
    /* ---------- unauthenticated ---------- */
    const anon = client();
    await test('401 on every admin route when signed out', async () => {
      const U = '00000000-0000-4000-8000-000000000000';
      const bad = [];
      const admin = routes.filter(r => r.opts.auth);
      assert.ok(admin.length > 50, 'routes registered: ' + admin.length);
      for (const r of admin) {
        const p = r.re.source.replace(/^\^/, '').replace(/\\\/\?\$$/, '').replace(/\\\//g, '/').replace(/\(\[\^\/\]\+\)/g, () => U);
        const filled = p;
        const res = await anon(r.method, filled, r.method === 'GET' ? undefined : {});
        if (res.status !== 401) bad.push(`${r.method} ${filled} -> ${res.status}`);
      }
      assert.deepStrictEqual(bad, []);
    });

    /* ---------- accounts ---------- */
    if (realSuper && !/^hark-test\+/.test(realSuper.email)) console.log('  (a real Super Admin exists; Super Admin checks are skipped)');
    else superU = await makeUser('super', [], { is_super_admin: true });
    const cof = await makeUser('cofounder', ['Co-Founder']);
    const ed = await makeUser('editor', ['Content Editor']);
    const ra = await makeUser('assistant', ['Recruitment Assistant']);
    const victim = await makeUser('suspend', ['Content Editor']);

    const S = client(), C = client(), E = client(), R = client(), V = client();
    await test('login: wrong password refused with generic message', async () => {
      const r = await client().login(ed.email, 'Wrong-password-1234');
      assert.strictEqual(r.status, 401); assert.strictEqual(r.data.error, 'Incorrect email or password.');
    });
    await test('login + logout (session revoked server-side)', async () => {
      const X = client();
      assert.strictEqual((await X.login(ed.email, ed.password)).status, 200);
      assert.strictEqual((await X('GET', '/api/auth/me')).status, 200);
      const stolen = X.jar.nd_admin;
      assert.strictEqual((await X('POST', '/api/auth/logout', {})).status, 200);
      assert.strictEqual((await X('GET', '/api/auth/me')).status, 401);
      const T = client(); T.jar.nd_admin = stolen;
      assert.strictEqual((await T('GET', '/api/auth/me')).status, 401, 'copied cookie must stop working after logout');
    });
    for (const [c, u] of [[C, cof], [E, ed], [R, ra], [V, victim]]) { const r = await c.login(u.email, u.password); if (r.status !== 200) throw new Error('login failed for ' + u.email + ': ' + JSON.stringify(r.data)); }
    if (superU) { const r = await S.login(superU.email, superU.password); if (r.status !== 200) throw new Error('super login failed: ' + JSON.stringify(r.data)); }

    await test('CSRF: mutation without token rejected (403); cross-site Origin rejected', async () => {
      assert.strictEqual((await E('POST', '/api/admin/entries', { kind: 'article', slug: 'hark-test-x', title_en: 'x' }, { noCsrf: true })).status, 403);
      assert.strictEqual((await E('POST', '/api/admin/entries', { kind: 'article', slug: 'hark-test-x', title_en: 'x' }, { headers: { Origin: 'https://evil.example' } })).status, 403);
      assert.strictEqual((await client()('POST', '/api/auth/login', { email: ed.email, password: ed.password }, { noCsrf: true })).status, 403);
    });

    /* ---------- Super Admin ---------- */
    let openSlug = `hark-test-open-${tag}`, closedSlug = `hark-test-closed-${tag}`, openVac, closedVac;
    if (superU) {
      await test('Super Admin has full access to every admin screen', async () => {
        const me = (await S('GET', '/api/auth/me')).data;
        assert.strictEqual(me.user.is_super_admin, true);
        const all = (await db.select('permissions', { select: 'key' })).length;
        assert.strictEqual(me.permissions.length, all);
        for (const p of ['/api/admin/users', '/api/admin/roles', '/api/admin/permissions', '/api/admin/applications', '/api/admin/vacancies', '/api/admin/entries?kind=article', '/api/admin/pages', '/api/admin/media',
          '/api/admin/settings', '/api/admin/dashboard', '/api/admin/analytics', '/api/admin/activity', '/api/admin/seo', '/api/admin/publish', '/api/admin/categories', '/api/admin/tags', '/api/admin/applications/export'])
          assert.strictEqual((await S('GET', p)).status, 200, p);
        const an = (await S('GET', '/api/admin/analytics')).data;
        assert.ok(an.web && an.web.ga4_configured === false && !an.web.ga4, 'analytics must show the not-connected state, no invented numbers');
      });
      await test('Super Admin creates vacancies (open + closed)', async () => {
        const base_ = { title_en: 'Hark test vacancy', title_ar: 'وظيفة اختبار', summary_en: 'Test', employment_type: 'internship', work_mode: 'remote', positions: [{ title_en: 'Content' }] };
        let r = await S('POST', '/api/admin/vacancies', Object.assign({ slug: openSlug, status: 'published' }, base_)); assert.strictEqual(r.status, 200, JSON.stringify(r.data)); openVac = r.data.id; made.vacancies.push(openVac);
        r = await S('POST', '/api/admin/vacancies', Object.assign({ slug: closedSlug, status: 'closed' }, base_)); assert.strictEqual(r.status, 200, JSON.stringify(r.data)); closedVac = r.data.id; made.vacancies.push(closedVac);
      });
    } else skip('Super Admin checks', 'a real Super Admin exists');

    /* ---------- Co-Founder ---------- */
    await test('Co-Founder can work but cannot manage users or roles', async () => {
      assert.strictEqual((await C('GET', '/api/admin/dashboard')).status, 200);
      assert.strictEqual((await C('GET', '/api/admin/applications')).status, 200);
      assert.strictEqual((await C('GET', '/api/admin/users')).status, 200, 'users.view');
      assert.strictEqual((await C('POST', '/api/admin/users/invite', { email: `hark-test+nope-${tag}@nafeerdigital.com`, role_ids: [] })).status, 403);
      assert.strictEqual((await C('PUT', `/api/admin/users/${ed.id}/roles`, { role_ids: [] })).status, 403);
      assert.strictEqual((await C('POST', `/api/admin/users/${ed.id}/suspend`, {})).status, 403);
      assert.strictEqual((await C('DELETE', `/api/admin/users/${ed.id}`)).status, 403);
      assert.strictEqual((await C('POST', '/api/admin/roles', { name: 'hark-test nope ' + tag, permissions: [] })).status, 403);
      assert.strictEqual((await C('PATCH', `/api/admin/roles/${roleIds['Co-Founder']}`, { permissions: ['users.manage'] })).status, 403);
      assert.strictEqual((await C('DELETE', `/api/admin/roles/${roleIds['Content Editor']}`)).status, 403);
      assert.strictEqual((await C('GET', '/api/admin/activity')).status, 403, 'no logs.view');
    });

    /* ---------- Content Editor ---------- */
    await test('Content Editor can edit but not publish', async () => {
      const slug = `hark-test-article-${tag}`;
      let r = await E('POST', '/api/admin/entries', { kind: 'article', slug, title_en: 'Hark test article', title_ar: 'مقال اختبار', excerpt_en: 'Test summary', excerpt_ar: 'ملخص', body_en: { body: '<p>x</p>' }, body_ar: { body: '<p>x</p>' }, links: { cat: 'seo' } });
      assert.strictEqual(r.status, 200, JSON.stringify(r.data)); const id = r.data.id; made.entries.push(id);
      assert.strictEqual((await E('PATCH', '/api/admin/entries/' + id, { title_en: 'Hark test article (edited)' })).status, 200, 'edit draft');
      r = await E('PATCH', '/api/admin/entries/' + id, { status: 'published' }); assert.strictEqual(r.status, 403, 'publish must be refused');
      assert.strictEqual((await E('POST', '/api/admin/publish', { reason: 'test' })).status, 403, 'site publish refused');
      if (superU) {
        r = await S('PATCH', '/api/admin/entries/' + id, { status: 'published' }); assert.strictEqual(r.status, 200, JSON.stringify(r.data));
        r = await E('PATCH', '/api/admin/entries/' + id, { title_en: 'Sneaky live change' }); assert.strictEqual(r.status, 200); assert.strictEqual(r.data.pending, true, 'edit to live content must wait for approval');
        const row = await db.select('entries', { id: `eq.${id}`, select: 'title_en,pending' }, { single: true });
        assert.strictEqual(row.title_en, 'Hark test article (edited)'); assert.strictEqual(row.pending.title_en, 'Sneaky live change');
        assert.strictEqual((await E('POST', `/api/admin/entries/${id}/apply-pending`, {})).status, 403, 'cannot approve own change');
      }
      assert.strictEqual((await E('DELETE', '/api/admin/entries/' + id)).status, 403, 'no delete');
    });

    /* ---------- public applications ---------- */
    let app1, app2;
    if (superU) {
      await test('/api/apply stores the application and files privately', async () => {
        let r = await apply(openSlug, `hark-test+applicant1-${tag}@nafeerdigital.com`, { cv: { name: 'cv.pdf', type: 'application/pdf', data: PDF }, photo: { name: 'me.png', type: 'image/png', data: PNG } });
        assert.strictEqual(r.status, 201, JSON.stringify(r.data));
        r = await apply(openSlug, `hark-test+applicant2-${tag}@nafeerdigital.com`, { cv: { name: 'cv.pdf', type: 'application/pdf', data: PDF } });
        assert.strictEqual(r.status, 201, JSON.stringify(r.data));
        const apps = await db.select('applications', { vacancy_id: `eq.${openVac}`, select: 'id,status,cv_path,photo_path,applicants(email)', order: 'created_at' });
        assert.strictEqual(apps.length, 2); made.apps.push(...apps.map(a => a.id));
        app1 = apps.find(a => a.applicants.email.includes('applicant1')); app2 = apps.find(a => a.applicants.email.includes('applicant2'));
        assert.ok(app1.cv_path && app1.photo_path && app1.status === 'new');
        assert.ok(await storage.exists('applicant-docs', app1.cv_path), 'CV stored');
        const pub = await fetch(storage.publicUrl('applicant-docs', app1.cv_path));
        assert.notStrictEqual(pub.status, 200, 'CV must not be publicly readable');
        const hist = await db.select('application_status_history', { application_id: `eq.${app1.id}`, select: 'to_status' });
        assert.deepStrictEqual(hist.map(x => x.to_status), ['new']);
        const log = await db.select('activity_log', { action: 'eq.application.submitted', target_id: `eq.${app1.id}`, select: 'id' });
        assert.strictEqual(log.length, 1, 'activity log entry for submission');
      });
      await test('/api/apply rejects a bad file type', async () => {
        const r = await apply(openSlug, `hark-test+applicant3-${tag}@nafeerdigital.com`, { cv: { name: 'cv.pdf', type: 'application/pdf', data: Buffer.from('MZ\x90\x00 this is not a pdf, it is an executable') } });
        assert.strictEqual(r.status, 400); assert.ok(/file type/i.test(r.data.error), r.data.error);
        assert.strictEqual(await db.count('applicants', { email: `eq.hark-test+applicant3-${tag}@nafeerdigital.com` }), 0);
      });
      await test('/api/apply rejects a closed vacancy', async () => {
        const r = await apply(closedSlug, `hark-test+applicant4-${tag}@nafeerdigital.com`, { cv: { name: 'cv.pdf', type: 'application/pdf', data: PDF } });
        assert.strictEqual(r.status, 410, JSON.stringify(r.data));
      });

      /* ---------- Recruitment Assistant ---------- */
      await test('status change writes history + activity log; assignment', async () => {
        let r = await S('PATCH', '/api/admin/applications/' + app1.id, { status: 'under_review', assigned_to: ra.id }); assert.strictEqual(r.status, 200, JSON.stringify(r.data));
        const hist = await db.select('application_status_history', { application_id: `eq.${app1.id}`, select: 'from_status,to_status,changed_by', order: 'changed_at' });
        assert.deepStrictEqual(hist.map(x => x.to_status), ['new', 'under_review']); assert.strictEqual(hist[1].changed_by, superU.id);
        const logs = await db.select('activity_log', { target_id: `eq.${app1.id}`, select: 'action' });
        assert.ok(logs.some(l => l.action === 'application.status') && logs.some(l => l.action === 'application.assign'));
      });
      await test('Recruitment Assistant sees only assigned applications', async () => {
        const r = await R('GET', '/api/admin/applications?archived=all&per=100'); assert.strictEqual(r.status, 200);
        assert.ok(r.data.items.length >= 1 && r.data.items.every(a => a.assigned_to === ra.id), 'only assigned rows');
        assert.ok(r.data.items.some(a => a.id === app1.id));
        assert.strictEqual((await R('GET', '/api/admin/applications/' + app1.id)).status, 200);
        assert.strictEqual((await R('GET', '/api/admin/applications/' + app2.id)).status, 404, 'unassigned application hidden');
        assert.strictEqual((await R('PATCH', '/api/admin/applications/' + app1.id, { status: 'shortlisted' })).status, 200, 'can update assigned');
        assert.strictEqual((await R('PATCH', '/api/admin/applications/' + app2.id, { status: 'shortlisted' })).status, 404);
        assert.strictEqual((await R('GET', '/api/admin/applications/export')).status, 403);
      });
      let dlRole;
      await test('Recruitment Assistant cannot download CVs unless permitted', async () => {
        assert.strictEqual((await R('GET', `/api/admin/applications/${app1.id}/documents/cv`)).status, 403);
        let r = await S('POST', '/api/admin/roles', { name: `hark-test CV access ${tag}`, description: 'temporary', permissions: ['applications.download'] }); assert.strictEqual(r.status, 200, JSON.stringify(r.data));
        dlRole = r.data.id; made.roles.push(dlRole);
        assert.strictEqual((await S('PUT', `/api/admin/users/${ra.id}/roles`, { role_ids: [roleIds['Recruitment Assistant'], dlRole] })).status, 200);
        r = await R('GET', `/api/admin/applications/${app1.id}/documents/cv?download=1`); assert.strictEqual(r.status, 200, JSON.stringify(r.data));
        const f = await fetch(r.data.url); assert.strictEqual(f.status, 200); assert.ok(Buffer.from(await f.arrayBuffer()).subarray(0, 5).toString() === '%PDF-');
        assert.strictEqual((await R('GET', `/api/admin/applications/${app2.id}/documents/cv`)).status, 404, 'still only assigned');
      });
      await test('permission revocation is effective on the next request', async () => {
        assert.strictEqual((await S('PUT', `/api/admin/users/${ra.id}/roles`, { role_ids: [roleIds['Recruitment Assistant']] })).status, 200);
        assert.strictEqual((await R('GET', `/api/admin/applications/${app1.id}/documents/cv`)).status, 403);
        assert.strictEqual((await S('PATCH', `/api/admin/roles/${roleIds['Recruitment Assistant']}`, { permissions: ['dashboard.view', 'applications.edit', 'vacancies.view'] })).status, 200);
        assert.strictEqual((await R('GET', '/api/admin/applications')).status, 403, 'view_assigned removed from role');
        assert.strictEqual((await S('PATCH', `/api/admin/roles/${roleIds['Recruitment Assistant']}`, { permissions: ['dashboard.view', 'applications.view_assigned', 'applications.edit', 'vacancies.view'] })).status, 200);
        assert.strictEqual((await R('GET', '/api/admin/applications')).status, 200, 'restored');
      });

      /* ---------- suspension, invite, 2FA reset, removal ---------- */
      await test('suspended user is locked out immediately', async () => {
        assert.strictEqual((await V('GET', '/api/auth/me')).status, 200);
        assert.strictEqual((await S('POST', `/api/admin/users/${victim.id}/suspend`, {})).status, 200);
        assert.strictEqual((await V('GET', '/api/auth/me')).status, 401);
        assert.strictEqual((await client().login(victim.email, victim.password)).status, 401);
      });
      await test('invite → accept → sign in; reset 2FA; remove member', async () => {
        const email = `hark-test+invitee-${tag}@nafeerdigital.com`;
        let r = await S('POST', '/api/admin/users/invite', { email, full_name: 'Invitee', role_ids: [roleIds['Content Editor']] });
        assert.strictEqual(r.status, 200, JSON.stringify(r.data)); made.users.push(r.data.id); assert.ok(r.data.invite_link);
        const v = await fetch(r.data.invite_link, { redirect: 'manual' });
        const loc = v.headers.get('location') || ''; const at = new URLSearchParams(loc.split('#')[1] || '').get('access_token');
        assert.ok(at, 'invite link returned a token (' + loc.slice(0, 80) + ')');
        const I = client(); await I('GET', '/api/auth/csrf');
        const pw = 'Inv1te-' + crypto.randomBytes(9).toString('base64url');
        r = await I('POST', '/api/auth/accept-invite', { access_token: at, password: pw, full_name: 'Invitee Test' }); assert.strictEqual(r.status, 200, JSON.stringify(r.data));
        const me = await I('GET', '/api/auth/me'); assert.strictEqual(me.status, 200); assert.deepStrictEqual(me.data.roles.map(x => x.name), ['Content Editor']);
        assert.strictEqual((await C('POST', `/api/admin/users/${r.data.id || me.data.user.id}/reset-mfa`, {})).status, 403, 'only Super Admin resets 2FA');
        assert.strictEqual((await S('POST', `/api/admin/users/${me.data.user.id}/reset-mfa`, {})).status, 200);
        assert.strictEqual((await I('GET', '/api/auth/me')).status, 401, 'reset signs the member out');
        assert.strictEqual((await S('DELETE', `/api/admin/users/${me.data.user.id}`)).status, 200);
        assert.strictEqual((await I.login(email, pw)).status, 401, 'removed member cannot sign in');
      });
    }

    /* ---------- audit log is append-only ---------- */
    await test('activity_log update/delete refused', async () => {
      const [row] = await db.select('activity_log', { select: 'id', order: 'id.desc', limit: 1 });
      assert.ok(row);
      await assert.rejects(db.update('activity_log', { id: `eq.${row.id}` }, { action: 'tampered' }), 'API role update must fail');
      await assert.rejects(db.remove('activity_log', { id: `eq.${row.id}` }), 'API role delete must fail');
      await assert.rejects(mgmtSql(`update public.activity_log set action = 'tampered' where id = ${Number(row.id)}`), /append-only/, 'even the database owner is blocked by the trigger');
      const still = await db.select('activity_log', { id: `eq.${row.id}`, select: 'action' }, { single: true });
      assert.notStrictEqual(still.action, 'tampered');
    });
  } finally {
    /* ---------- cleanup ---------- */
    console.log('\nCleanup');
    const step = async (name, fn) => { try { await fn(); console.log('  ok  ' + name); } catch (e) { console.log('  !!  ' + name + ': ' + e.message); results.push({ name: 'cleanup: ' + name, ok: false, e }); } };
    await step('applications + files', async () => {
      const apps = await db.select('applications', { or: `(vacancy_id.in.(${made.vacancies.join(',') || '00000000-0000-0000-0000-000000000000'}),id.in.(${made.apps.join(',') || '00000000-0000-0000-0000-000000000000'}))`, select: 'id,applicant_id,cv_path,letter_path,photo_path' });
      const testApplicants = await db.select('applicants', { email: 'like.hark-test+*', select: 'id' });
      const more = testApplicants.length ? await db.select('applications', { applicant_id: `in.(${testApplicants.map(a => a.id).join(',')})`, select: 'id,applicant_id,cv_path,letter_path,photo_path' }) : [];
      const all = Object.values(Object.fromEntries(apps.concat(more).map(a => [a.id, a])));
      const paths = all.flatMap(a => [a.cv_path, a.letter_path, a.photo_path]).filter(Boolean);
      if (paths.length) await storage.remove('applicant-docs', paths);
      for (const p of paths) if (await storage.exists('applicant-docs', p)) throw new Error('file still stored: ' + p);
      if (all.length) await db.remove('applications', { id: `in.(${all.map(a => a.id).join(',')})` });
      await db.remove('applicants', { email: 'like.hark-test+*' });
    });
    await step('vacancies, entries, roles', async () => {
      if (made.vacancies.length) await db.remove('vacancies', { id: `in.(${made.vacancies.join(',')})` });
      await db.remove('vacancies', { slug: 'like.hark-test-*' });
      if (made.entries.length) await db.remove('entries', { id: `in.(${made.entries.join(',')})` });
      await db.remove('entries', { slug: 'like.hark-test-*' });
      if (made.roles.length) await db.remove('roles', { id: `in.(${made.roles.join(',')})` });
      await db.remove('roles', { name: 'like.hark-test*' });
      // restore Recruitment Assistant default permissions if a failed run left them changed
      const want = ['applications.edit', 'applications.view_assigned', 'dashboard.view', 'vacancies.view'];
      const have = (await db.select('role_permissions', { role_id: `eq.${roleIds['Recruitment Assistant']}`, select: 'permission_key' })).map(x => x.permission_key).sort();
      if (JSON.stringify(have) !== JSON.stringify(want)) {
        await db.remove('role_permissions', { role_id: `eq.${roleIds['Recruitment Assistant']}` });
        await db.insert('role_permissions', want.map(k => ({ role_id: roleIds['Recruitment Assistant'], permission_key: k })), { returning: false });
      }
    });
    await step('users (admin + auth)', async () => {
      const rows = await db.select('admin_users', { email: 'like.hark-test+*', select: 'id' });
      const ids = [...new Set(made.users.concat(rows.map(r => r.id)))];
      if (ids.length) await db.remove('admin_users', { id: `in.(${ids.join(',')})` });
      const authUsers = (await auth.admin.listUsers(1, 1000)).filter(u => /^hark-test\+/.test(u.email || ''));
      for (const id of new Set(ids.concat(authUsers.map(u => u.id)))) await auth.admin.deleteUser(id).catch(e => { if (e.status !== 404) throw e; });
    });
    await step('login attempts, rate limits, publish jobs', async () => {
      await db.remove('login_attempts', { email: 'like.hark-test+*' });
      await db.remove('rate_events', { created_at: `gte.${startedAt}` });
      await db.remove('publish_jobs', { created_at: `gte.${startedAt}`, reason: 'eq.test' }).catch(() => {});
    });
    await step('activity_log rows of test users/objects (trigger off+on in one batch)', async () => {
      const where = `actor_email like 'hark-test+%' or target_id like 'hark-test+%' or context::text like '%hark-test%'` +
        (made.apps.length ? ` or target_id in (${made.apps.map(x => `'${x}'`).join(',')})` : '') +
        (made.users.length ? ` or target_id in (${made.users.map(x => `'${x}'`).join(',')})` : '') +
        ` or (actor_email is null and created_at >= '${startedAt}' and action in ('application.submitted','application.spam_blocked','auth.login_failed'))`;
      await mgmtSql(`alter table public.activity_log disable trigger activity_log_no_update; delete from public.activity_log where ${where}; alter table public.activity_log enable trigger activity_log_no_update;`);
      const t = await mgmtSql(`select tgenabled from pg_trigger where tgname = 'activity_log_no_update'`);
      if (!t[0] || t[0].tgenabled !== 'O') throw new Error('append-only trigger is NOT enabled: ' + JSON.stringify(t));
      const left = await mgmtSql(`select count(*)::int as n from public.activity_log where ${where}`);
      if (left[0].n) throw new Error(left[0].n + ' test activity rows remain');
    });
    server.close();
  }
  return results;
}

module.exports = { run, results };
if (require.main === module) {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_KEY.'); process.exit(2); }
  run().then(() => {
    const failed = results.filter(r => !r.ok);
    console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
    process.exit(failed.length ? 1 : 0);
  }).catch(e => { console.error(e); process.exit(1); });
}
