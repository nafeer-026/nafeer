'use strict';
/**
 * Leads: every contact / quote enquiry from the public website.
 *
 *   POST   /api/lead                      public (Origin check, honeypot, rate limits, validation) – save one enquiry
 *   GET    /api/admin/leads               list + filters (q, status, service, assigned), counts per status
 *   GET    /api/admin/leads/export        CSV of the filtered list
 *   GET    /api/admin/leads/staff         team members a lead can be assigned to
 *   GET    /api/admin/leads/:id           one lead with its timeline (notes, status and assignment changes)
 *   PATCH  /api/admin/leads/:id           status, assigned_to
 *   POST   /api/admin/leads/:id/notes     add a note to the timeline
 *   DELETE /api/admin/leads/:id           delete (spam, test enquiries)
 *
 * Permissions: leads.view (read, export) and leads.manage (change, notes, delete). Super Admin bypasses.
 * Every change is written to the activity log.
 *
 * Storage: table public.leads once migration 0008 is applied; until then one JSON document in
 * site_settings (_leads, newest first). The API detects which one exists (re-checked every 5 minutes),
 * so nothing breaks before or after the migration; 0008 copies the JSON leads into the table.
 */
const crypto = require('crypto');
const { db } = require('../supabase');
const { fail, jsonBody, ipHash } = require('../http');
const kv = require('../kv');
const v = require('../validate');
const { limit } = require('../ratelimit');

const KEY = '_leads';
const MAX_KV_ITEMS = 3000;
const STATUSES = ['new', 'contacted', 'qualified', 'won', 'lost'];
const VIEW = ['leads.view', 'leads.manage'];
const MANAGE = ['leads.manage'];
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
const COLUMNS = ['id', 'created_at', 'updated_at', 'status', 'name', 'email', 'phone', 'company', 'service', 'budget', 'message', 'page_url', 'referrer', 'form', 'method', 'lang', 'utm', 'assigned_to', 'timeline', 'ip_hash'];

const MSG = {
  en: { ok: 'Thank you! We received your message.', name: 'Please enter your name.', contact: 'Please enter a valid email address or WhatsApp number.', email: 'Please enter a valid email address.', phone: 'Please enter a valid phone or WhatsApp number.', message: 'Please write a short message (at least 10 characters).', many: 'Too many messages from this connection. Please try again later, or contact us on WhatsApp.' },
  ar: { ok: 'شكراً لك! استلمنا رسالتك.', name: 'يرجى كتابة اسمك.', contact: 'يرجى كتابة بريد إلكتروني صحيح أو رقم واتساب.', email: 'يرجى كتابة بريد إلكتروني صحيح.', phone: 'يرجى كتابة رقم هاتف أو واتساب صحيح.', message: 'يرجى كتابة رسالة قصيرة (10 أحرف على الأقل).', many: 'رسائل كثيرة من هذا الاتصال. يرجى المحاولة لاحقاً أو التواصل معنا عبر واتساب.' }
};

/* ---------------- storage adapter ---------------- */
let tableMode = null; let checkedAt = 0;
async function useTable() {
  if (tableMode !== null && Date.now() - checkedAt < 5 * 60000) return tableMode;
  try { await db.select('leads', { select: 'id', limit: 1 }); tableMode = true; } catch (_) { tableMode = false; }
  checkedAt = Date.now();
  return tableMode;
}
const clean = r => { const o = {}; for (const k of COLUMNS) o[k] = r[k] === undefined ? null : r[k]; o.timeline = Array.isArray(r.timeline) ? r.timeline : []; o.utm = r.utm || {}; return o; };

