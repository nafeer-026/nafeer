/* Careers domain logic: seat config, upload and application validation, notification email. */
const storage = require('./storage');
const { POSITIONS, bySlug } = require('./positions');

const CONFIG_PATH = 'careers/config.json';
const LIMITS = { cv: 4 * 1024 * 1024, photo: 3 * 1024 * 1024 };
const MOTIVATION_MAX = 500;
const COMMENTS_MAX = 1000;

/* ---------- seat configuration ---------- */
function defaults() {
  const positions = {};
  for (const p of POSITIONS) positions[p.slug] = { seats: p.defaultSeats, open: true };
  return { positions, updatedAt: null };
}
function normalizeConfig(raw) {
  const base = defaults();
  if (raw && raw.positions && typeof raw.positions === 'object') {
    for (const p of POSITIONS) {
      const r = raw.positions[p.slug];
      if (!r) continue;
      if (Number.isInteger(r.seats) && r.seats >= 0 && r.seats <= 999) base.positions[p.slug].seats = r.seats;
      if (typeof r.open === 'boolean') base.positions[p.slug].open = r.open;
    }
  }
  base.updatedAt = raw && raw.updatedAt || null;
  return base;
}
let cache = null;
async function readConfig({ fresh = false } = {}) {
  if (!fresh && cache && Date.now() - cache.at < 10000) return cache.value;
  let raw = null;
  if (storage.isConfigured()) {
    try { raw = await storage.getJSON(CONFIG_PATH); } catch (e) { console.error('[careers] config read failed', e.message); }
  }
  const value = normalizeConfig(raw);
  cache = { at: Date.now(), value };
  return value;
}
async function writeConfig(input) {
  const current = await readConfig({ fresh: true });
  const next = { positions: { ...current.positions }, updatedAt: new Date().toISOString() };
  const errors = {};
  for (const [slug, v] of Object.entries((input && input.positions) || {})) {
    if (!bySlug(slug)) { errors[slug] = 'unknown_position'; continue; }
    const seats = Number(v.seats);
    if (!Number.isInteger(seats) || seats < 0 || seats > 999) { errors[slug] = 'invalid_seats'; continue; }
    if (typeof v.open !== 'boolean') { errors[slug] = 'invalid_open'; continue; }
    next.positions[slug] = { seats, open: v.open };
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  await storage.putJSON(CONFIG_PATH, next, { overwrite: true });
  cache = { at: Date.now(), value: normalizeConfig(next) };
  return { ok: true, config: cache.value };
}
/* A position accepts applications only while it is open and has at least one seat. */
function isAccepting(cfg, slug) {
  const p = cfg.positions[slug];
  return Boolean(p && p.open && p.seats > 0);
}
function publicPositions(cfg) {
  return POSITIONS.map(p => ({ slug: p.slug, title: { en: p.en, ar: p.ar }, seats: cfg.positions[p.slug].seats, open: isAccepting(cfg, p.slug) }));
}

/* ---------- uploads ---------- */
function sniff(buf) {
  if (buf.length >= 5 && buf.slice(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (buf.length >= 8 && buf.slice(0, 8).equals(Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]))) return 'doc';
  if (buf.length >= 4 && buf.slice(0, 4).equals(Buffer.from([0x50, 0x4B, 0x03, 0x04]))) return 'zip';
  if (buf.length >= 3 && buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return 'jpg';
  if (buf.length >= 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))) return 'png';
  return null;
}
const TYPES = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  png: 'image/png'
};
/* Returns { ext, contentType } or throws a string error code. The file extension and the
   file's real signature (magic bytes) must both be allowed for the kind and agree. */
