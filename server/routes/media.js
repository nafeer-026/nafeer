'use strict';
/** Media library (public-media bucket): upload, list, folders, alt text, replace, delete with usage check. */
const crypto = require('crypto');
const { db, storage } = require('../supabase');
const { fail, jsonBody, multipartBody } = require('../http');
const v = require('../validate');
const { sniff, imageSize, safeName } = require('../files');

const BUCKET = 'public-media';
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
const MAX = Math.floor(4.2 * 1024 * 1024); // Vercel request body limit

const withUrl = m => Object.assign(m, { url: storage.publicUrl(m.bucket, m.path) + (m.version > 1 ? `?v=${m.version}` : '') });
function folderOf(x) {
  const f = v.str(x || '/', 'Folder', { max: 80 }) || '/';
  const clean = '/' + f.split('/').map(s => s.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '')).filter(Boolean).join('/');
  return clean === '/' ? '/' : clean;
}
async function readUpload(req) {
  const { fields, files } = await multipartBody(req, MAX + 64 * 1024);
  const file = files.file;
  if (!file) fail(400, 'Choose a file to upload.');
  if (file.data.length > MAX) fail(413, 'Files must be 4 MB or smaller.');
  const t = sniff(file.data);
  if (!t || !TYPES.includes(t.mime)) fail(400, 'Only JPG, PNG, WEBP, GIF images and PDF files can be uploaded.');
  const f = k => (fields[k] && fields[k][0]) || undefined;
  return { file, t, f, size: t.mime.startsWith('image/') ? imageSize(file.data, t.mime) : { width: null, height: null } };
}
/** Where is this media item used? (entries.image_id, links.images, page sections, settings, SEO og images) */
async function usage(m) {
  const url = storage.publicUrl(m.bucket, m.path);
  const [byImage, entries, blocks, settings] = await Promise.all([
    db.select('entries', { image_id: `eq.${m.id}`, select: 'id,kind,slug,title_en' }),
    db.select('entries', { select: 'id,kind,slug,title_en,links,seo,body_en,body_ar', limit: 5000 }),
    db.select('content_blocks', { select: 'id,page,block_key,data_en,data_ar' }),
    db.select('site_settings', { select: 'key,value' })
  ]);
  const hit = o => { const s = JSON.stringify(o || ''); return s.includes(m.id) || s.includes(m.path) || s.includes(url); };
  const refs = byImage.map(e => ({ type: e.kind, id: e.id, label: e.title_en || e.slug }));
  for (const e of entries) if (!refs.some(r => r.id === e.id) && hit([e.links, e.seo, e.body_en, e.body_ar])) refs.push({ type: e.kind, id: e.id, label: e.title_en || e.slug });
  for (const b of blocks) if (hit([b.data_en, b.data_ar])) refs.push({ type: 'page', id: b.id, label: `${b.page} / ${b.block_key}` });
  for (const s of settings) if (hit(s.value)) refs.push({ type: 'setting', id: s.key, label: `Settings: ${s.key}` });
  return refs;
}