async function allLeads() {
  if (await useTable()) return (await db.select('leads', { select: '*', order: 'created_at.desc', limit: 10000 })).map(clean);
  const doc = (await kv.get(KEY)).value;
  return ((doc && doc.items) || []).map(clean);
}
async function getLead(id) {
  if (await useTable()) { const r = await db.select('leads', { id: `eq.${id}`, select: '*' }, { single: true }); return r ? clean(r) : null; }
  return (await allLeads()).find(x => x.id === id) || null;
}
async function insertLead(lead) {
  if (await useTable()) { await db.insert('leads', [lead], { returning: false }); return lead; }
  await kv.update(KEY, cur => {
    const items = [lead].concat(Array.isArray(cur.items) ? cur.items : []);
    return { items: items.slice(0, MAX_KV_ITEMS) };
  }, { empty: { items: [] } });
  return lead;
}
/** Read-modify-write one lead. fn(lead) mutates it (may throw). Optimistic in both modes. */
async function updateLead(id, fn) {
  if (await useTable()) {
    for (let i = 0; i < 4; i++) {
      const cur = await getLead(id);
      if (!cur) fail(404, 'Lead not found.');
      const next = JSON.parse(JSON.stringify(cur));
      await fn(next);
      next.updated_at = new Date().toISOString();
      const patch = {}; for (const k of ['status', 'assigned_to', 'timeline', 'updated_at']) patch[k] = next[k];
      const rows = await db.update('leads', { id: `eq.${id}`, updated_at: `eq.${cur.updated_at}` }, patch);
      if (rows.length) return clean(rows[0]);
    }
    fail(409, 'Someone else saved this lead at the same moment. Please try again.');
  }
  let out = null;
  await kv.update(KEY, async cur => {
    const items = Array.isArray(cur.items) ? cur.items : [];
    const it = items.find(x => x.id === id);
    if (!it) fail(404, 'Lead not found.');
    await fn(it);
    it.updated_at = new Date().toISOString();
    out = clean(it);
    return { items };
  }, { empty: { items: [] } });
  return out;
}
async function deleteLead(id) {
  if (await useTable()) { await db.remove('leads', { id: `eq.${id}` }); return; }
  await kv.update(KEY, cur => ({ items: (cur.items || []).filter(x => x.id !== id) }), { empty: { items: [] } });
}