function checkUpload(kind, fileName, buf) {
  if (kind !== 'cv' && kind !== 'photo') throw 'invalid_kind';
  if (!buf || !buf.length) throw 'empty_file';
  if (buf.length > LIMITS[kind]) throw 'file_too_large';
  const ext = String(fileName || '').toLowerCase().split('.').pop();
  const sig = sniff(buf);
  if (kind === 'cv') {
    if (ext === 'pdf' && sig === 'pdf') return { ext: 'pdf', contentType: TYPES.pdf };
    if (ext === 'doc' && sig === 'doc') return { ext: 'doc', contentType: TYPES.doc };
    if (ext === 'docx' && sig === 'zip' && buf.includes(Buffer.from('word/'))) return { ext: 'docx', contentType: TYPES.docx };
    throw 'invalid_cv_type';
  }
  if ((ext === 'jpg' || ext === 'jpeg') && sig === 'jpg') return { ext: 'jpg', contentType: TYPES.jpg };
  if (ext === 'png' && sig === 'png') return { ext: 'png', contentType: TYPES.png };
  throw 'invalid_photo_type';
}
function cleanFileName(name) {
  return String(name || 'file').normalize('NFKC').replace(/[\u0000-\u001f\u007f"\\/<>:|?*]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'file';
}

/* ---------- application validation ---------- */
const EMAIL_RE = /^[^\s@<>()[\],;:"]+@[^\s@<>()[\],;:"]+\.[^\s@<>()[\],;:"]{2,}$/;
const PHONE_RE = /^\+?[0-9\s().-]{6,24}$/;
function str(v, max) { return typeof v === 'string' ? v.replace(/\u0000/g, '').trim().slice(0, max + 1) : ''; }
function validUrl(v) {
  if (!v) return true;
  if (v.length > 300) return false;
  try { const u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v); return /^https?:$/.test(u.protocol) && u.hostname.includes('.'); } catch (e) { return false; }
}
function normUrl(v) { return v && !/^https?:\/\//i.test(v) ? 'https://' + v : v; }

/* Returns { ok, errors, data }. errors maps field name -> code. */
function validateApplication(body) {
  const errors = {};
  const d = {
    position: str(body.position, 80),
    lang: body.lang === 'ar' ? 'ar' : 'en',
    name: str(body.name, 100),
    email: str(body.email, 254).toLowerCase(),
    phone: str(body.phone, 30),
    motivation: str(body.motivation, MOTIVATION_MAX + 50),
    country: str(body.country, 80),
    linkedin: str(body.linkedin, 300),
    portfolio: str(body.portfolio, 300),
    comments: str(body.comments, COMMENTS_MAX + 50),
    consent: body.consent === true || body.consent === 'true' || body.consent === 'on'
  };
  if (!bySlug(d.position)) errors.position = 'invalid';
  if (d.name.length < 2 || d.name.length > 100) errors.name = 'required';
  if (!EMAIL_RE.test(d.email) || d.email.length > 254) errors.email = 'invalid';
  if (!PHONE_RE.test(d.phone) || d.phone.replace(/\D/g, '').length < 6) errors.phone = 'invalid';
  if (!d.motivation) errors.motivation = 'required';
  else if ([...d.motivation].length > MOTIVATION_MAX) errors.motivation = 'too_long';
  if (d.country.length > 80) errors.country = 'too_long';
  if (!validUrl(d.linkedin)) errors.linkedin = 'invalid'; else d.linkedin = normUrl(d.linkedin);
  if (!validUrl(d.portfolio)) errors.portfolio = 'invalid'; else d.portfolio = normUrl(d.portfolio);
  if ([...d.comments].length > COMMENTS_MAX) errors.comments = 'too_long';
  if (!d.consent) errors.consent = 'required';
  if (typeof body.cvToken !== 'string' || !body.cvToken) errors.cv = 'required';
  if (typeof body.photoToken !== 'string' || !body.photoToken) errors.photo = 'required';
  return { ok: Object.keys(errors).length === 0, errors, data: d };
}

const APP_ID_RE = /^\d{8}T\d{6}Z-[a-f0-9]{12}$/;
function appPath(slug, id) { return `careers/applications/${slug}/${id}.json`; }

/* ---------- notification email (Resend REST API) ---------- */
const escHtml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
async function notify(app, adminUrl, links) {
  links = links || {};
  const key = process.env.RESEND_API_KEY;
  const to = (process.env.RECRUITMENT_EMAIL || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!key || !to.length) return { sent: false, reason: 'not_configured' };
  const pos = bySlug(app.position);
  const rows = [
    ['Position', pos ? pos.en : app.position], ['Full name', app.name], ['Email', app.email], ['WhatsApp / phone', app.phone],
    ['Country', app.country], ['LinkedIn', app.linkedin], ['Portfolio', app.portfolio], ['Form language', app.lang === 'ar' ? 'Arabic' : 'English'],
    ['Submitted', app.submittedAt]
  ].filter(r => r[1]);
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#23131a;max-width:640px">
<h2 style="color:#32131b;margin:0 0 12px">New internship application</h2>
<table style="border-collapse:collapse;width:100%">${rows.map(([k, v]) => `<tr><td style="padding:6px 10px;border-bottom:1px solid #eee;color:#6e5d63;white-space:nowrap">${escHtml(k)}</td><td style="padding:6px 10px;border-bottom:1px solid #eee">${escHtml(v)}</td></tr>`).join('')}</table>
<h3 style="color:#32131b;margin:18px 0 6px">Why they want to join</h3><p style="white-space:pre-wrap;margin:0">${escHtml(app.motivation)}</p>
${app.comments ? `<h3 style="color:#32131b;margin:18px 0 6px">Additional comments</h3><p style="white-space:pre-wrap;margin:0">${escHtml(app.comments)}</p>` : ''}
<p style="margin:22px 0">${links.cv ? `<a href="${escHtml(links.cv)}" style="background:#c69a35;color:#1c0a0f;padding:12px 18px;border-radius:999px;text-decoration:none;font-weight:bold;margin-right:8px">Download CV</a>` : ''}${links.photo ? `<a href="${escHtml(links.photo)}" style="background:#32131b;color:#fff;padding:12px 18px;border-radius:999px;text-decoration:none;font-weight:bold">View photo</a>` : ''}</p>
<p style="color:#6e5d63;font-size:13px">These download links work for 90 days without a password. You can also <a href="${escHtml(adminUrl)}">open the application in the Careers admin</a>.</p></div>`;
  const text = rows.map(([k, v]) => `${k}: ${v}`).join('\n') + `\n\nWhy they want to join:\n${app.motivation}\n${app.comments ? `\nAdditional comments:\n${app.comments}\n` : ''}\n${links.cv ? `Download CV: ${links.cv}\n` : ''}${links.photo ? `View photo: ${links.photo}\n` : ''}Careers admin: ${adminUrl}\n`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: ctrl.signal,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM || 'NAFEER DIGITAL Careers <onboarding@resend.dev>',
        to, reply_to: app.email,
        subject: `New application: ${pos ? pos.en : app.position} — ${app.name}`.slice(0, 200),
        html, text
      })
    });
    if (!r.ok) { console.error('[careers] resend failed', r.status, (await r.text()).slice(0, 300)); return { sent: false, reason: 'provider_error' }; }
    return { sent: true };
  } catch (e) {
    console.error('[careers] resend error', e.message);
    return { sent: false, reason: 'provider_error' };
  } finally { clearTimeout(timer); }
}

module.exports = { CONFIG_PATH, LIMITS, MOTIVATION_MAX, COMMENTS_MAX, defaults, normalizeConfig, readConfig, writeConfig, isAccepting, publicPositions, sniff, checkUpload, cleanFileName, validateApplication, APP_ID_RE, appPath, notify };
