#!/usr/bin/env node
/* Tests for the careers API (validation units + an end-to-end run against the real handlers).
   Uses a temporary local file store instead of Vercel Blob. Usage: node scripts/test_api.js */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const STORE = fs.mkdtempSync(path.join(os.tmpdir(), 'careers-test-'));
process.env.CAREERS_LOCAL_STORE = STORE;
process.env.ADMIN_SECRET = 'test-secret-0123456789abcdef';
process.env.ADMIN_PASSWORD = 'correct horse battery';
delete process.env.RESEND_API_KEY;

const ROOT = path.resolve(__dirname, '..');
const careers = require(path.join(ROOT, 'api/_lib/careers'));
const { sign, verify } = require(path.join(ROOT, 'api/_lib/http'));
let passed = 0;
const test = async (name, fn) => { try { await fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n       ' + (e && e.stack || e)); process.exitCode = 1; } };

const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(200, 32)]);
const DOCX = Buffer.concat([Buffer.from([0x50, 0x4B, 0x03, 0x04]), Buffer.from('....word/document.xml....')]);
const DOC = Buffer.concat([Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]), Buffer.alloc(100)]);
const JPG = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(100)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), Buffer.alloc(100)]);
const code = fn => { try { fn(); return null; } catch (e) { return e; } };