/* ---------------- helpers ---------------- */
const who = ctx => ({ id: ctx.user.id, email: ctx.user.email, name: ctx.user.full_name || null });
const event = (ctx, kind, extra) => Object.assign({ id: crypto.randomUUID(), at: new Date().toISOString(), kind, by: ctx ? who(ctx) : null }, extra);
const digits = p => String(p || '').replace(/\D/g, '');
function whatsappLink(phone) { const d = digits(phone); return d.length >= 7 ? `https://wa.me/${d}` : null; }
const csvCell = x => {
  let s = x === null || x === undefined ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // neutralise spreadsheet formulas
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
function countsOf(items) {
  const by = Object.fromEntries(STATUSES.map(s => [s, 0]));
  items.forEach(x => { by[x.status] = (by[x.status] || 0) + 1; });
  return by;
}
function filterLeads(items, q) {
  let out = items;
  if (q.status) { const st = v.oneOf(q.status, 'status', STATUSES); out = out.filter(x => x.status === st); }
  if (q.service) { const sv = String(q.service).slice(0, 120); out = out.filter(x => (sv === '__none' ? !x.service : x.service === sv)); }
  if (q.assigned === 'none') out = out.filter(x => !x.assigned_to);
  else if (q.assigned === 'me' && q._me) out = out.filter(x => x.assigned_to === q._me);
  else if (q.assigned && v.UUID_RE.test(q.assigned)) out = out.filter(x => x.assigned_to === q.assigned);
  if (q.from) { const t = Date.parse(v.date(q.from, 'from') + 'T00:00:00+08:00'); out = out.filter(x => Date.parse(x.created_at) >= t); }
  if (q.to) { const t = Date.parse(v.date(q.to, 'to') + 'T23:59:59+08:00'); out = out.filter(x => Date.parse(x.created_at) <= t); }
  if (q.q) {
    const term = String(q.q).toLowerCase().trim().slice(0, 80);
    if (term) out = out.filter(x => [x.name, x.email, x.phone, x.company, x.message, x.service].some(f => f && String(f).toLowerCase().includes(term)));
  }
  return out;
}
async function staffMap() {
  try {
    const rows = await db.select('admin_users', { select: 'id,email,full_name,status', order: 'full_name.asc' });
    return Object.fromEntries(rows.map(r => [r.id, r]));
  } catch (_) { return {}; }
}
const listItem = (x, staff) => {
  const s = x.assigned_to && staff[x.assigned_to];
  return { id: x.id, created_at: x.created_at, status: x.status, name: x.name, email: x.email, phone: x.phone, company: x.company, service: x.service, budget: x.budget,
    message: x.message ? String(x.message).slice(0, 160) : '', lang: x.lang, method: x.method, page_url: x.page_url, utm: x.utm, assigned_to: x.assigned_to,
    assigned_name: s ? (s.full_name || s.email) : null, notes: x.timeline.filter(t => t.kind === 'note').length, whatsapp: whatsappLink(x.phone) };
};

/* ---------------- public input ---------------- */
function optStr(val, max) {
  if (val === undefined || val === null) return null;
  if (typeof val !== 'string' && typeof val !== 'number') return null;
  const s = String(val).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  return s ? s.slice(0, max) : null;
}
function pageUrl(val) {
  const s = optStr(val, 500);
  if (!s) return null;
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? s : null; } catch (_) { return null; }
}
/** Validate a public enquiry. Returns the clean lead fields (throws 400 with a field). */
function parseLead(body) {
  const lang = body.lang === 'ar' ? 'ar' : 'en';
  const M = MSG[lang];
  const name = optStr(body.name, 200);
  if (!name) fail(400, M.name, { field: 'name' });
  if (name.length > 120) fail(400, M.name, { field: 'name' });
  const rawEmail = optStr(body.email, 300);
  let email = null;
  if (rawEmail) { if (rawEmail.length > 254 || !v.EMAIL_RE.test(rawEmail)) fail(400, M.email, { field: 'email' }); email = rawEmail.toLowerCase(); }
  // Arabic-Indic / Persian digits -> 0-9. A phone that does not look like a number is refused only when there is no
  // email to reply to; otherwise it is kept as typed (if it has digits) so the enquiry is never lost.
  let phone = optStr(body.phone, 60);
  if (phone) phone = phone.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x660)).replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x6F0));
  const phoneOk = phone && phone.length <= 40 && /^[+\d][\d\s()\-.]{5,39}$/.test(phone) && digits(phone).length >= 6;
  if (phone && !phoneOk) {
    if (!email) fail(400, M.phone, { field: 'phone' });
    phone = digits(phone).length >= 6 ? phone.slice(0, 40) : null;
  }
  if (!email && !phone) fail(400, M.contact, { field: 'email' });
  const message = optStr(body.message, 6000);
  if (!message || message.length < 10) fail(400, M.message, { field: 'message' });
  if (message.length > 5000) fail(400, lang === 'ar' ? 'الرسالة طويلة جداً (5000 حرف كحد أقصى).' : 'Your message is too long (5,000 characters at most).', { field: 'message' });
  const utmIn = body.utm && typeof body.utm === 'object' && !Array.isArray(body.utm) ? body.utm : {};
  const utm = {};
  for (const k of UTM_KEYS) { const val = optStr(utmIn[k] !== undefined ? utmIn[k] : body[k], 150); if (val) utm[k] = val; }
  const method = ['whatsapp', 'email', 'form'].includes(body.method) ? body.method : 'form';
  const form = optStr(body.form, 40);
  return {
    lang, name, email, phone, message, utm, method,
    company: optStr(body.company, 120), service: optStr(body.service, 120), budget: optStr(body.budget, 60),
    page_url: pageUrl(body.page || body.page_url), referrer: pageUrl(body.referrer),
    form: form && /^[a-z0-9_-]+$/i.test(form) ? form : null
  };
}

