'use strict';
/** CMS: services, portfolio projects, blog articles (entries), page sections (content_blocks), categories, tags, preview. */
const { db } = require('../supabase');
const { fail, jsonBody } = require('../http');
const v = require('../validate');

const KINDS = { service: 'services', project: 'projects', article: 'articles' };
const ENTRY_STATUS = ['draft', 'published', 'scheduled', 'archived'];
const VIEW_ANY = ['services.view', 'projects.view', 'articles.view'];
const PAGE_KEYS = ['home', 'services_hub', 'service_template', 'blog_hub', 'work_hub', 'case_study', 'contact', 'careers', 'about', 'not_found'];
const CONTENT_FIELDS = ['slug', 'title_en', 'title_ar', 'excerpt_en', 'excerpt_ar', 'body_en', 'body_ar', 'links', 'category_id', 'image_id', 'featured', 'seo', 'tags'];

const perm = (kind, action) => `${KINDS[kind]}.${action}`;
function kindOf(k) { if (!KINDS[k]) fail(400, 'Unknown content type.'); return k; }

/* ---------- HTML sanitising for rich text (article bodies) ---------- */
function sanitizeHtml(html) {
  let s = String(html || '');
  s = s.replace(/<\s*(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base|svg|math)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  s = s.replace(/<\s*\/?\s*(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base|svg|math)\b[^>]*>/gi, '');
  s = s.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  s = s.replace(/\s+(style|srcdoc|formaction)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  s = s.replace(/(href|src)\s*=\s*("|')\s*(javascript|vbscript|data):[^"']*\2/gi, '$1="#"');
  return s;
}
function cleanBody(kind, body, field) {
  const b = v.json(body, field, 300000);
  if (b === undefined) return undefined;
  const out = JSON.parse(JSON.stringify(b));
  if (kind === 'article' && typeof out.body === 'string') out.body = sanitizeHtml(out.body);
  return out;
}
function cleanSeo(seo) {
  const s = v.json(seo, 'SEO', 20000);
  if (s === undefined) return undefined;
  const out = {};
  for (const l of ['en', 'ar']) {
    const x = s[l] && typeof s[l] === 'object' ? s[l] : {};
    out[l] = {
      title: v.str(x.title, `SEO title (${l})`, { max: 120 }) || undefined,
      description: v.str(x.description, `Meta description (${l})`, { max: 320 }) || undefined,
      canonical: x.canonical ? v.url(x.canonical, `Canonical URL (${l})`) : undefined,
      og_title: v.str(x.og_title, `OG title (${l})`, { max: 120 }) || undefined,
      og_description: v.str(x.og_description, `OG description (${l})`, { max: 320 }) || undefined,
      og_image: x.og_image ? v.url(x.og_image, `OG image (${l})`) : undefined,
      og_image_alt: v.str(x.og_image_alt, `OG image alt (${l})`, { max: 200 }) || undefined,
      noindex: x.noindex === true ? true : undefined
    };
    if (out[l].canonical && !/^https:\/\//.test(out[l].canonical)) fail(400, 'Canonical URL must be a full https:// address.');
  }
  return JSON.parse(JSON.stringify(out));
}

/** Read + validate the editable fields present in body. */
async function readEntry(kind, body, ctx) {
  const out = {};
  const has = k => body[k] !== undefined;
  if (has('slug')) out.slug = v.slug(body.slug);
  if (has('title_en')) out.title_en = v.str(body.title_en, 'Title (English)', { min: 1, max: 200, required: true });
  if (has('title_ar')) out.title_ar = v.str(body.title_ar, 'Title (Arabic)', { max: 200 });
  if (has('excerpt_en')) out.excerpt_en = v.str(body.excerpt_en, 'Summary (English)', { max: 1000 });
  if (has('excerpt_ar')) out.excerpt_ar = v.str(body.excerpt_ar, 'Summary (Arabic)', { max: 1000 });
  if (has('body_en')) out.body_en = cleanBody(kind, body.body_en, 'Body (English)');
  if (has('body_ar')) out.body_ar = cleanBody(kind, body.body_ar, 'Body (Arabic)');
  if (has('links')) out.links = v.json(body.links, 'Links', 20000);
  if (has('featured')) out.featured = v.bool(body.featured, 'Featured');
  if (has('category_id')) {
    out.category_id = body.category_id ? v.uuid(body.category_id, 'category') : null;
    if (out.category_id) {
      const c = await db.select('categories', { id: `eq.${out.category_id}`, select: 'id,kind' }, { single: true });
      if (!c || c.kind !== kind) fail(400, 'That category does not belong to this content type.');
    }
  }
  if (has('image_id')) {
    out.image_id = body.image_id ? v.uuid(body.image_id, 'image') : null;
    if (out.image_id && !(await db.select('media', { id: `eq.${out.image_id}`, select: 'id' }, { single: true }))) fail(400, 'That image does not exist.');
  }
  if (has('seo')) {
    if (!ctx.can('seo.edit') && !ctx.can(perm(kind, 'publish'))) fail(403, 'You do not have permission to edit SEO settings.');
    out.seo = cleanSeo(body.seo);
  }
  if (has('tags')) out.tags = (Array.isArray(body.tags) ? body.tags : []).slice(0, 30).map(t => v.uuid(t, 'tag'));
  return out;
}

function publishProblems(kind, e) {
  const p = [];
  if (!e.title_en) p.push('English title');
  if (!e.title_ar) p.push('Arabic title');
  if (!e.excerpt_en) p.push('English summary');
  if (!e.excerpt_ar) p.push('Arabic summary');
  if (kind === 'article') {
    if (!e.body_en || !e.body_en.body) p.push('English article body');
    if (!e.body_ar || !e.body_ar.body) p.push('Arabic article body');
    if (!e.category_id && !(e.links && e.links.cat)) p.push('category');
  }
  if (kind === 'service' && !e.category_id && !(e.links && e.links.group)) p.push('category');
  if (kind === 'project' && !(e.links && e.links.client)) p.push('client name');
  return p;
}

async function setTags(entryId, tags) {
  await db.remove('entry_tags', { entry_id: `eq.${entryId}` });
  if (tags.length) await db.insert('entry_tags', tags.map(t => ({ entry_id: entryId, tag_id: t })), { returning: false });
}

async function loadEntry(id) {
  const e = await db.select('entries', { id: `eq.${v.uuid(id)}`, select: '*,entry_tags(tag_id)' }, { single: true });
  if (!e) fail(404, 'Content not found.');
  e.tags = (e.entry_tags || []).map(t => t.tag_id); delete e.entry_tags;
  return e;
}

/* ---------- page blocks ---------- */
async function loadBlock(id) {
  const b = await db.select('content_blocks', { id: `eq.${v.uuid(id)}`, select: '*' }, { single: true });
  if (!b) fail(404, 'Section not found.');
  return b;
}

module.exports = (api) => {
  /* ===== entries ===== */
  api.get('/api/admin/entries', { auth: true, perm: VIEW_ANY }, async (ctx) => {
    const q = ctx.query;
    const kind = kindOf(q.kind);
    if (!ctx.can(perm(kind, 'view'))) fail(403, 'You do not have permission to view this content.');
    const per = v.int(q.per || 50, 'per', { min: 1, max: 200 });
    const page = v.int(q.page || 1, 'page', { min: 1, max: 1000 });
    const p = { kind: `eq.${kind}`, select: 'id,kind,slug,status,publish_at,sort_order,featured,title_en,title_ar,excerpt_en,category_id,image_id,updated_at,legacy_source,pending,seo', order: 'sort_order,slug', limit: per, offset: (page - 1) * per };
    if (q.status) p.status = `eq.${v.oneOf(q.status, 'status', ENTRY_STATUS)}`;
    if (q.category) p.category_id = `eq.${v.uuid(q.category, 'category')}`;
    if (q.q) { const t = v.str(q.q, 'search', { max: 80 }).replace(/[,()*%\\]/g, ' ').trim(); if (t) p.or = `(title_en.ilike.*${t}*,title_ar.ilike.*${t}*,slug.ilike.*${t}*)`; }
    const { rows, count } = await db.select('entries', p, { count: true });
    return { items: rows.map(r => Object.assign(r, { has_pending: !!r.pending, pending: undefined })), total: count, page, per,
      can: { edit: ctx.can(perm(kind, 'edit')), publish: ctx.can(perm(kind, 'publish')), delete: ctx.can(perm(kind, 'delete')), seo: ctx.can('seo.edit') } };
  });

  api.get('/api/admin/entries/:id', { auth: true, perm: VIEW_ANY }, async (ctx) => {
    const e = await loadEntry(ctx.params.id);
    if (!ctx.can(perm(e.kind, 'view'))) fail(403, 'You do not have permission to view this content.');
    return { entry: e, can: { edit: ctx.can(perm(e.kind, 'edit')), publish: ctx.can(perm(e.kind, 'publish')), delete: ctx.can(perm(e.kind, 'delete')), seo: ctx.can('seo.edit') } };
  });

  api.post('/api/admin/entries', { auth: true, perm: ['services.edit', 'projects.edit', 'articles.edit'] }, async (ctx) => {
    const body = await jsonBody(ctx.req, 600000);
    const kind = kindOf(body.kind);
    if (!ctx.can(perm(kind, 'edit'))) fail(403, 'You do not have permission to create this content.');
    if (!body.slug || !body.title_en) fail(400, 'Slug and English title are required.');
    const row = await readEntry(kind, body, ctx);
    const tags = row.tags; delete row.tags;
    const last = await db.select('entries', { kind: `eq.${kind}`, select: 'sort_order', order: 'sort_order.desc', limit: 1 }, { single: true });
    Object.assign(row, { kind, status: 'draft', sort_order: last ? last.sort_order + 1 : 0, created_by: ctx.user.id, updated_by: ctx.user.id, admin_edited: true });
    if (!row.links) row.links = {};
    if (kind === 'article' && !row.links.published) row.links = Object.assign({ published: new Date().toISOString().slice(0, 10) }, row.links);
    const [created] = await db.insert('entries', [row]);
    if (tags) await setTags(created.id, tags);
    await ctx.audit(`${kind}.create`, { type: 'entry', id: created.id }, { slug: created.slug });
    return { ok: true, id: created.id };
  });

  api.patch('/api/admin/entries/:id', { auth: true, perm: ['services.edit', 'projects.edit', 'articles.edit', 'services.publish', 'projects.publish', 'articles.publish', 'seo.edit'] }, async (ctx) => {
    const e = await loadEntry(ctx.params.id);
    const kind = e.kind;
    const body = await jsonBody(ctx.req, 600000);
    const canEdit = ctx.can(perm(kind, 'edit'));
    const canPublish = ctx.can(perm(kind, 'publish'));
    const contentKeys = Object.keys(body).filter(k => CONTENT_FIELDS.includes(k));
    if (contentKeys.some(k => k !== 'seo') && !canEdit) fail(403, 'You do not have permission to edit this content.');
    if (contentKeys.includes('seo') && !(ctx.can('seo.edit') || canPublish)) fail(403, 'You do not have permission to edit SEO settings.');
    const changes = await readEntry(kind, body, ctx);
    const tags = changes.tags; delete changes.tags;

    // status / scheduling / order: publishers only
    const live = {};
    if (body.status !== undefined && body.status !== e.status) {
      if (!canPublish) fail(403, 'You can save drafts, but publishing needs someone with publish permission.');
      live.status = v.oneOf(body.status, 'status', ENTRY_STATUS);
    }
    if (body.publish_at !== undefined) {
      if (!canPublish) fail(403, 'You cannot schedule content.');
      live.publish_at = v.datetime(body.publish_at, 'Publish date');
    }
    if (body.sort_order !== undefined) {
      if (!canPublish) fail(403, 'You cannot reorder content.');
      live.sort_order = v.int(body.sort_order, 'Order', { min: 0, max: 100000 });
    }
    const isLive = ['published', 'scheduled'].includes(e.status);
    let pending = false;
    if (Object.keys(changes).length && isLive && !canPublish) {
      // Edits to live content by non-publishers wait for review
      const merged = Object.assign({}, e.pending || {}, changes);
      await db.update('entries', { id: `eq.${e.id}` }, { pending: merged, pending_by: ctx.user.id, updated_by: ctx.user.id, admin_edited: true });
      pending = true;
    } else if (Object.keys(changes).length) {
      Object.assign(live, changes);
    }
    if (live.status === 'scheduled' && !(live.publish_at || e.publish_at)) fail(400, 'Choose a date and time to schedule publishing.');
    if (live.status === 'scheduled' && Date.parse(live.publish_at || e.publish_at) <= Date.now()) fail(400, 'The scheduled time must be in the future.');
    if (['published', 'scheduled'].includes(live.status)) {
      const problems = publishProblems(kind, Object.assign({}, e, live));
      if (problems.length) fail(400, `Before publishing, add: ${problems.join(', ')}.`);
      if (kind === 'article' && live.status === 'published') {
        const links = Object.assign({}, live.links || e.links || {});
        if (!links.legacy_image && e.status !== 'published') { links.published = new Date().toISOString().slice(0, 10); links.modified = links.published; }
        live.links = links;
      }
    }
    if (kind === 'article' && isLive && canPublish && (changes.body_en || changes.body_ar || changes.title_en || changes.title_ar) && body.bump_modified !== false) {
      live.links = Object.assign({}, live.links || e.links, { modified: new Date().toISOString().slice(0, 10) });
    }
    if (Object.keys(live).length) {
      live.updated_by = ctx.user.id; live.admin_edited = true;
      await db.update('entries', { id: `eq.${e.id}` }, live);
    }
    if (tags) await setTags(e.id, tags);
    const action = live.status ? `${kind}.${live.status === 'published' ? 'publish' : live.status === 'draft' ? 'unpublish' : live.status}` : pending ? `${kind}.submit_for_review` : `${kind}.update`;
    await ctx.audit(action, { type: 'entry', id: e.id }, { slug: e.slug, fields: Object.keys(changes).concat(Object.keys(live).filter(k => !['updated_by', 'admin_edited'].includes(k))) });
    return { ok: true, pending, message: pending ? 'Saved. Your changes are waiting for someone with publish permission to approve them.' : 'Saved.' };
  });

  api.post('/api/admin/entries/:id/apply-pending', { auth: true, perm: ['services.publish', 'projects.publish', 'articles.publish'] }, async (ctx) => {
    const e = await loadEntry(ctx.params.id);
    if (!ctx.can(perm(e.kind, 'publish'))) fail(403, 'You cannot approve changes for this content.');
    if (!e.pending) fail(400, 'There are no pending changes.');
    const changes = Object.assign({}, e.pending);
    const tags = changes.tags; delete changes.tags;
    if (e.kind === 'article') changes.links = Object.assign({}, changes.links || e.links, { modified: new Date().toISOString().slice(0, 10) });
    await db.update('entries', { id: `eq.${e.id}` }, Object.assign(changes, { pending: null, pending_by: null, updated_by: ctx.user.id, admin_edited: true }));
    if (tags) await setTags(e.id, tags);
    await ctx.audit(`${e.kind}.approve_changes`, { type: 'entry', id: e.id }, { slug: e.slug, fields: Object.keys(e.pending) });
    return { ok: true };
  });

  api.post('/api/admin/entries/:id/discard-pending', { auth: true, perm: ['services.edit', 'projects.edit', 'articles.edit', 'services.publish', 'projects.publish', 'articles.publish'] }, async (ctx) => {
    const e = await loadEntry(ctx.params.id);
    if (!(ctx.can(perm(e.kind, 'publish')) || e.pending_by === ctx.user.id)) fail(403, 'You cannot discard these changes.');
    await db.update('entries', { id: `eq.${e.id}` }, { pending: null, pending_by: null });
    await ctx.audit(`${e.kind}.discard_changes`, { type: 'entry', id: e.id }, { slug: e.slug });
    return { ok: true };
  });

  api.post('/api/admin/entries/reorder', { auth: true, perm: ['services.publish', 'projects.publish', 'articles.publish'] }, async (ctx) => {
    const body = await jsonBody(ctx.req);
    const kind = kindOf(body.kind);
    if (!ctx.can(perm(kind, 'publish'))) fail(403, 'You cannot reorder this content.');
    const ids = (Array.isArray(body.ids) ? body.ids : []).map(x => v.uuid(x));
    if (!ids.length || ids.length > 500) fail(400, 'Nothing to reorder.');
    const rows = await db.select('entries', { id: `in.(${ids.join(',')})`, select: 'id,kind' });
    if (rows.length !== ids.length || rows.some(r => r.kind !== kind)) fail(400, 'Invalid list.');
    for (let i = 0; i < ids.length; i++) await db.update('entries', { id: `eq.${ids[i]}` }, { sort_order: i, admin_edited: true });
    await ctx.audit(`${kind}.reorder`, { type: 'entry' }, { count: ids.length });
    return { ok: true };
  });

  api.del('/api/admin/entries/:id', { auth: true, perm: ['services.delete', 'projects.delete', 'articles.delete'] }, async (ctx) => {
    const e = await loadEntry(ctx.params.id);
    if (!ctx.can(perm(e.kind, 'delete'))) fail(403, 'You cannot delete this content.');
    await db.remove('entries', { id: `eq.${e.id}` });
    await ctx.audit(`${e.kind}.delete`, { type: 'entry', id: e.id }, { slug: e.slug, title: e.title_en });
    return { ok: true };
  });

  /* ===== page sections ===== */
  api.get('/api/admin/pages', { auth: true, perm: ['pages.view', 'pages.edit', 'seo.edit'] }, async (ctx) => {
    const rows = await db.select('content_blocks', { select: '*', order: 'page,sort_order', limit: 1000 });
    return { blocks: rows, can: { edit: ctx.can('pages.edit'), publish: ctx.can('pages.publish'), seo: ctx.can('seo.edit') } };
  });

  api.patch('/api/admin/blocks/:id', { auth: true, perm: ['pages.edit', 'pages.publish', 'seo.edit'] }, async (ctx) => {
    const b = await loadBlock(ctx.params.id);
    const body = await jsonBody(ctx.req, 400000);
    const isSeo = b.block_key === 'seo';
    const canPublish = ctx.can('pages.publish');
    const changes = {};
    if (body.data_en !== undefined || body.data_ar !== undefined) {
      if (isSeo ? !(ctx.can('seo.edit') || ctx.can('pages.edit')) : !ctx.can('pages.edit')) fail(403, 'You do not have permission to edit this section.');
      if (body.data_en !== undefined) changes.data_en = v.json(body.data_en, 'English content', 300000);
      if (body.data_ar !== undefined) changes.data_ar = v.json(body.data_ar, 'Arabic content', 300000);
    }
    const live = {};
    if (body.published !== undefined && body.published !== b.published) {
      if (!canPublish) fail(403, 'Publishing sections needs publish permission.');
      if (b.page === 'home' && b.block_key === 'hero' && body.published === false) fail(400, 'The homepage hero holds the page heading and cannot be hidden.');
      if (!(b.page === 'home' || b.page === 'about')) fail(400, 'Only homepage and About page sections can be shown or hidden.');
      live.published = v.bool(body.published, 'published');
    }
    if (body.sort_order !== undefined) { if (!canPublish) fail(403, 'Reordering sections needs publish permission.'); live.sort_order = v.int(body.sort_order, 'Order', { min: -10, max: 1000 }); }
    let pending = false;
    if (Object.keys(changes).length) {
      if (b.published && !canPublish && !isSeo) {
        const merged = Object.assign({}, b.pending || {}, changes);
        await db.update('content_blocks', { id: `eq.${b.id}` }, { pending: merged, pending_by: ctx.user.id, updated_by: ctx.user.id, admin_edited: true });
        pending = true;
      } else Object.assign(live, changes);
    }
    if (Object.keys(live).length) await db.update('content_blocks', { id: `eq.${b.id}` }, Object.assign(live, { updated_by: ctx.user.id, admin_edited: true }));
    await ctx.audit(pending ? 'page.submit_for_review' : live.published !== undefined ? (live.published ? 'page.section_shown' : 'page.section_hidden') : 'page.update', { type: 'content_block', id: b.id }, { page: b.page, block: b.block_key });
    return { ok: true, pending, message: pending ? 'Saved. Your changes are waiting for approval by someone with publish permission.' : 'Saved.' };
  });

  api.post('/api/admin/blocks/:id/apply-pending', { auth: true, perm: ['pages.publish'] }, async (ctx) => {
    const b = await loadBlock(ctx.params.id);
    if (!b.pending) fail(400, 'There are no pending changes.');
    await db.update('content_blocks', { id: `eq.${b.id}` }, Object.assign({}, b.pending, { pending: null, pending_by: null, updated_by: ctx.user.id, admin_edited: true }));
    await ctx.audit('page.approve_changes', { type: 'content_block', id: b.id }, { page: b.page, block: b.block_key });
    return { ok: true };
  });
  api.post('/api/admin/blocks/:id/discard-pending', { auth: true, perm: ['pages.edit', 'pages.publish'] }, async (ctx) => {
    const b = await loadBlock(ctx.params.id);
    if (!(ctx.can('pages.publish') || b.pending_by === ctx.user.id)) fail(403, 'You cannot discard these changes.');
    await db.update('content_blocks', { id: `eq.${b.id}` }, { pending: null, pending_by: null });
    await ctx.audit('page.discard_changes', { type: 'content_block', id: b.id }, { page: b.page, block: b.block_key });
    return { ok: true };
  });

  api.post('/api/admin/pages/:page/reorder', { auth: true, perm: ['pages.publish'] }, async (ctx) => {
    const page = v.oneOf(ctx.params.page, 'page', ['home', 'about']);
    const body = await jsonBody(ctx.req);
    const keys = Array.isArray(body.order) ? body.order : [];
    const rows = await db.select('content_blocks', { page: `eq.${page}`, select: 'id,block_key' });
    const byKey = Object.fromEntries(rows.map(r => [r.block_key, r.id]));
    if (!keys.length || keys.some(k => !byKey[k])) fail(400, 'Invalid section order.');
    for (let i = 0; i < keys.length; i++) await db.update('content_blocks', { id: `eq.${byKey[keys[i]]}` }, { sort_order: i, updated_by: ctx.user.id, admin_edited: true });
    await ctx.audit('page.reorder', { type: 'page', id: page }, { order: keys });
    return { ok: true };
  });

  /* ===== categories & tags ===== */
  api.get('/api/admin/categories', { auth: true, perm: VIEW_ANY }, async (ctx) => {
    const p = { select: '*', order: 'kind,sort_order,name_en' };
    if (ctx.query.kind) p.kind = `eq.${kindOf(ctx.query.kind)}`;
    return { items: await db.select('categories', p) };
  });
  api.post('/api/admin/categories', { auth: true, perm: ['services.edit', 'projects.edit', 'articles.edit'] }, async (ctx) => {
    const body = await jsonBody(ctx.req);
    const kind = kindOf(body.kind);
    if (!ctx.can(perm(kind, 'publish'))) fail(403, 'Creating categories needs publish permission for this content type.');
    const row = { kind, slug: v.slug(body.slug), name_en: v.str(body.name_en, 'Name (English)', { max: 80, required: true }), name_ar: v.str(body.name_ar, 'Name (Arabic)', { max: 80 }), sort_order: v.int(body.sort_order, 'Order', { min: 0, max: 1000 }) || 0 };
    const [c] = await db.insert('categories', [row]);
    await ctx.audit('category.create', { type: 'category', id: c.id }, { kind, slug: c.slug });
    return { ok: true, id: c.id };
  });
  api.patch('/api/admin/categories/:id', { auth: true, perm: ['services.publish', 'projects.publish', 'articles.publish'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    const c = await db.select('categories', { id: `eq.${id}`, select: '*' }, { single: true });
    if (!c) fail(404, 'Category not found.');
    if (!ctx.can(perm(c.kind, 'publish'))) fail(403, 'You cannot edit these categories.');
    const body = await jsonBody(ctx.req);
    const patch = {};
    if (body.name_en !== undefined) patch.name_en = v.str(body.name_en, 'Name (English)', { max: 80, required: true });
    if (body.name_ar !== undefined) patch.name_ar = v.str(body.name_ar, 'Name (Arabic)', { max: 80 });
    if (body.sort_order !== undefined) patch.sort_order = v.int(body.sort_order, 'Order', { min: 0, max: 1000 });
    await db.update('categories', { id: `eq.${id}` }, patch);
    await ctx.audit('category.update', { type: 'category', id }, patch);
    return { ok: true };
  });
  api.del('/api/admin/categories/:id', { auth: true, perm: ['services.delete', 'projects.delete', 'articles.delete'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    const c = await db.select('categories', { id: `eq.${id}`, select: '*' }, { single: true });
    if (!c) fail(404, 'Category not found.');
    if (!ctx.can(perm(c.kind, 'delete'))) fail(403, 'You cannot delete these categories.');
    const used = await db.count('entries', { category_id: `eq.${id}` });
    if (used) fail(409, `This category is used by ${used} item(s). Move them first.`);
    await db.remove('categories', { id: `eq.${id}` });
    await ctx.audit('category.delete', { type: 'category', id }, { slug: c.slug });
    return { ok: true };
  });
  api.get('/api/admin/tags', { auth: true, perm: VIEW_ANY }, async () => ({ items: await db.select('tags', { select: '*', order: 'name_en' }) }));
  api.post('/api/admin/tags', { auth: true, perm: ['articles.edit'] }, async (ctx) => {
    const body = await jsonBody(ctx.req);
    const [t] = await db.insert('tags', [{ slug: v.slug(body.slug), name_en: v.str(body.name_en, 'Name (English)', { max: 60, required: true }), name_ar: v.str(body.name_ar, 'Name (Arabic)', { max: 60 }) }]);
    await ctx.audit('tag.create', { type: 'tag', id: t.id }, { slug: t.slug });
    return { ok: true, id: t.id };
  });
  api.del('/api/admin/tags/:id', { auth: true, perm: ['articles.publish'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    await db.remove('tags', { id: `eq.${id}` });
    await ctx.audit('tag.delete', { type: 'tag', id });
    return { ok: true };
  });

  /* ===== preview (renders with the real site templates, including drafts and pending edits) ===== */
  api.get('/api/admin/preview', { auth: true, perm: ['pages.view', 'services.view', 'projects.view', 'articles.view'] }, async (ctx) => {
    const q = ctx.query;
    const lang = q.lang === 'ar' ? 'ar' : 'en';
    const source = require('../../scripts/site/source');
    const { buildSite } = require('../../scripts/build_site');
    let rel;
    let target = null;
    if (q.entry) {
      target = await loadEntry(q.entry);
      if (!ctx.can(perm(target.kind, 'view'))) fail(403, 'You cannot preview this content.');
      const dir = { service: 'services', project: 'work', article: 'blog' }[target.kind];
      const slug = (target.pending && target.pending.slug) || target.slug;
      rel = target.kind === 'project' ? `${lang}/work/${slug}/index.html` : `${lang}/${dir}/${slug}.html`;
    } else {
      const page = v.oneOf(q.page || 'home', 'page', ['home', 'services_hub', 'blog_hub', 'work_hub', 'contact', 'careers', 'about']);
      rel = { home: lang === 'en' ? 'index.html' : 'ar/index.html', services_hub: `${lang}/services/index.html`, blog_hub: `${lang}/blog/index.html`, work_hub: `${lang}/work/index.html`, contact: `${lang}/contact/index.html`, careers: `${lang}/careers/index.html`, about: `${lang}/about/index.html` }[page];
    }
    const content = await source.loadFromDb({
      includeAll: true,
      mutate: rows => {
        rows.blocks = rows.blocks.map(b => (b.pending ? Object.assign({}, b, b.pending) : b));
        if (q.page === 'about') rows.blocks = rows.blocks.map(b => (b.page === 'about' && b.block_key === 'intro' ? Object.assign({}, b, { published: true }) : b));
        rows.entries = rows.entries.map(e => {
          if (target && e.id === target.id) return Object.assign({}, e, e.pending || {}, { _preview: true, status: 'published' });
          return e;
        });
      }
    });
    const { files } = buildSite(content, { collect: true });
    let html = files[rel];
    if (!html) fail(404, 'This page has nothing to preview yet.');
    html = html.replace(/<body([^>]*)>/, '<body$1>\n<div style="position:sticky;top:0;z-index:9999;background:#B8893B;color:#1b0b10;font:700 14px/1.4 system-ui,sans-serif;padding:8px 16px;text-align:center">Preview — not published. Drafts and changes awaiting approval are shown.</div>');
    html = html.replace('<meta name="robots" content="', '<meta name="robots" content="noindex, nofollow, ');
    await ctx.audit('content.preview', { type: target ? 'entry' : 'page', id: target ? target.id : q.page || 'home' }, { lang });
    return { __raw: true, body: html, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'none'; object-src 'none'", 'X-Frame-Options': 'SAMEORIGIN' } };
  });
};

module.exports.sanitizeHtml = sanitizeHtml;
module.exports.KINDS = KINDS;
