'use strict';
/**
 * Offline tests for leads (public POST /api/lead + admin routes), the automatic "application received" email
 * (including the /api/apply wiring) and the rejection / acceptance emails. Run from scripts/admin/test.js.
 * Supabase and Google are replaced by in-memory fakes.
 */
const assert = require('assert');
const path = require('path');
const { Readable } = require('stream');

module.exports = async function leadTests(test, ROOT) {
  const sb = require(path.join(ROOT, 'server/supabase'));
  const G = require(path.join(ROOT, 'server/google'));
  const L = require(path.join(ROOT, 'server/routes/leads'));
  const AM = require(path.join(ROOT, 'server/applicant-mail'));
  const St = require(path.join(ROOT, 'server/stages'));
  const { routes } = require(path.join(ROOT, 'server/router'));
  const find = (m, p) => routes.find(r => r.method === m && r.re.test(p));
  const LEAD_ID = '22222222-3333-4444-8555-666666666666';
  const APP_ID = '11111111-2222-4333-8444-555555555555';
  const STAFF_ID = '33333333-4444-4555-8666-777777777777';

  /* ---------------- in-memory Supabase ---------------- */
  function fakeDb({ apps = [], vacancies = [], leadsTable = false } = {}) {
    const mem = { settings: {}, history: [], audit: [], rate: [], tick: 0, leads: [], applicants: [], appInserts: [], appUpdates: [], uploads: [], constraint: true };
    const stamp = () => `2026-01-01T00:00:${String(++mem.tick).padStart(2, '0')}Z`;
    const orig = Object.assign({}, sb.db); const origSt = Object.assign({}, sb.storage);
    const val = f => String(f || '').replace(/^eq\./, '');
    Object.assign(sb.db, {
      select: async (t, p, o) => {
        const one = rows => (o && o.single ? rows[0] || null : rows);
        if (t === 'site_settings') { const r = mem.settings[val(p.key)]; const out = r ? { value: JSON.parse(JSON.stringify(r.value)), updated_at: r.updated_at } : null; return o && o.single ? out : (out ? [out] : []); }
        if (t === 'leads') { if (!leadsTable) { const e = new Error('relation "public.leads" does not exist'); e.status = 404; throw e; } return one(p.id ? mem.leads.filter(x => x.id === val(p.id)) : mem.leads.slice()); }
        if (t === 'admin_users') { const users = [{ id: STAFF_ID, email: 'sales@nafeerdigital.com', full_name: 'Sales Lead', status: 'active' }, { id: 'u-admin', email: 'cofounder@nafeerdigital.com', full_name: 'Co Founder', status: 'active' }]; return one(p.id ? users.filter(u => u.id === val(p.id)) : users); }
        if (t === 'vacancies') return one(vacancies.filter(x => !p.slug || x.slug === val(p.slug)));
        if (t === 'applications') {
          let rows = apps;
          if (p.id && p.id.startsWith('eq.')) rows = apps.filter(a => a.id === val(p.id));
          return one(JSON.parse(JSON.stringify(rows)));
        }
        return one([]);
      },
      count: async (t) => (t === 'rate_events' ? 0 : 0),
      insert: async (t, rows, o) => {
        if (t === 'site_settings') { const k = rows[0].key; if (mem.settings[k] && !(o && o.upsert)) { const e = new Error('dup'); e.status = 409; throw e; } mem.settings[k] = { value: rows[0].value, updated_at: stamp() }; return []; }
        if (t === 'activity_log') { mem.audit.push(...rows); return []; }
        if (t === 'rate_events') { mem.rate.push(...rows); return []; }
        if (t === 'leads') { mem.leads.push(...JSON.parse(JSON.stringify(rows))); return []; }
        if (t === 'applicants') { const r = rows.map((x, i) => Object.assign({ id: 'ap-' + (mem.applicants.length + i + 1) }, x)); mem.applicants.push(...r); return r; }
        if (t === 'applications') { mem.appInserts.push(...rows); rows.forEach(r => apps.push(Object.assign({}, r))); return []; }
        if (t === 'application_status_history') { mem.history.push(...rows); return []; }
        return [];
      },
      update: async (t, f, patch) => {
        if (t === 'site_settings') { const k = val(f.key); const r = mem.settings[k]; if (!r || (f.updated_at && f.updated_at !== `eq.${r.updated_at}`)) return []; mem.settings[k] = { value: patch.value, updated_at: stamp() }; return [mem.settings[k]]; }
        if (t === 'applications') {
          if (patch.status === 'assessment' && mem.constraint) { const e = new Error('check constraint'); e.body = { code: '23514' }; throw e; }
          mem.appUpdates.push(Object.assign({ id: val(f.id) }, patch)); const a = apps.find(x => x.id === val(f.id)); if (a) Object.assign(a, patch); return a ? [a] : [];
        }
        if (t === 'leads') { const x = mem.leads.find(r => r.id === val(f.id)); if (!x || (f.updated_at && f.updated_at !== `eq.${x.updated_at}`)) return []; Object.assign(x, patch); return [JSON.parse(JSON.stringify(x))]; }
        return [];
      },
      remove: async (t, f) => { if (t === 'leads') mem.leads = mem.leads.filter(x => x.id !== val(f.id)); return []; }
    });
    Object.assign(sb.storage, { upload: async (b, p) => { mem.uploads.push(p); }, remove: async () => {} });
    L._resetStorageMode();
    mem.restore = () => { Object.assign(sb.db, orig); Object.assign(sb.storage, origSt); L._resetStorageMode(); };
    return mem;
  }
  function jsonReq(body, headers) {
    const req = Readable.from([Buffer.from(JSON.stringify(body || {}))]);
    req.headers = Object.assign({ 'content-type': 'application/json', host: 'www.nafeerdigital.com', origin: 'https://www.nafeerdigital.com', 'x-forwarded-for': '203.0.113.9' }, headers || {});
    return req;
  }
  function ctxFor(body, perms, params, method) {
    const set = new Set(perms || []); const audits = [];
    return { req: jsonReq(body), res: { setHeader() {} }, params: params || {}, query: {}, method: method || 'POST', user: { id: 'u-admin', email: 'cofounder@nafeerdigital.com', full_name: 'Co Founder' },
      can: k => set.has(k), audit: async (a, t, c) => { audits.push({ a, t, c }); }, audits };
  }
  function publicCtx(body) { const audits = []; return { req: jsonReq(body), res: { setHeader() {} }, params: {}, query: {}, method: 'POST', audit: async (a, t, c) => { audits.push({ a, t, c }); }, audits }; }
  function fakeGoogle({ gmailFail } = {}) {
    const calls = []; const orig = global.fetch;
    global.fetch = async (url, init) => {
      init = init || {}; calls.push({ url: String(url), method: init.method || 'GET', body: init.body });
      const json = (status, o) => ({ ok: status < 300, status, json: async () => o });
      if (String(url).startsWith('https://oauth2.googleapis.com/token')) return json(200, { access_token: 'at-1', expires_in: 3600 });
      if (String(url).includes('gmail.googleapis.com')) return gmailFail ? json(500, { error: { message: 'Backend Error' } }) : json(200, { id: 'msg1', threadId: 't1' });
      return json(404, {});
    };
    return { calls, restore: () => { global.fetch = orig; } };
  }
  function connect(mem) { mem.settings[G.KV_ACCOUNT] = { value: { email: 'nafeerdigital@gmail.com', refresh_token: G.encrypt('rt-secret'), scopes: G.OAUTH_SCOPES }, updated_at: 'x0' }; G._resetTokenCache(); }
  const mimeOf = g => Buffer.from(JSON.parse(g.calls.filter(x => x.url.includes('gmail')).slice(-1)[0].body).raw, 'base64url').toString('utf8');
  const textOf = mime => Buffer.from(mime.split('text/plain; charset="UTF-8"')[1].split('\r\n\r\n')[1].split('--nd_')[0].replace(/\s+/g, ''), 'base64').toString('utf8');

  /* ---------------- leads: validation ---------------- */
  await test('Lead endpoint validation: name, email or WhatsApp, message length, URLs, UTM, bilingual errors', () => {
    const P = b => L.parseLead(Object.assign({ name: 'Aisha Rahman', email: 'aisha@example.com', message: 'We need a new website and SEO.' }, b));
    const bad = (b, field, re) => assert.throws(() => P(b), e => e.status === 400 && e.extra && e.extra.field === field && (!re || re.test(e.message)), JSON.stringify(b));
    bad({ name: '' }, 'name'); bad({ name: 'x'.repeat(121) }, 'name');
    bad({ email: 'not-an-email' }, 'email'); bad({ email: '', phone: '' }, 'email', /email address or WhatsApp/);
    bad({ email: '', phone: 'call me' }, 'phone');
    bad({ message: 'short' }, 'message'); bad({ message: 'x'.repeat(5001) }, 'message');
    bad({ message: 'short', lang: 'ar' }, 'message', /رسالة/);
    const ok = P({ email: 'Aisha@Example.COM ', phone: '+٦٠ ١١-٢٣٤٥ ٦٧٨٩', company: ' Tako ', service: 'SEO', budget: 'RM 5,000', lang: 'ar', method: 'whatsapp', form: 'contact-enquiry',
      page: 'https://www.nafeerdigital.com/ar/contact/?utm_source=ig', referrer: 'javascript:alert(1)', utm: { utm_source: 'instagram', utm_medium: 'social', evil: 'x' }, utm_campaign: 'launch' });
    assert.strictEqual(ok.email, 'aisha@example.com'); assert.strictEqual(ok.phone, '+60 11-2345 6789'); assert.strictEqual(ok.company, 'Tako');
    assert.deepStrictEqual(ok.utm, { utm_source: 'instagram', utm_medium: 'social', utm_campaign: 'launch' });
    assert.strictEqual(ok.referrer, null, 'javascript: URLs are dropped'); assert.ok(ok.page_url.startsWith('https://www.nafeerdigital.com/ar/contact/'));
    assert.deepStrictEqual([ok.lang, ok.method, ok.form, ok.budget], ['ar', 'whatsapp', 'contact-enquiry', 'RM 5,000']);
    assert.strictEqual(P({ email: '', phone: '+60 12 345 6789' }).email, null, 'WhatsApp number alone is enough');
    assert.strictEqual(P({ phone: 'office: 03-1234 5678 ext 2' }).phone, 'office: 03-1234 5678 ext 2', 'odd phone kept when there is an email');
    assert.strictEqual(P({ method: 'sms', form: '<x>' }).method, 'form'); assert.strictEqual(P({ form: '<x>' }).form, null);
    assert.strictEqual(P({ message: 'Hello\u0000 there, need ads' }).message, 'Hello there, need ads', 'control characters stripped');
  });

  await test('POST /api/lead: public with Origin check only, honeypot stores nothing, rate-limited, saved as New (settings fallback)', async () => {
    const r = find('POST', '/api/lead'); assert.ok(r && !r.opts.auth && !r.opts.csrf, 'public route');
    assert.ok(find('POST', '/api/lead/'), 'trailing slash (site uses /api/lead/)');
    const mem = fakeDb();
    try {
      const spam = publicCtx({ name: 'Bot', email: 'bot@example.com', message: 'Buy cheap followers now!!!', website: 'http://spam.example' });
      const s = await r.handler(spam);
      assert.ok(s.ok && !s.__status, 'pretends success'); assert.strictEqual(mem.leads.length, 0); assert.ok(!mem.settings[L.KEY], 'nothing stored');
      assert.strictEqual(mem.rate.length, 0, 'honeypot answered before rate limiting'); assert.deepStrictEqual(spam.audits.map(a => a.a), ['lead.spam_blocked']);
      await assert.rejects(r.handler(publicCtx({ name: 'A', email: 'bad', message: 'Hello there friend' })), e => e.status === 400);
      const c = publicCtx({ name: 'Aisha', email: 'aisha@example.com', phone: '+60 12 345 6789', service: 'Website Design', message: 'Please send a quote for a website.', lang: 'en', form: 'home-enquiry', method: 'whatsapp', page: 'https://www.nafeerdigital.com/?utm_source=google', utm: { utm_source: 'google', utm_medium: 'cpc' } });
      const out = await r.handler(c);
      assert.strictEqual(out.__status, 201); assert.ok(out.body.ok && !out.body.id, 'no internal id returned');
      const saved = mem.settings[L.KEY].value.items;
      assert.strictEqual(saved.length, 1); assert.strictEqual(saved[0].status, 'new'); assert.strictEqual(saved[0].utm.utm_medium, 'cpc');
      assert.ok(saved[0].ip_hash && !JSON.stringify(saved[0]).includes('203.0.113.9'), 'IP stored only as a hash');
      assert.strictEqual(saved[0].timeline[0].kind, 'created');
      assert.deepStrictEqual(mem.rate.map(x => x.bucket), ['lead_ip', 'lead_ip', 'lead_contact'], 'the invalid attempt counted against the IP too');
      assert.deepStrictEqual(c.audits.map(a => a.a), ['lead.created']);
      // rate limit reached -> 429 in the visitor's language
      const origCount = sb.db.count; sb.db.count = async () => 99;
      try { await assert.rejects(r.handler(publicCtx({ name: 'Ali', email: 'ali@example.com', message: 'مرحبا، أريد عرض سعر', lang: 'ar' })), e => e.status === 429 && /رسائل كثيرة/.test(e.message)); }
      finally { sb.db.count = origCount; }
    } finally { mem.restore(); }
  });

  await test('Lead admin routes: signed-in + leads.view / leads.manage; export and staff registered before :id', () => {
    const view = [['GET', '/api/admin/leads'], ['GET', '/api/admin/leads/export'], ['GET', '/api/admin/leads/staff'], ['GET', `/api/admin/leads/${LEAD_ID}`]];
    const manage = [['PATCH', `/api/admin/leads/${LEAD_ID}`], ['POST', `/api/admin/leads/${LEAD_ID}/notes`], ['DELETE', `/api/admin/leads/${LEAD_ID}`]];
    for (const [m, p] of view) { const r = find(m, p); assert.ok(r && r.opts.auth, m + ' ' + p); assert.deepStrictEqual(r.opts.perm, ['leads.view', 'leads.manage'], p); }
    for (const [m, p] of manage) { const r = find(m, p); assert.ok(r && r.opts.auth, m + ' ' + p); assert.deepStrictEqual(r.opts.perm, ['leads.manage'], p); }
    assert.ok(/export/.test(find('GET', '/api/admin/leads/export').re.source), 'export is not swallowed by /:id');
    assert.ok(/staff/.test(find('GET', '/api/admin/leads/staff').re.source));
  });

  await test('Leads: list/filter/counts, status + assignment + notes on the timeline (audited), CSV safe, delete; table mode too', async () => {
    for (const leadsTable of [false, true]) {
      const mem = fakeDb({ leadsTable });
      try {
        const post = find('POST', '/api/lead').handler;
        await post(publicCtx({ name: 'Aisha', email: 'aisha@example.com', phone: '+60 12 345 6789', service: 'SEO', message: '=HYPERLINK("http://evil") please call me', lang: 'en' }));
        await post(publicCtx({ name: 'سارة', email: 'sara@example.com', service: 'Website Design', message: 'أريد موقعاً إلكترونياً لشركتي', lang: 'ar' }));
        const perms = ['leads.view', 'leads.manage'];
        const list = q => find('GET', '/api/admin/leads').handler(Object.assign(ctxFor({}, perms, {}, 'GET'), { query: q || {} }));
        let r = await list();
        assert.strictEqual(r.total, 2); assert.deepStrictEqual(r.counts, { new: 2, contacted: 0, qualified: 0, won: 0, lost: 0 });
        assert.deepStrictEqual(r.services, ['SEO', 'Website Design']); assert.strictEqual(r.storage, leadsTable ? 'table' : 'settings');
        const aisha = r.items.find(x => x.name === 'Aisha');
        assert.strictEqual(aisha.whatsapp, 'https://wa.me/60123456789');
        assert.strictEqual((await list({ service: 'SEO' })).total, 1); assert.strictEqual((await list({ q: 'سارة' })).total, 1); assert.strictEqual((await list({ q: 'nobody' })).total, 0);
        await assert.rejects(list({ status: 'pending' }), e => e.status === 400);
        const id = aisha.id;
        const patch = body => { const c = ctxFor(body, perms, { id }, 'PATCH'); return find('PATCH', `/api/admin/leads/${id}`).handler(c).then(out => ({ out, c })); };
        let { out, c } = await patch({ status: 'contacted', assigned_to: STAFF_ID });
        assert.strictEqual(out.lead.status, 'contacted'); assert.strictEqual(out.lead.assigned_to, STAFF_ID); assert.ok(!('ip_hash' in out.lead) || out.lead.ip_hash === undefined);
        assert.deepStrictEqual(c.audits.map(a => a.a), ['lead.status', 'lead.assign']);
        await assert.rejects(patch({ status: 'won', assigned_to: '99999999-9999-4999-8999-999999999999' }), e => e.status === 400, 'unknown staff');
        await assert.rejects(patch({}), e => e.status === 400);
        const n = ctxFor({ body: 'Called, sending a quote on Monday.' }, perms, { id });
        await find('POST', `/api/admin/leads/${id}/notes`).handler(n);
        assert.deepStrictEqual(n.audits.map(a => a.a), ['lead.note']);
        const d = await find('GET', `/api/admin/leads/${id}`).handler(ctxFor({}, perms, { id }, 'GET'));
        assert.deepStrictEqual(d.lead.timeline.map(t => t.kind), ['created', 'status', 'assign', 'note']);
        assert.strictEqual(d.lead.assigned_name, 'Sales Lead'); assert.strictEqual(d.lead.ip_hash, undefined, 'IP hash not sent to the browser');
        assert.strictEqual((await list({ status: 'new' })).total, 1); assert.strictEqual((await list({ assigned: 'none' })).total, 1);
        const ex = ctxFor({}, perms, {}, 'GET');
        const csv = await find('GET', '/api/admin/leads/export').handler(ex);
        assert.ok(csv.__raw && /text\/csv/.test(csv.headers['Content-Type']));
        assert.ok(csv.body.includes(`"'=HYPERLINK(""http://evil"") please call me"`), 'formula neutralised');
        assert.ok(/Sales Lead/.test(csv.body) && /Called, sending a quote/.test(csv.body) && /utm_source/.test(csv.body));
        assert.deepStrictEqual(ex.audits.map(a => a.a), ['lead.export']);
        const counts = await L.leadCounts(); assert.deepStrictEqual([counts.total, counts.new, counts.last_7d], [2, 1, 2]);
        const del = ctxFor({}, perms, { id }, 'DELETE');
        await find('DELETE', `/api/admin/leads/${id}`).handler(del);
        assert.strictEqual((await list()).total, 1); assert.deepStrictEqual(del.audits.map(a => a.a), ['lead.delete']);
        await assert.rejects(find('GET', `/api/admin/leads/${id}`).handler(ctxFor({}, perms, { id }, 'GET')), e => e.status === 404);
      } finally { mem.restore(); }
    }
  });

  await test('Leads: dashboard card + permissions (Co-Founder, Leads Manager starter role, migration 0008)', () => {
    const fs = require('fs'); const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
    const P = require(path.join(ROOT, 'scripts/admin/ensure-permissions'));
    assert.ok(P.PERMISSIONS.some(p => p.key === 'leads.view') && P.PERMISSIONS.some(p => p.key === 'leads.manage'));
    assert.ok(P.DEFAULT_GRANTS['Co-Founder'].includes('leads.view') && P.DEFAULT_GRANTS['Co-Founder'].includes('leads.manage'));
    assert.deepStrictEqual(P.STARTER_ROLES.find(r => r.name === 'Leads Manager').permissions, ['dashboard.view', 'leads.view', 'leads.manage']);
    const mig = read('supabase/migrations/0008_leads.sql');
    assert.ok(/create table if not exists public\.leads/.test(mig) && /'_leads'/.test(mig) && /leads\.manage/.test(mig) && /enable row level security/.test(mig) && /'new','contacted','qualified','won','lost'/.test(mig));
    assert.ok(/leadCounts/.test(read('server/routes/insights.js')));
    const auth = read('admin/assets/auth.js'); assert.ok(/New leads/.test(auth) && /refreshLeadBadge/.test(auth));
    const core = read('admin/assets/core.js'); assert.ok(/key: 'leads', label: 'Leads', perms: \['leads\.view', 'leads\.manage'\]/.test(core) && /nav-count/.test(core));
    const ui = read('admin/assets/leads.js');
    for (const s of ['wa.me', 'mailto:', '/api/admin/leads/export', "'new', 'contacted', 'qualified', 'won', 'lost'", 'Add note', 'Assigned to']) assert.ok(ui.includes(s) || (s === 'wa.me' && /whatsapp/.test(ui)), 'leads UI: ' + s);
    assert.ok(/'leads\.js'/.test(read('scripts/admin/build-shells.js')) && fs.existsSync(path.join(ROOT, 'admin/leads/index.html')));
  });

  await test('Website forms: every enquiry form saves the lead (keepalive, before WhatsApp/email) with honeypot, page, language and UTM', () => {
    const fs = require('fs'); const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
    const site = read('assets/js/site.js');
    assert.ok(/saveLead\(form, method\);\n\s+if \(method === 'email'\)/.test(site), 'saved before WhatsApp/email opens');
    assert.ok(/keepalive: true/.test(site) && /data-lead-api/.test(site) && /utm_source/.test(site) && /sessionStorage/.test(site) && /website: val\('website'\)/.test(site));
    const build = read('scripts/build_site.js');
    assert.ok(/data-lead-api="\/api\/lead\/"/.test(build) && /name="website" type="text" tabindex="-1"/.test(build));
    assert.strictEqual((build.match(/<form class="enquiry-form" novalidate data-enquiry /g) || []).length, 1, 'one enquiry form builder used by home + contact, EN + AR');
    const legal = read('scripts/site/legal.js'); assert.ok(/saved in our secure admin system/.test(legal) && /تُحفظ البيانات التي تُدخلها/.test(legal), 'privacy policy describes saved enquiries');
  });

  /* ---------------- applicant emails ---------------- */
  const mkApp = over => Object.assign({ id: APP_ID, status: 'under_review', assigned_to: null, lang: 'en', answers: { comments: 'Hi' }, position_label: 'Business Development Executive', applicants: { full_name: 'Omar Said', email: 'omar@example.com' }, vacancies: { id: 'v', slug: 'business-development-executive', title_en: 'Business Development Executive', title_ar: 'تنفيذي تطوير الأعمال' } }, over || {});

  await test('Receipt email: sent through Gmail in the applicant’s language and recorded; Google missing, Gmail error or switched off never throw', async () => {
    const mem = fakeDb({ apps: [mkApp()] }); let g;
    try {
      const audits = []; const audit = async (a, t, c) => { audits.push({ a, c }); };
      // not connected
      let rec = await AM.sendReceipt({ app: { id: APP_ID, answers: { comments: 'Hi' } }, to: { name: 'Omar Said', email: 'omar@example.com' }, lang: 'en', position: 'Business Development Executive', audit });
      assert.strictEqual(rec.status, 'not_sent'); assert.ok(/Google is not connected/.test(rec.reason));
      assert.deepStrictEqual(mem.appUpdates.slice(-1)[0].answers, { comments: 'Hi', receipt_email: rec }, 'recorded on the application, answers kept');
      assert.strictEqual(audits.slice(-1)[0].a, 'email.not_sent');
      // connected, Arabic
      connect(mem); g = fakeGoogle();
      rec = await AM.sendReceipt({ app: { id: APP_ID, answers: {} }, to: { name: 'عمر', email: 'omar@example.com' }, lang: 'ar', position: 'تنفيذي تطوير الأعمال', audit });
      assert.strictEqual(rec.status, 'sent'); assert.strictEqual(rec.from, 'nafeerdigital@gmail.com'); assert.strictEqual(rec.gmail_id, 'msg1');
      const text = textOf(mimeOf(g)); assert.ok(/عمر/.test(text) && /تنفيذي تطوير الأعمال/.test(text) && /استلمنا طلبك/.test(text), text);
      const html = Buffer.from(mimeOf(g).split('text/html; charset="UTF-8"')[1].split('\r\n\r\n')[1].split('--nd_')[0].replace(/\s+/g, ''), 'base64').toString();
      assert.ok(/dir="rtl"/.test(html), 'Arabic receipt is right-to-left');
      assert.deepStrictEqual([audits.slice(-1)[0].a, audits.slice(-1)[0].c.kind], ['email.send', 'application_receipt']);
      g.restore();
      // Gmail error
      g = fakeGoogle({ gmailFail: true }); G._resetTokenCache();
      rec = await AM.sendReceipt({ app: { id: APP_ID, answers: {} }, to: { name: 'Omar', email: 'omar@example.com' }, lang: 'en', position: 'X' });
      assert.strictEqual(rec.status, 'not_sent'); assert.ok(rec.reason && !/rt-secret|at-1/.test(JSON.stringify(rec)));
      // slow Gmail -> timeout, not a hang
      rec = await AM.sendReceipt({ app: { id: APP_ID, answers: {} }, to: { name: 'Omar', email: 'omar@example.com' }, lang: 'en', position: 'X', sendImpl: () => new Promise(() => {}) }).catch(e => e);
      assert.ok(rec && rec.status === 'not_sent', 'timeout recorded (SEND_TIMEOUT_MS ' + AM.SEND_TIMEOUT_MS + ')');
      // switched off (default on)
      assert.strictEqual((await AM.getSettings()).receipt_email, true, 'default on');
      await AM.saveSettings({ receipt_email: false });
      let called = 0;
      rec = await AM.sendReceipt({ app: { id: APP_ID, answers: {} }, to: { name: 'Omar', email: 'omar@example.com' }, lang: 'en', position: 'X', sendImpl: async () => { called++; return {}; } });
      assert.strictEqual(rec.status, 'off'); assert.strictEqual(called, 0);
      rec = await AM.sendReceipt({ app: { id: APP_ID, answers: {} }, to: { name: 'Omar', email: 'omar@example.com' }, lang: 'en', position: 'X', force: true, sendImpl: async () => { called++; return { id: 'm2', from: 'nafeerdigital@gmail.com' }; } });
      assert.strictEqual(rec.status, 'sent'); assert.strictEqual(called, 1, '"Send receipt now" works even when automatic sending is off');
    } finally { if (g) g.restore(); mem.restore(); }
  });

  await test('/api/apply: application saved first, then the receipt email; a failed send never fails the application', async () => {
    const vac = { id: 'vac-1', slug: 'business-development-executive', status: 'published', deadline: null, title_en: 'Business Development Executive', title_ar: 'تنفيذي تطوير الأعمال' };
    const apply = find('POST', '/api/apply').handler;
    const boundary = 'NdB';
    const part = (name, value) => `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`;
    const file = (name, fname, type, data) => Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"; filename="${fname}"\r\nContent-Type: ${type}\r\n\r\n`), data, Buffer.from('\r\n')]);
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
    const mk = lang => {
      const body = Buffer.concat([Buffer.from(part('vacancy', vac.slug) + part('lang', lang) + part('consent', 'yes') + part('name', 'Omar Said') + part('email', 'omar@example.com') + part('phone', '+60 12 345 6789') +
        part('why', 'I want to grow businesses and learn digital marketing with a real team.') + part('positions', 'Business Development Executive')),
        file('cv', 'cv.pdf', 'application/pdf', Buffer.from('%PDF-1.4\n%test\n')), file('photo', 'me.png', 'image/png', png), Buffer.from(`--${boundary}--\r\n`)]);
      const req = Readable.from([body]); req.headers = { 'content-type': `multipart/form-data; boundary=${boundary}`, host: 'www.nafeerdigital.com', origin: 'https://www.nafeerdigital.com' };
      const audits = []; return { req, res: {}, params: {}, query: {}, method: 'POST', audit: async (a, t, c) => { audits.push({ a, c }); }, audits };
    };
    for (const connected of [false, true]) {
      const apps = []; const mem = fakeDb({ apps, vacancies: [vac] }); let g;
      try {
        if (connected) { connect(mem); g = fakeGoogle(); }
        const c = mk(connected ? 'ar' : 'en');
        const out = await apply(c);
        assert.strictEqual(out.__status, 201, 'application accepted'); assert.ok(out.body.ok);
        assert.strictEqual(mem.appInserts.length, 1); assert.strictEqual(mem.uploads.length, 2);
        const rec = mem.appUpdates.slice(-1)[0].answers.receipt_email;
        assert.strictEqual(rec.status, connected ? 'sent' : 'not_sent');
        assert.deepStrictEqual(c.audits.map(a => a.a), ['application.submitted', connected ? 'email.send' : 'email.not_sent'], 'receipt sent after the application is stored');
        if (connected) { const t = textOf(mimeOf(g)); assert.ok(/تنفيذي تطوير الأعمال/.test(t) && /Omar Said/.test(t), 'Arabic form -> Arabic receipt'); }
      } finally { if (g) g.restore(); mem.restore(); }
    }
  });

  await test('Rejection / offer: auto-written EN/AR email, edited, sent via Gmail, status Rejected / Hired, audited; nothing changes without Google', async () => {
    const app = mkApp(); const mem = fakeDb({ apps: [app] }); let g;
    try {
      const perms = ['applications.view', 'recruitment.interview'];
      const H = p => find('POST', p).handler;
      for (const p of ['/decision', '/decision/draft', '/receipt']) assert.deepStrictEqual(find('POST', `/api/admin/applications/${APP_ID}${p}`).opts.perm, ['recruitment.interview'], p);
      assert.ok(find('PUT', '/api/admin/recruitment/settings').opts.auth);
      const draft = await H(`/api/admin/applications/${APP_ID}/decision/draft`)(ctxFor({ kind: 'rejection' }, perms, { id: APP_ID }));
      assert.ok(/Omar Said/.test(draft.body) && /Business Development Executive/.test(draft.subject + draft.body) && /not to move forward/.test(draft.body)); assert.strictEqual(draft.status_after, 'rejected');
      const ar = await H(`/api/admin/applications/${APP_ID}/decision/draft`)(ctxFor({ kind: 'rejection', lang: 'ar' }, perms, { id: APP_ID }));
      assert.ok(/تنفيذي تطوير الأعمال/.test(ar.body) && /عدم المضي قدماً/.test(ar.body));
      await assert.rejects(H(`/api/admin/applications/${APP_ID}/decision/draft`)(ctxFor({ kind: 'maybe' }, perms, { id: APP_ID })), e => e.status === 400);
      // Google not connected: 409, status unchanged
      await assert.rejects(H(`/api/admin/applications/${APP_ID}/decision`)(ctxFor({ kind: 'rejection', subject: draft.subject, body: draft.body }, perms, { id: APP_ID })), e => e.status === 409 && e.extra.google === 'not_connected');
      assert.strictEqual(app.status, 'under_review');
      connect(mem); g = fakeGoogle();
      const c = ctxFor({ kind: 'rejection', subject: draft.subject, body: draft.body + '\nPS: keep creating!' }, perms, { id: APP_ID });
      const r = await H(`/api/admin/applications/${APP_ID}/decision`)(c);
      assert.strictEqual(r.status, 'rejected'); assert.strictEqual(app.status, 'rejected');
      assert.ok(/PS: keep creating!/.test(textOf(mimeOf(g))) && /To: "Omar Said" <omar@example.com>/.test(mimeOf(g)));
      assert.deepStrictEqual(c.audits.map(a => [a.a, a.c.kind || a.c.via]), [['email.send', 'rejection'], ['application.status', 'rejection']]);
      const rc = await find('GET', `/api/admin/applications/${APP_ID}/recruitment`).handler(ctxFor({}, perms, { id: APP_ID }, 'GET'));
      assert.strictEqual(rc.emails.length, 1); assert.strictEqual(rc.emails[0].kind, 'rejection');
      // offer without changing the status
      const c2 = ctxFor({ kind: 'acceptance', subject: 'Offer for {name}', body: 'Congratulations {name}, welcome as {position}!', set_status: false }, perms, { id: APP_ID });
      const r2 = await H(`/api/admin/applications/${APP_ID}/decision`)(c2);
      assert.strictEqual(r2.status, null); assert.strictEqual(app.status, 'rejected');
      assert.ok(/Congratulations Omar Said, welcome as Business Development Executive!/.test(textOf(mimeOf(g))));
      // receipt resend from the application page
      const rr = await H(`/api/admin/applications/${APP_ID}/receipt`)(ctxFor({}, perms, { id: APP_ID }));
      assert.strictEqual(rr.receipt.status, 'sent');
      // someone without the application in scope cannot send
      await assert.rejects(H(`/api/admin/applications/${APP_ID}/decision`)(ctxFor({ kind: 'rejection', subject: 's', body: 'b' }, ['applications.view_assigned', 'recruitment.interview'], { id: APP_ID })), e => e.status === 404);
    } finally { if (g) g.restore(); mem.restore(); }
  });

  await test('Settings: receipt toggle (audited) + receipt / rejection / acceptance templates editable with Reset to default', async () => {
    const mem = fakeDb();
    try {
      const perms = ['settings.edit'];
      const got = await find('GET', '/api/admin/email-templates').handler(ctxFor({}, perms, {}, 'GET'));
      for (const k of ['receipt_en', 'receipt_ar', 'rejection_en', 'rejection_ar', 'acceptance_en', 'acceptance_ar']) { assert.ok(got.templates[k] && got.defaults[k], k); assert.ok(/\{name\}/.test(got.defaults[k].body) && /\{position\}/.test(got.defaults[k].subject + got.defaults[k].body), k); }
      assert.deepStrictEqual(got.settings, { receipt_email: true });
      const t = got.templates; t.rejection_en.body = 'Dear {name}, sorry. {position}';
      const saved = (await find('PUT', '/api/admin/email-templates').handler(ctxFor({ templates: t }, perms, {}, 'PUT'))).templates;
      assert.ok(saved.rejection_en.customised && !saved.receipt_en.customised);
      const c = ctxFor({ receipt_email: false }, perms, {}, 'PUT');
      const s = await find('PUT', '/api/admin/recruitment/settings').handler(c);
      assert.deepStrictEqual(s.settings, { receipt_email: false }); assert.strictEqual(c.audits[0].a, 'settings.update');
      await assert.rejects(find('PUT', '/api/admin/recruitment/settings').handler(ctxFor({ receipt_email: 'no' }, perms, {}, 'PUT')), e => e.status === 400);
      const fs = require('fs'); const sys = fs.readFileSync(path.join(ROOT, 'admin/assets/system.js'), 'utf8'); const rec = fs.readFileSync(path.join(ROOT, 'admin/assets/recruit.js'), 'utf8');
      assert.ok(/receipt_en: 'Application received/.test(sys) && /rejection_ar/.test(sys) && /acceptance_en/.test(sys) && /Reset to default/.test(sys) && /\/api\/admin\/recruitment\/settings/.test(sys));
      assert.ok(/Send rejection/.test(rec) && /Send offer/.test(rec) && /Receipt email not sent/.test(rec) && /Send receipt now/.test(rec));
    } finally { mem.restore(); }
  });
};
