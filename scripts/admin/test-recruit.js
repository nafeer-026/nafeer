'use strict';
/**
 * Offline tests for Google connection (OAuth state, token encryption, Gmail MIME, Calendar/Meet), the assessment
 * stage overlay, interview/assessment email templates and the recruitment routes. Run from scripts/admin/test.js.
 * Supabase (site_settings, applications, history, activity log) and Google are replaced by in-memory fakes.
 */
const assert = require('assert');
const path = require('path');
const { Readable } = require('stream');

module.exports = async function recruitTests(test, ROOT) {
  const G = require(path.join(ROOT, 'server/google'));
  const M = require(path.join(ROOT, 'server/recruit-mail'));
  const St = require(path.join(ROOT, 'server/stages'));
  const sb = require(path.join(ROOT, 'server/supabase'));
  const { routes } = require(path.join(ROOT, 'server/router'));
  const find = (m, p) => routes.find(r => r.method === m && r.re.test(p));

  /* ---------- in-memory Supabase ---------- */
  function fakeDb(apps) {
    const mem = { settings: {}, history: [], audit: [], appUpdates: [], tick: 0, constraint: true };
    const stamp = () => `2026-01-01T00:00:${String(++mem.tick).padStart(2, '0')}Z`;
    const orig = Object.assign({}, sb.db);
    const val = f => String(f || '').replace(/^eq\./, '');
    Object.assign(sb.db, {
      select: async (t, p, o) => {
        if (t === 'site_settings') { const r = mem.settings[val(p.key)]; const out = r ? { value: JSON.parse(JSON.stringify(r.value)), updated_at: r.updated_at } : null; return o && o.single ? out : (out ? [out] : []); }
        if (t === 'applications') {
          let rows = apps;
          if (p.id && p.id.startsWith('eq.')) rows = apps.filter(a => a.id === val(p.id));
          else if (p.id && p.id.startsWith('in.(')) { const ids = p.id.slice(4, -1).split(','); rows = apps.filter(a => ids.includes(a.id)); }
          if (p.assigned_to) rows = rows.filter(a => a.assigned_to === val(p.assigned_to));
          rows = JSON.parse(JSON.stringify(rows));
          return o && o.single ? rows[0] || null : rows;
        }
        return o && o.single ? null : [];
      },
      insert: async (t, rows, o) => {
        if (t === 'site_settings') { const k = rows[0].key; if (mem.settings[k] && !(o && o.upsert)) { const e = new Error('dup'); e.status = 409; throw e; } mem.settings[k] = { value: rows[0].value, updated_at: stamp() }; return []; }
        if (t === 'application_status_history') { mem.history.push(...rows); return []; }
        if (t === 'activity_log') { mem.audit.push(...rows); return []; }
        return [];
      },
      update: async (t, f, patch) => {
        if (t === 'site_settings') { const k = val(f.key); const r = mem.settings[k]; if (!r || (f.updated_at && f.updated_at !== `eq.${r.updated_at}`)) return []; mem.settings[k] = { value: patch.value, updated_at: stamp() }; return [mem.settings[k]]; }
        if (t === 'applications') {
          if (patch.status === 'assessment' && mem.constraint) { const e = new Error('new row violates check constraint "applications_status_check"'); e.status = 400; e.body = { code: '23514' }; throw e; }
          const a = apps.find(x => x.id === val(f.id)); Object.assign(a, patch); mem.appUpdates.push(patch); return [a];
        }
        return [];
      }
    });
    mem.restore = () => Object.assign(sb.db, orig);
    return mem;
  }
  const APP_ID = '11111111-2222-4333-8444-555555555555';
  const mkApp = () => ({ id: APP_ID, status: 'shortlisted', assigned_to: null, lang: 'en', position_label: 'Social Media Content Creator', applicants: { full_name: 'Sara Ali', email: 'sara@example.com' }, vacancies: { id: 'v', slug: 'social-media-content-creator', title_en: 'Social Media Content Creator', title_ar: 'صانع محتوى' } });
  function ctxFor(body, perms, params) {
    const req = Readable.from([Buffer.from(JSON.stringify(body || {}))]);
    req.headers = { 'content-type': 'application/json', host: 'www.nafeerdigital.com' };
    const set = new Set(perms);
    const audits = [];
    return { req, res: {}, params: params || { id: APP_ID }, query: {}, method: 'POST', user: { id: 'u-admin', email: 'hr@nafeerdigital.com', full_name: 'HR' }, can: k => set.has(k), audit: async (a, t, c) => { audits.push({ a, t, c }); }, audits };
  }
  /* Google fake: token endpoint, Calendar insert/get/delete, Gmail send. */
  function fakeGoogle({ tokenError } = {}) {
    const calls = [];
    const orig = global.fetch;
    global.fetch = async (url, init) => {
      init = init || {}; calls.push({ url: String(url), method: init.method || 'GET', body: init.body });
      const json = (status, o) => ({ ok: status < 300, status, json: async () => o });
      if (String(url).startsWith('https://oauth2.googleapis.com/token')) return tokenError ? json(400, { error: tokenError }) : json(200, { access_token: 'at-1', expires_in: 3600 });
      if (String(url).includes('/calendar/v3/') && init.method === 'POST') return json(200, { id: 'ev1', htmlLink: 'https://calendar.google.com/x' });
      if (String(url).includes('/calendar/v3/') && init.method === 'GET') return json(200, { id: 'ev1', hangoutLink: 'https://meet.google.com/abc-defg-hij' });
      if (String(url).includes('/calendar/v3/') && init.method === 'DELETE') return { ok: true, status: 204, json: async () => ({}) };
      if (String(url).includes('gmail.googleapis.com')) return json(200, { id: 'msg1', threadId: 't1' });
      return json(404, {});
    };
    return { calls, restore: () => { global.fetch = orig; } };
  }
  async function connect(mem) { mem.settings[G.KV_ACCOUNT] = { value: { email: 'nafeerdigital@gmail.com', refresh_token: G.encrypt('rt-secret'), scopes: G.OAUTH_SCOPES }, updated_at: 'x0' }; G._resetTokenCache(); }

  await test('Google: refresh token is AES-GCM encrypted, tamper-proof, bound to the server secret', () => {
    const box = G.encrypt('1//refresh-token');
    assert.ok(box.startsWith('v1.') && !box.includes('refresh'));
    assert.notStrictEqual(G.encrypt('1//refresh-token'), box, 'random IV');
    assert.strictEqual(G.decrypt(box), '1//refresh-token');
    const raw = Buffer.from(box.slice(3), 'base64url'); raw[raw.length - 1] ^= 1;
    assert.strictEqual(G.decrypt('v1.' + raw.toString('base64url')), null, 'tampered');
    assert.strictEqual(G.decrypt('garbage'), null); assert.strictEqual(G.decrypt(null), null);
    assert.strictEqual(G.decrypt('google-oauth-token-v1'.length && G.encrypt('x', 'other-purpose')), null, 'purpose-separated keys');
  });
  await test('Google OAuth: signed short-lived state, consent URL asks for offline Gmail send + Calendar events only', () => {
    const st = G.makeState({ u: 'user-1', n: 'nonce', r: 'https://www.nafeerdigital.com/api/admin/google/callback', e: Date.now() + 60000 });
    assert.strictEqual(G.readState(st).u, 'user-1');
    assert.strictEqual(G.readState(st, Date.now() + 120000), null, 'expired');
    const [b, sig] = st.split('.');
    const forged = Buffer.from(JSON.stringify({ u: 'attacker', n: 'nonce', e: Date.now() + 60000 })).toString('base64url');
    assert.strictEqual(G.readState(forged + '.' + sig), null, 'forged body'); assert.strictEqual(G.readState(b + '.x'), null); assert.strictEqual(G.readState(''), null);
    process.env.GOOGLE_OAUTH_CLIENT_ID = 'cid.apps.googleusercontent.com'; process.env.GOOGLE_OAUTH_CLIENT_SECRET = 'csecret';
    const u = new URL(G.authUrl({ state: st, redirect: 'https://www.nafeerdigital.com/api/admin/google/callback' }));
    assert.strictEqual(u.searchParams.get('access_type'), 'offline'); assert.strictEqual(u.searchParams.get('prompt'), 'consent');
    assert.deepStrictEqual(u.searchParams.get('scope').split(' ').filter(s => s.startsWith('https')).sort(), ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/gmail.send']);
    const host = h => G.redirectUri({ headers: { host: h } });
    assert.strictEqual(host('www.nafeerdigital.com'), 'https://www.nafeerdigital.com/api/admin/google/callback');
    assert.strictEqual(host('nafeerdigital.com'), 'https://nafeerdigital.com/api/admin/google/callback');
    assert.strictEqual(host('evil.example'), 'https://nafeerdigital.com/api/admin/google/callback', 'unknown hosts never become the redirect');
    assert.deepStrictEqual(G.redirectUris(), ['https://nafeerdigital.com/api/admin/google/callback', 'https://www.nafeerdigital.com/api/admin/google/callback']);
  });
  await test('Gmail MIME: no header injection, UTF-8 subjects, text + HTML (RTL for Arabic), links clickable', () => {
    const mime = G.buildMime({ fromName: 'NAFEER DIGITAL', fromEmail: 'nafeerdigital@gmail.com', to: 'a@b.co\r\nBcc: x@evil.co', toName: 'Sara\nBcc: y@evil.co', subject: 'دعوة\r\nBcc: z@evil.co', text: 'مرحباً\nhttps://meet.google.com/abc <b>', rtl: true });
    const head = mime.split('\r\n\r\n')[0];
    assert.ok(!/^Bcc:/mi.test(head), 'no injected header: ' + head);
    assert.ok(/^Subject: =\?UTF-8\?B\?/m.test(head));
    const parts = mime.split(/--nd_[0-9a-f]+/).filter(x => /Content-Transfer-Encoding/.test(x)).map(x => Buffer.from(x.split('\r\n\r\n')[1].replace(/\s+/g, ''), 'base64').toString('utf8'));
    assert.strictEqual(parts[0], 'مرحباً\nhttps://meet.google.com/abc <b>');
    assert.ok(/dir="rtl"/.test(parts[1]) && /<a href="https:\/\/meet\.google\.com\/abc">/.test(parts[1]) && /&lt;b&gt;/.test(parts[1]));
  });
  await test('Google: expired/revoked refresh token marks the connection "Reconnect Google"', async () => {
    const mem = fakeDb([mkApp()]); const g = fakeGoogle({ tokenError: 'invalid_grant' });
    try {
      await connect(mem);
      await assert.rejects(G.userAccessToken(), e => e instanceof G.GoogleNotConnected);
      assert.strictEqual(mem.settings[G.KV_ACCOUNT].value.revoked, true);
      const s = await G.connectionStatus();
      assert.strictEqual(s.connected, false); assert.strictEqual(s.needs_reconnect, true); assert.ok(!JSON.stringify(s).includes('v1.'), 'status never exposes the token');
    } finally { g.restore(); mem.restore(); }
  });
  await test('Templates: EN/AR defaults carry the placeholders; times rendered in Malaysia time by default', () => {
    for (const k of M.TEMPLATE_KEYS) {
      const t = M.DEFAULTS[k]; assert.ok(/\{name\}/.test(t.body) && /\{position\}/.test(t.subject + t.body), k);
      if (k.startsWith('interview')) for (const p of ['{date}', '{time}', '{duration}', '{meet_link}']) assert.ok(t.body.includes(p), k + ' ' + p);
      else if (k.startsWith('assessment')) for (const p of ['{type}', '{task}', '{deadline}']) assert.ok(t.body.includes(p), k + ' ' + p);
    }
    assert.strictEqual(M.DEFAULT_TZ, 'Asia/Kuala_Lumpur');
    const at = M.zonedToUtc('2026-12-22', '10:30', 'Asia/Kuala_Lumpur');
    assert.strictEqual(M.isoUtc(at), '2026-12-22T02:30:00Z');
    assert.strictEqual(M.isoUtc(M.zonedToUtc('2026-07-01', '09:00', 'Europe/London')), '2026-07-01T08:00:00Z', 'DST');
    assert.strictEqual(M.localIso('2026-12-22', '23:45', 30), '2026-12-23T00:15:00');
    const t = M.formatTime(at, 'Asia/Kuala_Lumpur', 'en'); assert.ok(/10:30/.test(t) && /Malaysia time/.test(t) && /GMT\+8/.test(t), t);
    assert.ok(/بتوقيت ماليزيا/.test(M.formatTime(at, 'Asia/Kuala_Lumpur', 'ar')));
    assert.ok(/22 December 2026/.test(M.formatDate(at, 'Asia/Kuala_Lumpur', 'en')));
    assert.strictEqual(M.render('Hi {name} {meet_link} {unknown}', { name: 'Sara' }), 'Hi Sara {meet_link} {unknown}');
  });
  await test('Assessment stage: kept as an overlay until migration 0007, then written to the table', async () => {
    const app = mkApp(); const mem = fakeDb([app]);
    try {
      const r = await St.setStatus(app, 'assessment', 'u1');
      assert.deepStrictEqual([r.from, r.to, r.stored], ['shortlisted', 'assessment', 'overlay']);
      const ov = await St.overlays();
      assert.strictEqual(St.effective(app, ov), 'assessment');
      assert.strictEqual(St.applyOverlay([app], ov)[0].status, 'assessment');
      assert.deepStrictEqual(await St.adjustCounts({ shortlisted: 3, new: 1 }), { shortlisted: 2, new: 1, assessment: 1 });
      assert.strictEqual(mem.history.slice(-1)[0].to_status, 'assessment', 'history records the stage');
      const r2 = await St.setStatus(app, 'interview', 'u1');
      assert.strictEqual(r2.from, 'assessment'); assert.strictEqual(app.status, 'interview');
      assert.ok(!(await St.overlays())[APP_ID], 'overlay dropped once the table moves on');
      mem.constraint = false; // migration 0007 applied
      const r3 = await St.setStatus(app, 'assessment', 'u1'); assert.strictEqual(r3.stored, 'table'); assert.strictEqual(app.status, 'assessment');
      assert.ok(St.STATUSES.includes('assessment'));
    } finally { mem.restore(); }
  });
  await test('Recruitment routes: signed-in + permission, sends need recruitment.interview, callback is the only public one', () => {
    for (const [m, p] of [['GET', '/api/admin/recruitment/upcoming'], ['GET', `/api/admin/applications/${APP_ID}/recruitment`], ['POST', `/api/admin/applications/${APP_ID}/interviews`], ['POST', `/api/admin/applications/${APP_ID}/interviews/draft`], ['PATCH', `/api/admin/interviews/${APP_ID}`], ['POST', `/api/admin/interviews/${APP_ID}/cancel`], ['POST', `/api/admin/applications/${APP_ID}/assessments`], ['POST', `/api/admin/applications/${APP_ID}/assessments/draft`], ['PATCH', `/api/admin/assessments/${APP_ID}`], ['GET', '/api/admin/email-templates'], ['PUT', '/api/admin/email-templates'], ['GET', '/api/admin/google/status'], ['GET', '/api/admin/google/connect'], ['POST', '/api/admin/google/disconnect'], ['GET', `/api/admin/applications/${APP_ID}/file/cv`]]) {
      const r = find(m, p); assert.ok(r, 'missing ' + m + ' ' + p); assert.ok(r.opts.auth && r.opts.perm.length, m + ' ' + p);
    }
    for (const p of ['/interviews', '/assessments']) assert.deepStrictEqual(find('POST', `/api/admin/applications/${APP_ID}${p}`).opts.perm, ['recruitment.interview']);
    assert.deepStrictEqual(find('GET', '/api/admin/google/connect').opts.perm, ['settings.edit']);
    assert.deepStrictEqual(find('POST', '/api/admin/google/disconnect').opts.perm, ['settings.edit']);
    const cb = find('GET', '/api/admin/google/callback'); assert.ok(cb && !cb.opts.auth && cb.opts.oauthCallback);
    assert.ok(find('GET', '/api/admin/seo').opts.perm.includes('seo.view') && find('GET', '/api/admin/insights/search-console').opts.perm.includes('seo.view'));
  });
  await test('Google callback: bad state, missing nonce cookie or denied consent never connect', async () => {
    const cb = find('GET', '/api/admin/google/callback');
    const run = async (query, cookieHeader) => cb.handler({ req: { headers: { cookie: cookieHeader || '' } }, query, res: {} });
    let r = await run({ state: 'nope', code: 'c' });
    assert.strictEqual(r.status, 302); assert.ok(/google_error=state/.test(r.headers.Location) && /#set-integrations$/.test(r.headers.Location));
    const st = G.makeState({ u: 'u1', n: 'nonce-123', r: 'https://x/cb', e: Date.now() + 60000 });
    r = await run({ state: st, code: 'c' }); assert.ok(/google_error=session/.test(r.headers.Location), 'no nonce cookie');
    r = await run({ state: st, code: 'c' }, 'nd_goauth=other-12345'); assert.ok(/google_error=session/.test(r.headers.Location), 'wrong nonce');
    r = await run({ state: st, error: 'access_denied' }, 'nd_goauth=nonce-123'); assert.ok(/google_error=denied/.test(r.headers.Location));
    assert.ok(/Max-Age=0/i.test(r.headers['Set-Cookie']), 'nonce cookie cleared');
  });
  await test('Interview: Meet event + editable email sent through Gmail, status Interview, audited; cancel deletes the event', async () => {
    const app = mkApp(); const mem = fakeDb([app]); const g = fakeGoogle();
    const H = p => find('POST', p).handler;
    try {
      const perms = ['applications.view', 'recruitment.interview'];
      await assert.rejects(H(`/api/admin/applications/${APP_ID}/interviews`)(ctxFor({ date: '2099-01-05', time: '10:00', subject: 's', body: '{meet_link}' }, perms)), e => e.status === 409 && e.extra && e.extra.google === 'not_connected', 'needs Google first');
      await connect(mem);
      const d = await H(`/api/admin/applications/${APP_ID}/interviews/draft`)(ctxFor({ date: '2099-01-05', time: '10:00', duration: 45 }, perms));
      assert.ok(/Sara Ali/.test(d.body) && /45 minutes/.test(d.body) && /\{meet_link\}/.test(d.body) && /Malaysia time/.test(d.body) && /Social Media Content Creator/.test(d.subject));
      await assert.rejects(H(`/api/admin/applications/${APP_ID}/interviews`)(ctxFor({ date: '2099-01-05', time: '10:00', subject: d.subject, body: 'no link' }, perms)), e => e.status === 400, 'link placeholder required');
      await assert.rejects(H(`/api/admin/applications/${APP_ID}/interviews`)(ctxFor({ date: '2020-01-05', time: '10:00', subject: d.subject, body: d.body }, perms)), e => e.status === 400, 'past');
      const c = ctxFor({ date: '2099-01-05', time: '10:00', duration: 45, subject: d.subject, body: d.body + '\nEdited by HR' }, perms);
      const r = await H(`/api/admin/applications/${APP_ID}/interviews`)(c);
      assert.strictEqual(r.interview.meet_link, 'https://meet.google.com/abc-defg-hij'); assert.strictEqual(r.interview.start_utc, '2099-01-05T02:00:00Z');
      const ev = JSON.parse(g.calls.find(x => x.url.includes('calendar') && x.method === 'POST').body);
      assert.deepStrictEqual([ev.start.dateTime, ev.end.dateTime, ev.start.timeZone], ['2099-01-05T10:00:00', '2099-01-05T10:45:00', 'Asia/Kuala_Lumpur']);
      assert.ok(ev.conferenceData.createRequest.conferenceSolutionKey.type === 'hangoutsMeet');
      const raw = JSON.parse(g.calls.find(x => x.url.includes('gmail')).body).raw;
      const mime = Buffer.from(raw, 'base64url').toString('utf8');
      assert.ok(/To: "Sara Ali" <sara@example.com>/.test(mime) && /From: "NAFEER DIGITAL" <nafeerdigital@gmail.com>/.test(mime));
      assert.ok(r.interview.email.body.includes('https://meet.google.com/abc-defg-hij') && r.interview.email.body.includes('Edited by HR'));
      assert.strictEqual(app.status, 'interview');
      assert.deepStrictEqual(c.audits.map(x => x.a), ['interview.schedule', 'email.send', 'application.status']);
      assert.ok(!JSON.stringify(c.audits).includes('rt-secret'));
      const iid = r.interview.id;
      const up = await find('PATCH', `/api/admin/interviews/${iid}`).handler(Object.assign(ctxFor({ status: 'completed', notes: 'Strong portfolio' }, perms, { iid }), { method: 'PATCH' }));
      assert.strictEqual(up.interview.status, 'completed');
      const list = await find('GET', '/api/admin/recruitment/upcoming').handler(ctxFor({}, perms));
      assert.strictEqual(list.interviews.length, 0, 'completed interviews leave the upcoming list');
      const cancel = await H(`/api/admin/interviews/${iid}/cancel`)(ctxFor({}, perms, { iid }));
      assert.strictEqual(cancel.interview.status, 'cancelled'); assert.ok(g.calls.some(x => x.method === 'DELETE' && x.url.includes('/events/ev1')));
      // someone who only sees assigned applications cannot reach this one
      await assert.rejects(H(`/api/admin/applications/${APP_ID}/interviews/draft`)(ctxFor({ date: '2099-01-05', time: '10:00' }, ['applications.view_assigned', 'recruitment.interview'])), e => e.status === 404);
    } finally { g.restore(); mem.restore(); }
  });
  await test('Assessment: typed task + deadline emailed (Arabic for Arabic applicants), stage Assessment, audited', async () => {
    const app = Object.assign(mkApp(), { lang: 'ar' }); const mem = fakeDb([app]); const g = fakeGoogle();
    try {
      await connect(mem);
      const perms = ['applications.view', 'recruitment.interview'];
      const H = p => find('POST', p).handler;
      const body = { type: 'social_post', task: 'Create one Instagram post about our services.', deadline_date: '2099-02-01', deadline_time: '18:00' };
      const d = await H(`/api/admin/applications/${APP_ID}/assessments/draft`)(ctxFor(body, perms));
      assert.strictEqual(d.lang, 'ar'); assert.ok(/منشور على وسائل التواصل/.test(d.body) && /صانع محتوى/.test(d.body) && /Instagram/.test(d.body));
      const c = ctxFor(Object.assign({}, body, { subject: d.subject, body: d.body }), perms);
      const r = await H(`/api/admin/applications/${APP_ID}/assessments`)(c);
      assert.strictEqual(r.assessment.deadline_utc, '2099-02-01T10:00:00Z'); assert.strictEqual(r.assessment.type_label, 'Social media post');
      const mime = Buffer.from(JSON.parse(g.calls.find(x => x.url.includes('gmail')).body).raw, 'base64url').toString();
      const html = Buffer.from(mime.split('text/html; charset="UTF-8"')[1].split('\r\n\r\n')[1].split('--nd_')[0].replace(/\s+/g, ''), 'base64').toString();
      assert.ok(/dir="rtl"/.test(html), 'Arabic email is right-to-left');
      assert.deepStrictEqual(c.audits.map(x => x.a), ['email.send', 'application.status']);
      assert.strictEqual(St.effective(app, await St.overlays()), 'assessment');
      await assert.rejects(H(`/api/admin/applications/${APP_ID}/assessments`)(ctxFor(Object.assign({}, body, { type: 'dance' }), perms)), e => e.status === 400);
    } finally { g.restore(); mem.restore(); }
  });
  await test('Email templates: saved per language, defaults restored when emptied, interview text must keep {meet_link}', async () => {
    const mem = fakeDb([]);
    try {
      const put = find('PUT', '/api/admin/email-templates').handler; const get = find('GET', '/api/admin/email-templates').handler;
      const perms = ['settings.edit'];
      const t = (await get(ctxFor({}, perms))).templates;
      assert.ok(!t.interview_en.customised);
      t.interview_en.subject = 'Your interview, {name}';
      const c = Object.assign(ctxFor({ templates: t }, perms), { method: 'PUT' });
      const saved = (await put(c)).templates;
      assert.strictEqual(saved.interview_en.subject, 'Your interview, {name}'); assert.ok(saved.interview_en.customised); assert.ok(!saved.interview_ar.customised, 'unchanged defaults are not frozen');
      assert.strictEqual(c.audits[0].a, 'settings.update');
      t.interview_ar.body = 'بدون رابط';
      await assert.rejects(put(Object.assign(ctxFor({ templates: t }, perms), { method: 'PUT' })), e => e.status === 400);
    } finally { mem.restore(); }
  });
  await test('Starter roles and new permissions are insert-only', async () => {
    const P = require(path.join(ROOT, 'scripts/admin/ensure-permissions'));
    const inserted = []; const fake = {
      select: async (t, p) => t === 'permissions' ? [{ key: 'achievements.view' }, { key: 'achievements.manage' }, { key: 'analytics.view' }]
        : t === 'roles' ? (/Co-Founder/.test(p.name) ? [{ id: 'r1', name: 'Co-Founder' }, { id: 'r2', name: 'HR Manager' }] : [{ name: 'Analytics Viewer' }]) : [],
      insert: async (t, rows) => { inserted.push({ t, rows }); return t === 'roles' ? [{ id: 'new-' + rows[0].name }] : []; }
    };
    const r = await P.ensurePermissions({ log: () => {}, db: fake });
    assert.deepStrictEqual(r.created, ['recruitment.interview', 'seo.view', 'leads.view', 'leads.manage']);
    assert.deepStrictEqual(r.roles, ['Applications Viewer', 'Interviewer', 'Leads Manager'], 'existing starter roles are left alone');
    const grants = inserted.filter(x => x.t === 'role_permissions').flatMap(x => x.rows.map(y => y.role_id + ':' + y.permission_key));
    assert.ok(grants.includes('r1:recruitment.interview') && grants.includes('r2:recruitment.interview') && grants.includes('new-Interviewer:recruitment.interview'));
    assert.ok(grants.includes('r1:leads.manage') && !grants.includes('r2:leads.view') && grants.includes('new-Leads Manager:leads.manage'), 'leads: Co-Founder + Leads Manager, not HR');
    assert.ok(inserted.filter(x => x.t === 'roles').every(x => x.rows[0].is_system === false));
    const mig = require('fs').readFileSync(path.join(ROOT, 'supabase/migrations/0007_assessment_stage.sql'), 'utf8');
    assert.ok(/'assessment'/.test(mig) && /_application_stages/.test(mig) && /recruitment\.interview/.test(mig) && /on conflict/.test(mig));
  });
  await test('Admin UI: assessment stage everywhere, files inline/downloaded without new tabs, Google gate, vacancy switch', () => {
    const fs = require('fs'); const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
    const rec = read('admin/assets/recruit.js'); const sys = read('admin/assets/system.js'); const auth = read('admin/assets/auth.js');
    for (const src of [rec, sys, auth]) assert.ok(/'shortlisted', 'assessment', 'interview'/.test(src), 'assessment listed in status order');
    assert.ok(!/window\.open\(/.test(rec), 'no new windows for documents');
    assert.ok(/\/file\/' \+ kind/.test(rec) && /createObjectURL/.test(rec) && /download: f\.name/.test(rec) && /'iframe'/.test(rec));
    assert.ok(/Connect Google first/.test(rec) && /Reconnect Google/.test(rec) && /Join Meet/.test(rec) && /Invite to interview/.test(rec) && /Send assessment/.test(rec));
    assert.ok(/role: 'switch'/.test(rec) && /seatsEditor/.test(rec), 'Open/Closed switch and inline seats');
    assert.ok(/\/api\/admin\/google\/connect/.test(sys) && /\/api\/admin\/email-templates/.test(sys) && /set-integrations/.test(sys));
    assert.ok(/window\.print\(\)/.test(sys) && /text\/csv/.test(sys) && /@media print/.test(read('admin/assets/admin.css')) && /\.b-assessment/.test(read('admin/assets/admin.css')));
    assert.ok(/A\.accessSummary/.test(sys) && /Analytics Viewer/.test(sys));
    const core = read('admin/assets/core.js'); assert.ok(/key: 'seo', label: 'SEO', perms: \['seo\.edit', 'seo\.view'\]/.test(core));
    const car = read('assets/js/careers.js');
    assert.ok(/f\.hidden = true/.test(car) && /Applications closed/.test(car) && /التقديم مغلق/.test(car), 'closed vacancy hides the form with an EN/AR notice');
  });
};