(async () => {
  console.log('Unit: uploads');
  await test('accepts PDF, DOC, DOCX CVs', () => {
    assert.strictEqual(careers.checkUpload('cv', 'me.pdf', PDF).ext, 'pdf');
    assert.strictEqual(careers.checkUpload('cv', 'me.DOC', DOC).ext, 'doc');
    assert.strictEqual(careers.checkUpload('cv', 'me.docx', DOCX).ext, 'docx');
  });
  await test('rejects CV with wrong extension or disguised content', () => {
    assert.strictEqual(code(() => careers.checkUpload('cv', 'me.exe', PDF)), 'invalid_cv_type');
    assert.strictEqual(code(() => careers.checkUpload('cv', 'me.pdf', JPG)), 'invalid_cv_type');
    assert.strictEqual(code(() => careers.checkUpload('cv', 'me.docx', Buffer.from([0x50, 0x4B, 0x03, 0x04, 1, 2, 3]))), 'invalid_cv_type');
  });
  await test('accepts JPG/JPEG/PNG photos only', () => {
    assert.strictEqual(careers.checkUpload('photo', 'a.jpeg', JPG).ext, 'jpg');
    assert.strictEqual(careers.checkUpload('photo', 'a.JPG', JPG).ext, 'jpg');
    assert.strictEqual(careers.checkUpload('photo', 'a.png', PNG).ext, 'png');
    assert.strictEqual(code(() => careers.checkUpload('photo', 'a.gif', PNG)), 'invalid_photo_type');
    assert.strictEqual(code(() => careers.checkUpload('photo', 'a.png', JPG)), 'invalid_photo_type');
    assert.strictEqual(code(() => careers.checkUpload('photo', 'a.png', PDF)), 'invalid_photo_type');
  });
  await test('enforces size limits (CV 4 MB, photo 3 MB) and empty files', () => {
    assert.strictEqual(code(() => careers.checkUpload('cv', 'a.pdf', Buffer.concat([PDF, Buffer.alloc(4 * 1024 * 1024)]))), 'file_too_large');
    assert.strictEqual(code(() => careers.checkUpload('photo', 'a.png', Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]))), 'file_too_large');
    assert.strictEqual(code(() => careers.checkUpload('cv', 'a.pdf', Buffer.alloc(0))), 'empty_file');
  });
  await test('cleans file names', () => {
    assert.strictEqual(careers.cleanFileName('../../etc/"pa<ss>wd.pdf'), '....etcpasswd.pdf');
    assert.strictEqual(careers.cleanFileName(''), 'file');
  });

  console.log('Unit: application validation');
  const good = { position: 'social-media-content-creator', name: 'Aisha Rahman', email: 'aisha@example.com', phone: '+60 11 7006 6150', motivation: 'I love creating short videos for brands.', consent: true, cvToken: 'x', photoToken: 'y' };
  await test('accepts a minimal valid application (optional fields empty)', () => { const r = careers.validateApplication(good); assert.ok(r.ok, JSON.stringify(r.errors)); });
  await test('requires name, email, phone, motivation, consent, files, valid position', () => {
    const r = careers.validateApplication({});
    for (const k of ['position', 'name', 'email', 'phone', 'motivation', 'consent', 'cv', 'photo']) assert.ok(r.errors[k], 'missing error for ' + k);
  });
  await test('motivation max 500 characters (Arabic counted by character)', () => {
    assert.strictEqual(careers.validateApplication({ ...good, motivation: 'a'.repeat(501) }).errors.motivation, 'too_long');
    assert.ok(careers.validateApplication({ ...good, motivation: 'ب'.repeat(500) }).ok);
  });
  await test('validates optional links and normalises them', () => {
    assert.strictEqual(careers.validateApplication({ ...good, linkedin: 'javascript:alert(1)' }).errors.linkedin, 'invalid');
    const r = careers.validateApplication({ ...good, linkedin: 'linkedin.com/in/aisha', portfolio: 'https://behance.net/a' });
    assert.ok(r.ok); assert.strictEqual(r.data.linkedin, 'https://linkedin.com/in/aisha');
  });
  await test('rejects bad email and phone', () => {
    assert.ok(careers.validateApplication({ ...good, email: 'nope' }).errors.email);
    assert.ok(careers.validateApplication({ ...good, phone: 'call me' }).errors.phone);
  });

  console.log('Unit: config and tokens');
  await test('defaults: 5 seats, open', () => { const c = careers.normalizeConfig(null); assert.deepStrictEqual(c.positions['business-development-executive'], { seats: 5, open: true }); });
  await test('ignores invalid stored values', () => {
    const c = careers.normalizeConfig({ positions: { 'social-media-content-creator': { seats: -3, open: 'yes' }, bogus: { seats: 1 } } });
    assert.deepStrictEqual(c.positions['social-media-content-creator'], { seats: 5, open: true }); assert.ok(!c.positions.bogus);
  });
  await test('accepting = open and seats > 0', () => {
    assert.strictEqual(careers.isAccepting({ positions: { a: { seats: 0, open: true } } }, 'a'), false);
    assert.strictEqual(careers.isAccepting({ positions: { a: { seats: 2, open: false } } }, 'a'), false);
    assert.strictEqual(careers.isAccepting({ positions: { a: { seats: 2, open: true } } }, 'a'), true);
  });
  await test('signed tokens verify, reject tampering, expiry and wrong purpose', () => {
    const t = sign('upload', { p: 'careers/uploads/x/cv.pdf', exp: Date.now() + 1000 });
    assert.strictEqual(verify('upload', t).p, 'careers/uploads/x/cv.pdf');
    assert.strictEqual(verify('session', t), null);
    assert.strictEqual(verify('upload', t.slice(0, -2) + 'AA'), null);
    assert.strictEqual(verify('upload', sign('upload', { exp: Date.now() - 1 })), null);
  });

  console.log('End to end (local store)');
  const handlers = { upload: require(path.join(ROOT, 'api/upload')), apply: require(path.join(ROOT, 'api/apply')), positions: require(path.join(ROOT, 'api/positions')), admin: require(path.join(ROOT, 'api/admin')) };
  const server = http.createServer((req, res) => { const m = req.url.match(/^\/api\/([a-z]+)\/?/); return m && handlers[m[1]] ? handlers[m[1]](req, res) : (res.statusCode = 404, res.end()); });
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const call = async (p, opts = {}) => {
    const r = await fetch(base + p, { ...opts, headers: { ...(opts.headers || {}), ...(cookie ? { cookie } : {}) } });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    const ct = r.headers.get('content-type') || '';
    return { status: r.status, headers: r.headers, body: ct.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
  };
  const up = (kind, name, buf, type) => call(`/api/upload/?kind=${kind}`, { method: 'POST', headers: { 'Content-Type': type, 'X-File-Name': encodeURIComponent(name) }, body: buf });
  const apply = body => call('/api/apply/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const admin = (action, body, query = '') => call(`/api/admin/?action=${action}${query}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' }, body: JSON.stringify(body) } : {});

  let cvTok, phTok, appId;
  await test('GET /api/positions returns defaults', async () => {
    const r = await call('/api/positions/');
    assert.strictEqual(r.status, 200); assert.strictEqual(r.body.positions.length, 2);
    assert.ok(r.body.positions.every(p => p.seats === 5 && p.open));
  });
  await test('upload rejects a disguised file', async () => {
    const r = await up('cv', 'cv.pdf', JPG, 'application/pdf'); assert.strictEqual(r.status, 400); assert.strictEqual(r.body.error, 'invalid_cv_type');
  });
  await test('upload rejects an oversized photo', async () => {
    const r = await up('photo', 'p.png', Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]), 'image/png'); assert.strictEqual(r.status, 413);
  });
  await test('upload stores CV and photo, returns tokens', async () => {
    const a = await up('cv', 'Aisha CV.pdf', PDF, 'application/pdf'); assert.strictEqual(a.status, 200, JSON.stringify(a.body)); cvTok = a.body.token;
    const b = await up('photo', 'aisha.jpg', JPG, 'image/jpeg'); assert.strictEqual(b.status, 200); phTok = b.body.token;
  });
  await test('apply rejects swapped tokens (photo token as CV)', async () => {
    const r = await apply({ ...good, cvToken: phTok, photoToken: phTok }); assert.strictEqual(r.status, 422); assert.strictEqual(r.body.fields.cv, 'expired');
  });
  await test('apply returns field errors', async () => {
    const r = await apply({ ...good, email: 'bad', cvToken: cvTok, photoToken: phTok }); assert.strictEqual(r.status, 422); assert.ok(r.body.fields.email);
  });
  await test('honeypot pretends success but stores nothing', async () => {
    const r = await apply({ ...good, website: 'spam.example', cvToken: cvTok, photoToken: phTok }); assert.strictEqual(r.status, 200);
    assert.ok(!fs.existsSync(path.join(STORE, 'careers/applications')));
  });
  await test('apply stores the application (email falls back when Resend is not configured)', async () => {
    const r = await apply({ ...good, country: 'Malaysia', cvToken: cvTok, photoToken: phTok });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body)); assert.strictEqual(r.body.notified, false); assert.ok(/\/admin\/careers\/\?position=/.test(r.body.adminUrl));
    appId = r.body.id;
    const stored = JSON.parse(fs.readFileSync(path.join(STORE, `careers/applications/social-media-content-creator/${appId}.json`), 'utf8'));
    assert.strictEqual(stored.name, 'Aisha Rahman'); assert.strictEqual(stored.files.cv.name, 'Aisha CV.pdf');
  });
  await test('seats never decrease automatically', async () => {
    const r = await call('/api/positions/'); assert.strictEqual(r.body.positions[0].seats, 5);
  });
  await test('admin API requires a session', async () => {
    assert.strictEqual((await admin('list', null, '&position=social-media-content-creator')).status, 401);
    assert.strictEqual((await admin('file', null, `&position=social-media-content-creator&id=${appId}&kind=cv`)).status, 401);
  });
  await test('admin login rejects a wrong password and requires the fetch header', async () => {
    assert.strictEqual((await admin('login', { password: 'nope' })).status, 401);
    const r = await call('/api/admin/?action=login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: process.env.ADMIN_PASSWORD }) });
    assert.strictEqual(r.status, 403);
  });
  await test('admin login sets an httpOnly cookie', async () => {
    const r = await call('/api/admin/?action=login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' }, body: JSON.stringify({ password: process.env.ADMIN_PASSWORD }) });
    assert.strictEqual(r.status, 200); assert.ok(/HttpOnly/.test(r.headers.get('set-cookie'))); assert.ok(/SameSite=Strict/.test(r.headers.get('set-cookie')));
    assert.strictEqual((await admin('me')).body.authenticated, true);
  });
  await test('admin lists and opens applications without exposing storage paths', async () => {
    const l = await admin('list', null, '&position=social-media-content-creator');
    assert.strictEqual(l.body.total, 1); assert.strictEqual(l.body.applications[0].id, appId);
    const a = await admin('app', null, `&position=social-media-content-creator&id=${appId}`);
    assert.strictEqual(a.body.application.email, 'aisha@example.com'); assert.ok(!a.body.application.files.cv.path);
  });
  await test('admin downloads CV and photo', async () => {
    const cv = await admin('file', null, `&position=social-media-content-creator&id=${appId}&kind=cv`);
    assert.strictEqual(cv.status, 200); assert.ok(cv.body.equals(PDF)); assert.ok(/attachment/.test(cv.headers.get('content-disposition')));
    const ph = await admin('file', null, `&position=social-media-content-creator&id=${appId}&kind=photo&inline=1`);
    assert.strictEqual(ph.headers.get('content-type'), 'image/jpeg'); assert.ok(/inline/.test(ph.headers.get('content-disposition')));
  });
  await test('admin rejects path tricks in ids', async () => {
    assert.strictEqual((await admin('app', null, '&position=social-media-content-creator&id=../../config')).status, 400);
    assert.strictEqual((await admin('app', null, `&position=../x&id=${appId}`)).status, 400);
  });
  await test('admin edits seats and closes a position; public endpoint reflects it', async () => {
    const bad = await admin('config', { positions: { 'social-media-content-creator': { seats: 1.5, open: true } } }); assert.strictEqual(bad.status, 422);
    const r = await admin('config', { positions: { 'social-media-content-creator': { seats: 4, open: true }, 'business-development-executive': { seats: 3, open: false } } });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const pub = (await call('/api/positions/')).body.positions;
    assert.deepStrictEqual(pub.map(p => [p.seats, p.open]), [[4, true], [3, false]]);
  });
  await test('apply is rejected while a position is closed', async () => {
    const a = await up('cv', 'cv.pdf', PDF, 'application/pdf'); const b = await up('photo', 'p.png', PNG, 'image/png');
    const r = await apply({ ...good, position: 'business-development-executive', cvToken: a.body.token, photoToken: b.body.token });
    assert.strictEqual(r.status, 409); assert.strictEqual(r.body.error, 'position_closed');
  });
  await test('admin deletes an application and its files', async () => {
    const r = await admin('delete', { position: 'social-media-content-creator', id: appId }); assert.strictEqual(r.status, 200);
    assert.strictEqual((await admin('list', null, '&position=social-media-content-creator')).body.total, 0);
  });
  await test('logout clears the session', async () => {
    await admin('logout', {}); cookie = cookie.replace(/=.*/, '=');
    assert.strictEqual((await admin('me')).body.authenticated, false);
  });
  await test('services report not_configured without storage/secret', async () => {
    const saved = process.env.CAREERS_LOCAL_STORE; delete process.env.CAREERS_LOCAL_STORE; const tok = process.env.BLOB_READ_WRITE_TOKEN; delete process.env.BLOB_READ_WRITE_TOKEN;
    const r = await up('cv', 'cv.pdf', PDF, 'application/pdf'); assert.strictEqual(r.status, 503);
    process.env.CAREERS_LOCAL_STORE = saved; if (tok) process.env.BLOB_READ_WRITE_TOKEN = tok;
  });
  server.close();
  fs.rmSync(STORE, { recursive: true, force: true });
  console.log(`\n${passed} tests passed${process.exitCode ? ', some FAILED' : ''}.`);
})();
