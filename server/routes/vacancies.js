'use strict';
const { db } = require('../supabase');
const { fail, jsonBody } = require('../http');
const v = require('../validate');
const { seatsOf } = require('./public');

const TYPES = ['internship', 'full_time', 'part_time', 'contract', 'freelance'];
const MODES = ['remote', 'hybrid', 'on_site'];
const STATUS = ['draft', 'published', 'closed', 'archived'];

function readFields(body, partial) {
  const out = {};
  const has = k => body[k] !== undefined;
  if (!partial || has('slug')) out.slug = v.slug(body.slug, 'Slug');
  if (!partial || has('title_en')) out.title_en = v.str(body.title_en, 'Title (English)', { min: 2, max: 160, required: true });
  for (const k of ['title_ar']) if (has(k)) out[k] = v.str(body[k], 'Title (Arabic)', { max: 160 });
  for (const k of ['summary_en', 'summary_ar']) if (has(k)) out[k] = v.str(body[k], 'Summary', { max: 2000 });
  for (const k of ['responsibilities_en', 'responsibilities_ar', 'requirements_en', 'requirements_ar']) if (has(k)) out[k] = v.strList(body[k], k.replace('_', ' '), { maxItems: 40, max: 400 });
  if (has('employment_type')) out.employment_type = v.oneOf(body.employment_type, 'Type', TYPES);
  if (has('work_mode')) out.work_mode = v.oneOf(body.work_mode, 'Work mode', MODES);
  if (has('location')) out.location = v.str(body.location, 'Location', { max: 120 });
  if (has('deadline')) out.deadline = v.date(body.deadline, 'Deadline');
  if (has('sort_order')) out.sort_order = v.int(body.sort_order, 'Order', { min: 0, max: 9999 }) || 0;
  if (has('positions')) {
    if (!Array.isArray(body.positions) || body.positions.length > 30) fail(400, 'Positions must be a list (max 30).');
    out.positions = body.positions.map((p, i) => ({
      key: v.slug(p.key || String(p.title_en || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `position-${i + 1}`, 'Position key'),
      title_en: v.str(p.title_en, 'Position title (English)', { max: 80, required: true }),
      title_ar: v.str(p.title_ar, 'Position title (Arabic)', { max: 80 })
    }));
  }
  if (has('seo')) out.seo = v.json(body.seo, 'SEO', 20000);
  if (has('seats')) out.seats = v.str(body.seats, 'Available seats', { max: 20 }) || null;
  return out;
}

/* Seats ("4–5") live in vacancies.seats (migration 0005). Until that column exists they are kept
   in vacancies.seo.seats, so admins can edit them either way. Never changed by applications. */
function placeSeats(patch, cur) {
  if (!('seats' in patch)) return patch;
  if (cur && Object.prototype.hasOwnProperty.call(cur, 'seats')) return patch;
  const seats = patch.seats; delete patch.seats;
  const seo = Object.assign({}, (cur && cur.seo) || {}, patch.seo || {});
  if (seats) seo.seats = seats; else delete seo.seats;
  patch.seo = seo;
  return patch;
}
let hasSeatsCol = null;
async function seatsColumn() {
  if (hasSeatsCol !== null) return hasSeatsCol;
  try { await db.select('vacancies', { select: 'seats', limit: 1 }); hasSeatsCol = true; } catch (_) { hasSeatsCol = false; }
  return hasSeatsCol;
}

module.exports = (api) => {
  api.get('/api/admin/vacancies', { auth: true, perm: ['vacancies.view'] }, async (ctx) => {
    const p = { select: '*', order: 'sort_order,created_at.desc' };
    if (ctx.query.status) p.status = `eq.${v.oneOf(ctx.query.status, 'status', STATUS)}`;
    const [rows, counts] = await Promise.all([db.select('vacancies', p), db.rpc('application_vacancy_counts')]);
    const byId = Object.fromEntries(counts.map(c => [c.vacancy_id, c]));
    return { items: rows.map(r => Object.assign(r, { seats: seatsOf(r), applicants: Number((byId[r.id] || {}).total || 0) })) };
  });

  api.get('/api/admin/vacancies/:id', { auth: true, perm: ['vacancies.view'] }, async (ctx) => {
    const row = await db.select('vacancies', { id: `eq.${v.uuid(ctx.params.id)}`, select: '*' }, { single: true });
    if (!row) fail(404, 'Vacancy not found.');
    const count = await db.count('applications', { vacancy_id: `eq.${row.id}` });
    row.seats = seatsOf(row);
    return { vacancy: row, applicants: count };
  });

  api.post('/api/admin/vacancies', { auth: true, perm: ['vacancies.create'] }, async (ctx) => {
    const body = await jsonBody(ctx.req);
    const row = readFields(body, false);
    row.status = body.status ? v.oneOf(body.status, 'Status', STATUS) : 'draft';
    if (row.status !== 'draft' && !ctx.can('vacancies.publish')) fail(403, 'You can create drafts only. Ask someone who can publish vacancies.');
    if (row.status === 'published') row.published_at = new Date().toISOString();
    row.created_by = ctx.user.id; row.admin_edited = true;
    placeSeats(row, (await seatsColumn()) ? { seats: null } : null);
    const [created] = await db.insert('vacancies', [row]);
    await ctx.audit('vacancy.create', { type: 'vacancy', id: created.id }, { slug: created.slug, status: created.status });
    return { ok: true, id: created.id };
  });

  api.patch('/api/admin/vacancies/:id', { auth: true, perm: ['vacancies.edit', 'vacancies.publish', 'vacancies.delete'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    const cur = await db.select('vacancies', { id: `eq.${id}`, select: '*' }, { single: true });
    if (!cur) fail(404, 'Vacancy not found.');
    const body = await jsonBody(ctx.req);
    const { status, ...rest } = body;
    const patch = readFields(rest, true);
    if (Object.keys(patch).length && !ctx.can('vacancies.edit')) fail(403, 'You cannot edit vacancies.');
    if (status !== undefined && status !== cur.status) {
      const s = v.oneOf(status, 'Status', STATUS);
      if (s === 'archived' ? !(ctx.can('vacancies.delete') || ctx.can('vacancies.publish')) : !ctx.can('vacancies.publish')) fail(403, 'You cannot change the status of vacancies.');
      patch.status = s;
      if (s === 'published' && !cur.published_at) patch.published_at = new Date().toISOString();
    }
    if (!Object.keys(patch).length) fail(400, 'Nothing to change.');
    placeSeats(patch, cur);
    patch.admin_edited = true;
    await db.update('vacancies', { id: `eq.${id}` }, patch);
    await ctx.audit(patch.status ? `vacancy.${patch.status === 'published' ? 'publish' : patch.status === 'closed' ? 'close' : patch.status}` : 'vacancy.update', { type: 'vacancy', id }, { fields: Object.keys(patch) });
    return { ok: true };
  });

  api.del('/api/admin/vacancies/:id', { auth: true, perm: ['vacancies.delete'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    const cur = await db.select('vacancies', { id: `eq.${id}`, select: 'id,slug' }, { single: true });
    if (!cur) fail(404, 'Vacancy not found.');
    const n = await db.count('applications', { vacancy_id: `eq.${id}` });
    if (n && ctx.query.force !== '1') fail(409, `This vacancy has ${n} application(s). Archive it instead, or confirm deletion (applications are kept without a vacancy).`, { applications: n });
    await db.remove('vacancies', { id: `eq.${id}` });
    await ctx.audit('vacancy.delete', { type: 'vacancy', id }, { slug: cur.slug, applications: n });
    return { ok: true };
  });
};