module.exports = (api) => {
  /* ---------------- public ---------------- */
  api.post('/api/lead', {}, async (ctx) => {
    const { req } = ctx;
    const body = await jsonBody(req, 64 * 1024);
    const lang = body.lang === 'ar' ? 'ar' : 'en';
    // Honeypot: people never see or fill these fields. Pretend success, store nothing.
    if (body.company_website || body.website || body.url) {
      await ctx.audit('lead.spam_blocked', { type: 'lead' }, { reason: 'honeypot' });
      return { ok: true, message: MSG[lang].ok };
    }
    await limit('lead_ip', ipHash(req), 8, 3600, MSG[lang].many);
    const f = parseLead(body);
    await limit('lead_contact', (f.email || '') + '|' + digits(f.phone), 5, 86400, MSG[lang].many);
    const now = new Date().toISOString();
    const lead = Object.assign({ id: crypto.randomUUID(), created_at: now, updated_at: now, status: 'new', assigned_to: null, ip_hash: ipHash(req) }, f);
    lead.timeline = [{ id: crypto.randomUUID(), at: now, kind: 'created', by: null, text: `Enquiry received via the ${f.form ? f.form.replace(/-/g, ' ') : 'website'} form (${lang === 'ar' ? 'Arabic' : 'English'}${f.method !== 'form' ? ', then opened ' + (f.method === 'whatsapp' ? 'WhatsApp' : 'email') : ''}).` }];
    await insertLead(lead);
    await ctx.audit('lead.created', { type: 'lead', id: lead.id }, { service: f.service, form: f.form, lang, utm_source: f.utm.utm_source || null });
    return { __status: 201, body: { ok: true, message: MSG[lang].ok } };
  });

  /* ---------------- admin ---------------- */
  api.get('/api/admin/leads', { auth: true, perm: VIEW }, async (ctx) => {
    const q = Object.assign({}, ctx.query, { _me: ctx.user.id });
    const per = v.int(q.per || 25, 'per', { min: 1, max: 200 });
    const page = v.int(q.page || 1, 'page', { min: 1, max: 10000 });
    const [all, staff] = await Promise.all([allLeads(), staffMap()]);
    const filtered = filterLeads(all, q);
    const services = [...new Set(all.map(x => x.service).filter(Boolean))].sort();
    return {
      items: filtered.slice((page - 1) * per, page * per).map(x => listItem(x, staff)), total: filtered.length, page, per,
      counts: countsOf(all), services, statuses: STATUSES, storage: (await useTable()) ? 'table' : 'settings', can_manage: ctx.can('leads.manage')
    };
  });

  api.get('/api/admin/leads/export', { auth: true, perm: VIEW }, async (ctx) => {
    const q = Object.assign({}, ctx.query, { _me: ctx.user.id });
    const [all, staff] = await Promise.all([allLeads(), staffMap()]);
    const rows = filterLeads(all, q);
    const cols = ['created_at', 'status', 'name', 'email', 'phone', 'company', 'service', 'budget', 'message', 'lang', 'method', 'form', 'page_url', 'referrer', ...UTM_KEYS, 'assigned_to', 'notes'];
    const lines = [cols.join(',')];
    for (const r of rows) {
      const s = r.assigned_to && staff[r.assigned_to];
      const notes = r.timeline.filter(t => t.kind === 'note').map(t => `${t.at.slice(0, 10)} ${t.by ? (t.by.name || t.by.email) : ''}: ${t.text}`).join(' | ');
      lines.push(cols.map(c => csvCell(UTM_KEYS.includes(c) ? r.utm[c] : c === 'assigned_to' ? (s ? s.full_name || s.email : '') : c === 'notes' ? notes : r[c])).join(','));
    }
    await ctx.audit('lead.export', { type: 'lead' }, { count: rows.length, filters: ctx.query });
    return { __raw: true, body: '\ufeff' + lines.join('\r\n'), headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="leads-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'private, no-store' } };
  });

  api.get('/api/admin/leads/staff', { auth: true, perm: VIEW }, async () => {
    const staff = await staffMap();
    return { staff: Object.values(staff).filter(u => u.status !== 'suspended').map(u => ({ id: u.id, name: u.full_name || u.email, email: u.email })) };
  });

  api.get('/api/admin/leads/:id', { auth: true, perm: VIEW }, async (ctx) => {
    const lead = await getLead(v.uuid(ctx.params.id, 'lead'));
    if (!lead) fail(404, 'Lead not found.');
    const staff = await staffMap();
    const s = lead.assigned_to && staff[lead.assigned_to];
    const out = Object.assign({}, lead, { ip_hash: undefined, assigned_name: s ? (s.full_name || s.email) : null, whatsapp: whatsappLink(lead.phone) });
    return { lead: out, statuses: STATUSES, can_manage: ctx.can('leads.manage') };
  });

  api.patch('/api/admin/leads/:id', { auth: true, perm: MANAGE }, async (ctx) => {
    const id = v.uuid(ctx.params.id, 'lead');
    const body = await jsonBody(ctx.req);
    const status = body.status !== undefined ? v.oneOf(body.status, 'Status', STATUSES) : undefined;
    let assigned;
    if (body.assigned_to !== undefined) {
      if (body.assigned_to === null || body.assigned_to === '') assigned = null;
      else {
        assigned = v.uuid(body.assigned_to, 'Assigned to');
        const u = await db.select('admin_users', { id: `eq.${assigned}`, select: 'id,status' }, { single: true });
        if (!u || u.status === 'suspended') fail(400, 'That team member cannot be assigned.');
      }
    }
    if (status === undefined && assigned === undefined) fail(400, 'Nothing to change.');
    const staff = await staffMap();
    const nameOf = uid => (uid && staff[uid] ? staff[uid].full_name || staff[uid].email : 'nobody');
    const changes = [];
    const lead = await updateLead(id, it => {
      if (status !== undefined && status !== it.status) { changes.push({ k: 'status', from: it.status, to: status }); it.timeline = (it.timeline || []).concat(event(ctx, 'status', { from: it.status, to: status })); it.status = status; }
      if (assigned !== undefined && assigned !== (it.assigned_to || null)) { changes.push({ k: 'assign', from: it.assigned_to || null, to: assigned }); it.timeline = (it.timeline || []).concat(event(ctx, 'assign', { from: it.assigned_to || null, to: assigned, text: `Assigned to ${nameOf(assigned)}` })); it.assigned_to = assigned; }
    });
    for (const c of changes) await ctx.audit(c.k === 'status' ? 'lead.status' : 'lead.assign', { type: 'lead', id }, { from: c.from, to: c.to });
    return { ok: true, lead: Object.assign({}, lead, { ip_hash: undefined }), changed: changes.length };
  });

  api.post('/api/admin/leads/:id/notes', { auth: true, perm: MANAGE }, async (ctx) => {
    const id = v.uuid(ctx.params.id, 'lead');
    const body = await jsonBody(ctx.req);
    const text = v.str(body.body, 'Note', { min: 1, max: 5000, required: true });
    const note = event(ctx, 'note', { text });
    const lead = await updateLead(id, it => { it.timeline = (it.timeline || []).concat(note); });
    await ctx.audit('lead.note', { type: 'lead', id }, { note_id: note.id });
    return { ok: true, note, lead: Object.assign({}, lead, { ip_hash: undefined }) };
  });

  api.del('/api/admin/leads/:id', { auth: true, perm: MANAGE }, async (ctx) => {
    const id = v.uuid(ctx.params.id, 'lead');
    const lead = await getLead(id);
    if (!lead) fail(404, 'Lead not found.');
    await deleteLead(id);
    await ctx.audit('lead.delete', { type: 'lead', id }, { status: lead.status, service: lead.service });
    return { ok: true };
  });
};

/** Dashboard numbers: { total, new, last_7d, by_status }. */
async function leadCounts() {
  const all = await allLeads();
  const week = Date.now() - 7 * 864e5;
  return { total: all.length, new: all.filter(x => x.status === 'new').length, last_7d: all.filter(x => Date.parse(x.created_at) >= week).length, by_status: countsOf(all) };
}
module.exports.leadCounts = leadCounts;
module.exports.parseLead = parseLead;
module.exports.STATUSES = STATUSES;
module.exports.KEY = KEY;
module.exports._resetStorageMode = () => { tableMode = null; checkedAt = 0; };