module.exports = (api) => {
  api.get('/api/admin/media', { auth: true, perm: ['media.view'] }, async (ctx) => {
    const q = ctx.query;
    const per = v.int(q.per || 48, 'per', { min: 1, max: 200 });
    const page = v.int(q.page || 1, 'page', { min: 1, max: 1000 });
    const p = { select: '*', order: 'created_at.desc', limit: per, offset: (page - 1) * per };
    if (q.folder) p.folder = `eq.${folderOf(q.folder)}`;
    if (q.type === 'image') p.mime_type = 'like.image/*';
    if (q.type === 'pdf') p.mime_type = 'eq.application/pdf';
    if (q.q) { const t = v.str(q.q, 'search', { max: 80 }).replace(/[,()*%\\]/g, ' ').trim(); if (t) p.or = `(path.ilike.*${t}*,alt_en.ilike.*${t}*,alt_ar.ilike.*${t}*,title.ilike.*${t}*)`; }
    const [{ rows, count }, folders] = await Promise.all([db.select('media', p, { count: true }), db.select('media', { select: 'folder', limit: 5000 })]);
    return { items: rows.map(withUrl), total: count, page, per, folders: [...new Set(['/'].concat(folders.map(f => f.folder || '/')))].sort(), can: { upload: ctx.can('media.upload'), delete: ctx.can('media.delete') } };
  });

  api.post('/api/admin/media', { auth: true, perm: ['media.upload'] }, async (ctx) => {
    const { file, t, f, size } = await readUpload(ctx.req);
    const folder = folderOf(f('folder'));
    const base = safeName(file.filename).replace(/\.[a-z0-9]+$/i, '');
    const path = `${folder === '/' ? '' : folder.slice(1) + '/'}${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}-${base}.${t.ext}`;
    await storage.upload(BUCKET, path, file.data, t.mime, { cacheControl: '31536000' });
    let row;
    try {
      [row] = await db.insert('media', [{ bucket: BUCKET, path, mime_type: t.mime, size_bytes: file.data.length, width: size.width, height: size.height, folder,
        alt_en: v.str(f('alt_en'), 'Alt text (English)', { max: 300 }), alt_ar: v.str(f('alt_ar'), 'Alt text (Arabic)', { max: 300 }), title: v.str(f('title'), 'Title', { max: 200 }) || file.filename.slice(0, 200), uploaded_by: ctx.user.id }]);
    } catch (e) { await storage.remove(BUCKET, [path]).catch(() => {}); throw e; }
    await ctx.audit('media.upload', { type: 'media', id: row.id }, { path, size: file.data.length, mime: t.mime });
    return { ok: true, item: withUrl(row) };
  });

  api.get('/api/admin/media/:id/usage', { auth: true, perm: ['media.view'] }, async (ctx) => {
    const m = await db.select('media', { id: `eq.${v.uuid(ctx.params.id)}`, select: '*' }, { single: true });
    if (!m) fail(404, 'Media not found.');
    return { usage: await usage(m) };
  });

  api.patch('/api/admin/media/:id', { auth: true, perm: ['media.upload'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    const body = await jsonBody(ctx.req);
    const patch = {};
    if (body.alt_en !== undefined) patch.alt_en = v.str(body.alt_en, 'Alt text (English)', { max: 300 });
    if (body.alt_ar !== undefined) patch.alt_ar = v.str(body.alt_ar, 'Alt text (Arabic)', { max: 300 });
    if (body.title !== undefined) patch.title = v.str(body.title, 'Title', { max: 200 });
    if (body.caption !== undefined) patch.caption = v.str(body.caption, 'Caption', { max: 500 });
    if (body.folder !== undefined) patch.folder = folderOf(body.folder);
    const [row] = await db.update('media', { id: `eq.${id}` }, patch);
    if (!row) fail(404, 'Media not found.');
    await ctx.audit('media.update', { type: 'media', id }, { fields: Object.keys(patch) });
    return { ok: true, item: withUrl(row) };
  });

  api.post('/api/admin/media/:id/replace', { auth: true, perm: ['media.upload'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    const m = await db.select('media', { id: `eq.${id}`, select: '*' }, { single: true });
    if (!m) fail(404, 'Media not found.');
    const { file, t, size } = await readUpload(ctx.req);
    if (t.mime.startsWith('image/') !== m.mime_type.startsWith('image/')) fail(400, 'Replace an image with an image, or a PDF with a PDF.');
    // same path keeps every link valid; ?v= cache-busts it in generated pages
    const path = t.mime === m.mime_type ? m.path : m.path.replace(/\.[a-z0-9]+$/i, '.' + t.ext);
    await storage.upload(BUCKET, path, file.data, t.mime, { upsert: true, cacheControl: '31536000' });
    if (path !== m.path) await storage.remove(BUCKET, [m.path]).catch(() => {});
    const [row] = await db.update('media', { id: `eq.${id}` }, { path, mime_type: t.mime, size_bytes: file.data.length, width: size.width, height: size.height, version: (m.version || 1) + 1 });
    await ctx.audit('media.replace', { type: 'media', id }, { path, size: file.data.length });
    return { ok: true, item: withUrl(row) };
  });

  api.del('/api/admin/media/:id', { auth: true, perm: ['media.delete'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    const m = await db.select('media', { id: `eq.${id}`, select: '*' }, { single: true });
    if (!m) fail(404, 'Media not found.');
    const refs = await usage(m);
    if (refs.length && ctx.query.force !== '1') fail(409, `This file is used in ${refs.length} place(s). Deleting it will break those images.`, { usage: refs });
    await db.update('entries', { image_id: `eq.${id}` }, { image_id: null }).catch(() => {});
    await db.remove('media', { id: `eq.${id}` });
    await storage.remove(BUCKET, [m.path]).catch(() => {});
    await ctx.audit('media.delete', { type: 'media', id }, { path: m.path, forced: refs.length > 0 });
    return { ok: true };
  });
};
