'use strict';
/**
 * Employee achievements.
 *   GET    /api/admin/achievements?user=&month=YYYY-MM&category=   list + per-employee summary (leaderboard)
 *   POST   /api/admin/achievements                                  create   (managers)
 *   PATCH  /api/admin/achievements/:id                              edit     (managers)
 *   DELETE /api/admin/achievements/:id                              delete   (managers)
 *
 * Who can do what (deny by default, Super Admin bypasses):
 *   manage   = achievements.manage, or users.manage (team administrators)
 *   view all = manage, achievements.view, or users.view (e.g. Co-Founder)
 *   everyone else with admin access sees only their own achievements.
 *
 * Storage: table public.achievements once migration 0006 is applied; until then a JSON document in
 * site_settings under the internal key "_achievements" (see server/kv.js). The API detects which one exists,
 * so nothing breaks before or after the migration. Migration 0006 copies the JSON rows into the table.
 */
const crypto = require('crypto');
const { db } = require('../supabase');
const { fail, jsonBody } = require('../http');
const kv = require('../kv');
const v = require('../validate');

const CATEGORIES = ['client_win', 'content', 'lead_generation', 'certification', 'milestone', 'other'];
const CATEGORY_LABELS = { client_win: 'Client win', content: 'Content', lead_generation: 'Lead generation', certification: 'Certification', milestone: 'Milestone', other: 'Other' };
const KEY = '_achievements';
const MAX_ITEMS = 5000;
const ROUTE_PERMS = ['dashboard.view', 'achievements.view', 'achievements.manage', 'users.view', 'users.manage'];
const FIELDS = ['id', 'user_id', 'title', 'description', 'achieved_on', 'category', 'link', 'points', 'created_by', 'created_at', 'updated_by', 'updated_at'];

const canManage = ctx => ctx.can('achievements.manage') || ctx.can('users.manage');
const canViewAll = ctx => canManage(ctx) || ctx.can('achievements.view') || ctx.can('users.view');

/* ---------------- storage adapter ---------------- */
let tableMode = null; let checkedAt = 0;
async function useTable() {
  if (tableMode !== null && Date.now() - checkedAt < 5 * 60000) return tableMode;
  try { await db.select('achievements', { select: 'id', limit: 1 }); tableMode = true; } catch (_) { tableMode = false; }
  checkedAt = Date.now();
  return tableMode;
}
const clean = r => Object.fromEntries(FIELDS.map(k => [k, r[k] === undefined ? null : r[k]]));

const store = {
  async list(filter) {
    if (await useTable()) {
      const p = { select: FIELDS.join(','), order: 'achieved_on.desc,created_at.desc', limit: MAX_ITEMS };
      if (filter.user) p.user_id = `eq.${filter.user}`;
      if (filter.category) p.category = `eq.${filter.category}`;
      if (filter.month) p.and = `(achieved_on.gte.${filter.month}-01,achieved_on.lt.${nextMonth(filter.month)}-01)`;
      return (await db.select('achievements', p)).map(clean);
    }
    const doc = (await kv.get(KEY)).value || { items: [] };
    return (doc.items || []).filter(r => (!filter.user || r.user_id === filter.user) && (!filter.category || r.category === filter.category) && (!filter.month || String(r.achieved_on).slice(0, 7) === filter.month))
      .map(clean).sort((a, b) => (b.achieved_on || '').localeCompare(a.achieved_on || '') || (b.created_at || '').localeCompare(a.created_at || ''));
  },
  async get(id) {
    if (await useTable()) { const r = await db.select('achievements', { id: `eq.${id}`, select: FIELDS.join(',') }, { single: true }); return r ? clean(r) : null; }
    const doc = (await kv.get(KEY)).value || { items: [] };
    const r = (doc.items || []).find(x => x.id === id); return r ? clean(r) : null;
  },
  async create(row) {
    if (await useTable()) { const [r] = await db.insert('achievements', [row]); return clean(r); }
    const full = clean(Object.assign({ id: crypto.randomUUID(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() }, row));
    await kv.update(KEY, doc => { doc.items = doc.items || []; if (doc.items.length >= MAX_ITEMS) fail(400, 'The achievements list is full. Apply migration 0006 to move it to its own table.'); doc.items.push(full); return doc; }, { empty: { items: [] } });
    return full;
  },
  async update(id, patch) {
    if (await useTable()) { const [r] = await db.update('achievements', { id: `eq.${id}` }, patch); return r ? clean(r) : null; }
    let out = null;
    await kv.update(KEY, doc => {
      const i = (doc.items || []).findIndex(x => x.id === id); if (i < 0) fail(404, 'Achievement not found.');
      doc.items[i] = out = clean(Object.assign({}, doc.items[i], patch, { updated_at: new Date().toISOString() })); return doc;
    }, { empty: { items: [] } });
    return out;
  },
  async remove(id) {
    if (await useTable()) { await db.remove('achievements', { id: `eq.${id}` }); return; }
    await kv.update(KEY, doc => { const before = (doc.items || []).length; doc.items = (doc.items || []).filter(x => x.id !== id); if (doc.items.length === before) fail(404, 'Achievement not found.'); return doc; }, { empty: { items: [] } });
  }
};

function nextMonth(m) { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; }
function month(x) {
  if (!x) return null;
  if (typeof x !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(x)) fail(400, 'Month must look like 2026-12.', { field: 'month' });
  return x;
}

/** Validate a create/edit body. partial=true for PATCH (only fields present are checked). */
function validate(b, partial) {
  const o = {};
  const has = k => !partial || Object.prototype.hasOwnProperty.call(b, k);
  if (has('user_id')) o.user_id = v.uuid(b.user_id, 'Team member');
  if (has('title')) o.title = v.str(b.title, 'Title', { required: true, max: 160 });
  if (has('description')) o.description = v.str(b.description, 'Description', { max: 2000 }) || '';
  if (has('achieved_on')) {
    o.achieved_on = v.date(b.achieved_on, 'Date', true);
    const max = new Date(Date.now() + 86400000 * 31).toISOString().slice(0, 10);
    if (o.achieved_on < '2015-01-01' || o.achieved_on > max) fail(400, 'Date looks wrong.', { field: 'achieved_on' });
  }
  if (has('category')) o.category = v.oneOf(b.category, 'Category', CATEGORIES);
  if (has('link')) {
    const l = v.url(b.link, 'Link');
    if (l && !/^https?:\/\//.test(l) && !l.startsWith('/')) fail(400, 'Link must start with https://', { field: 'link' });
    o.link = l || null;
  }
  if (has('points')) o.points = b.points === '' || b.points === null || b.points === undefined ? null : v.int(b.points, 'Points', { min: 0, max: 1000 });
  return o;
}

async function members() {
  return db.select('admin_users', { select: 'id,email,full_name,status', order: 'full_name.asc.nullslast,email.asc', limit: 500 });
}
async function assertMember(id) {
  const m = await db.select('admin_users', { id: `eq.${id}`, select: 'id' }, { single: true });
  if (!m) fail(400, 'That team member does not exist.', { field: 'user_id' });
}

/** Per-employee summary over the given rows. */
function summarize(rows, people) {
  const by = new Map();
  for (const r of rows) {
    const s = by.get(r.user_id) || { user_id: r.user_id, count: 0, points: 0, latest: null, by_category: {} };
    s.count++; s.points += r.points || 0; s.by_category[r.category] = (s.by_category[r.category] || 0) + 1;
    if (!s.latest || r.achieved_on > s.latest) s.latest = r.achieved_on;
    by.set(r.user_id, s);
  }
  const names = new Map(people.map(p => [p.id, p.full_name || p.email]));
  return [...by.values()].map(s => Object.assign(s, { name: names.get(s.user_id) || 'Former member' }))
    .sort((a, b) => b.points - a.points || b.count - a.count || a.name.localeCompare(b.name))
    .map((s, i) => Object.assign(s, { rank: i + 1 }));
}

module.exports = (api) => {
  api.get('/api/admin/achievements', { auth: true, perm: ROUTE_PERMS }, async (ctx) => {
    const q = ctx.query; const all = canViewAll(ctx);
    const filter = { month: month(q.month), category: q.category ? v.oneOf(q.category, 'Category', CATEGORIES) : null, user: q.user ? v.uuid(q.user, 'Team member') : null };
    if (!all) filter.user = ctx.user.id; // employees only ever see their own
    const [items, people] = await Promise.all([store.list(filter), all ? members() : Promise.resolve([{ id: ctx.user.id, email: ctx.user.email, full_name: ctx.user.full_name, status: ctx.user.status }])]);
    const names = new Map(people.map(p => [p.id, p.full_name || p.email]));
    items.forEach(r => { r.user_name = names.get(r.user_id) || 'Former member'; });
    return { items, summary: summarize(items, people), members: people.map(p => ({ id: p.id, name: p.full_name || p.email, email: p.email, status: p.status })),
      categories: CATEGORIES.map(k => ({ value: k, label: CATEGORY_LABELS[k] })), scope: all ? 'all' : 'mine', can: { manage: canManage(ctx), view_all: all }, storage: (await useTable()) ? 'table' : 'settings' };
  });

  api.post('/api/admin/achievements', { auth: true, perm: ['achievements.manage', 'users.manage'] }, async (ctx) => {
    const b = await jsonBody(ctx.req);
    const row = validate(b, false);
    await assertMember(row.user_id);
    const now = new Date().toISOString();
    const item = await store.create(Object.assign(row, { created_by: ctx.user.id, updated_by: ctx.user.id, created_at: now, updated_at: now }));
    await ctx.audit('achievement.create', { type: 'achievement', id: item.id }, { user_id: item.user_id, title: item.title, category: item.category, points: item.points, achieved_on: item.achieved_on });
    return { item };
  });

  api.patch('/api/admin/achievements/:id', { auth: true, perm: ['achievements.manage', 'users.manage'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    const cur = await store.get(id); if (!cur) fail(404, 'Achievement not found.');
    const patch = validate(await jsonBody(ctx.req), true);
    if (patch.user_id) await assertMember(patch.user_id);
    if (!Object.keys(patch).length) fail(400, 'Nothing to change.');
    patch.updated_by = ctx.user.id;
    const item = await store.update(id, patch);
    const changed = Object.keys(patch).filter(k => k !== 'updated_by' && String(patch[k]) !== String(cur[k]));
    await ctx.audit('achievement.update', { type: 'achievement', id }, { user_id: item.user_id, title: item.title, fields: changed });
    return { item };
  });

  api.del('/api/admin/achievements/:id', { auth: true, perm: ['achievements.manage', 'users.manage'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    const cur = await store.get(id); if (!cur) fail(404, 'Achievement not found.');
    await store.remove(id);
    await ctx.audit('achievement.delete', { type: 'achievement', id }, { user_id: cur.user_id, title: cur.title, achieved_on: cur.achieved_on });
    return { ok: true };
  });
};
module.exports.CATEGORIES = CATEGORIES;
module.exports.validate = validate;
module.exports.summarize = summarize;
module.exports.store = store;
module.exports._setTableMode = m => { tableMode = m; checkedAt = Date.now(); };
