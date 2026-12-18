'use strict';
const { db, storage } = require('../supabase');
const { fail, jsonBody } = require('../http');
const v = require('../validate');

const STATUSES = ['new', 'under_review', 'shortlisted', 'interview', 'hired', 'rejected'];
const VIEW = ['applications.view', 'applications.view_assigned'];

function scope(ctx) {
  if (ctx.can('applications.view')) return { all: true };
  if (ctx.can('applications.view_assigned')) return { all: false, userId: ctx.user.id };
  fail(403, 'You do not have permission to view applications.');
}
/** Load one application the user is allowed to see (404 otherwise, so hidden rows are not revealed). */
async function loadVisible(ctx, id) {
  const s = scope(ctx);
  const row = await db.select('applications', { id: `eq.${v.uuid(id)}`, select: '*,applicants(*),vacancies(id,slug,title_en,title_ar)' }, { single: true });
  if (!row || (!s.all && row.assigned_to !== s.userId)) fail(404, 'Application not found.');
  return row;
}
function listFilters(ctx, q) {
  const s = scope(ctx);
  const p = {};
  if (!s.all) p.assigned_to = `eq.${s.userId}`;
  if (q.status) p.status = `eq.${v.oneOf(q.status, 'status', STATUSES)}`;
  if (q.vacancy) p.vacancy_id = `eq.${v.uuid(q.vacancy, 'vacancy')}`;
  if (q.assigned === 'me') p.assigned_to = `eq.${ctx.user.id}`;
  else if (q.assigned === 'none' && s.all) p.assigned_to = 'is.null';
  else if (q.assigned && s.all) p.assigned_to = `eq.${v.uuid(q.assigned, 'assigned')}`;
  p.archived = q.archived === '1' ? 'eq.true' : q.archived === 'all' ? undefined : 'eq.false';
  const and = [];
  if (q.from) and.push(`created_at.gte.${v.date(q.from, 'from')}T00:00:00+08:00`);
  if (q.to) and.push(`created_at.lte.${v.date(q.to, 'to')}T23:59:59+08:00`);
  if (and.length) p.and = `(${and.join(',')})`;
  if (q.q) {
    const term = v.str(q.q, 'search', { max: 80 }).replace(/[,()*%\\]/g, ' ').trim();
    if (term) p.or = `(full_name.ilike.*${term}*,email.ilike.*${term}*,position_label.ilike.*${term}*,country.ilike.*${term}*)`;
  }
  return p;
}
const csvCell = x => {
  let s = x === null || x === undefined ? '' : Array.isArray(x) ? x.join('; ') : String(x);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // neutralise spreadsheet formulas
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

module.exports = (api) => {
  api.get('/api/admin/applications', { auth: true, perm: VIEW }, async (ctx) => {
    const q = ctx.query;
    const per = Math.min(v.int(q.per || 25, 'per', { min: 1, max: 100 }), 100);
    const page = v.int(q.page || 1, 'page', { min: 1, max: 10000 });
    const sortable = { created_at: 1, full_name: 1, status: 1 };
    const sort = sortable[q.sort] ? q.sort : 'created_at';
    const dir = q.dir === 'asc' ? 'asc' : 'desc';
    const p = Object.assign(listFilters(ctx, q), { select: '*', order: `${sort}.${dir}`, limit: per, offset: (page - 1) * per });
    const { rows, count } = await db.select('admin_application_list', p, { count: true });
    return { items: rows, total: count, page, per };
  });

  api.get('/api/admin/applications/export', { auth: true, perm: ['applications.export'] }, async (ctx) => {
    const p = Object.assign(listFilters(ctx, ctx.query), { select: '*', order: 'created_at.desc', limit: 5000 });
    const rows = await db.select('admin_application_list', p);
    const ids = rows.map(r => r.id);
    const extra = {};
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = await db.select('applications', { id: `in.(${ids.slice(i, i + 200).join(',')})`, select: 'id,motivation,links' });
      chunk.forEach(c => { extra[c.id] = c; });
    }
    const cols = ['created_at', 'full_name', 'email', 'phone', 'country', 'vacancy_title', 'position_label', 'languages', 'status', 'assigned_email', 'archived', 'has_cv', 'has_letter', 'has_photo'];
    const lines = [cols.concat(['portfolio', 'motivation']).join(',')];
    for (const r of rows) lines.push(cols.map(c => csvCell(r[c])).concat([csvCell((extra[r.id] && extra[r.id].links && extra[r.id].links.portfolio) || ''), csvCell(extra[r.id] && extra[r.id].motivation)]).join(','));
    await ctx.audit('application.export', { type: 'application' }, { count: rows.length, filters: ctx.query });
    return { __raw: true, body: '\ufeff' + lines.join('\r\n'), headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="applications-${new Date().toISOString().slice(0, 10)}.csv"` } };
  });

  api.get('/api/admin/applications/:id', { auth: true, perm: VIEW }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const [history, notes] = await Promise.all([
      db.select('application_status_history', { application_id: `eq.${row.id}`, select: 'id,from_status,to_status,changed_at,admin_users(email,full_name)', order: 'changed_at.asc' }),
      db.select('application_notes', { application_id: `eq.${row.id}`, select: 'id,body,created_at,author_id,admin_users(email,full_name)', order: 'created_at.asc' })
    ]);
    const canDownload = ctx.can('applications.download');
    await ctx.audit('application.view', { type: 'application', id: row.id });
    return {
      application: Object.assign({}, row, { source_ip_hash: undefined, cv_path: undefined, letter_path: undefined, photo_path: undefined,
        documents: { cv: !!row.cv_path, letter: !!row.letter_path, photo: !!row.photo_path } }),
      history, notes, can_download: canDownload, can_edit: ctx.can('applications.edit'), can_assign: ctx.can('applications.view') && ctx.can('applications.edit'), can_delete: ctx.can('applications.delete')
    };
  });

  api.get('/api/admin/applications/:id/documents/:kind', { auth: true, perm: ['applications.download'] }, async (ctx) => {
    const kind = v.oneOf(ctx.params.kind, 'document', ['cv', 'letter', 'photo']);
    const row = await loadVisible(ctx, ctx.params.id);
    const path = row[`${kind}_path`];
    if (!path) fail(404, 'This document was not uploaded.');
    const disposition = ctx.query.download === '1';
    const ext = path.split('.').pop();
    const fname = `${(row.applicants.full_name || 'applicant').replace(/[^\w-]+/g, '-').slice(0, 40)}-${kind}.${ext}`;
    const url = await storage.signedUrl('applicant-docs', path, 60, disposition ? fname : undefined);
    await ctx.audit(disposition ? 'application.document_download' : 'application.document_preview', { type: 'application', id: row.id }, { kind });
    return { url, expires_in: 60 };
  });

  api.patch('/api/admin/applications/:id', { auth: true, perm: ['applications.edit', 'applications.delete'] }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const body = await jsonBody(ctx.req);
    const patch = {};
    if (body.status !== undefined) {
      if (!ctx.can('applications.edit')) fail(403, 'You cannot change application status.');
      patch.status = v.oneOf(body.status, 'status', STATUSES);
    }
    if (body.assigned_to !== undefined) {
      if (!(ctx.can('applications.view') && ctx.can('applications.edit'))) fail(403, 'You cannot assign applications.');
      if (body.assigned_to === null) patch.assigned_to = null;
      else {
        const uid = v.uuid(body.assigned_to, 'assignee');
        const u = await db.select('admin_users', { id: `eq.${uid}`, select: 'id,status' }, { single: true });
        if (!u || u.status === 'suspended') fail(400, 'That team member cannot be assigned.');
        patch.assigned_to = uid;
      }
    }
    if (body.archived !== undefined) {
      if (!ctx.can('applications.delete')) fail(403, 'You cannot archive applications.');
      patch.archived = v.bool(body.archived, 'archived');
    }
    if (!Object.keys(patch).length) fail(400, 'Nothing to change.');
    await db.update('applications', { id: `eq.${row.id}` }, patch);
    if (patch.status && patch.status !== row.status) {
      await db.insert('application_status_history', [{ application_id: row.id, from_status: row.status, to_status: patch.status, changed_by: ctx.user.id }], { returning: false });
      await ctx.audit('application.status', { type: 'application', id: row.id }, { from: row.status, to: patch.status });
    }
    if (patch.assigned_to !== undefined && patch.assigned_to !== row.assigned_to) await ctx.audit('application.assign', { type: 'application', id: row.id }, { from: row.assigned_to, to: patch.assigned_to });
    if (patch.archived !== undefined && patch.archived !== row.archived) await ctx.audit(patch.archived ? 'application.archive' : 'application.unarchive', { type: 'application', id: row.id });
    return { ok: true };
  });

  api.post('/api/admin/applications/:id/notes', { auth: true, perm: ['applications.edit'] }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const body = await jsonBody(ctx.req);
    const text = v.str(body.body, 'Note', { min: 1, max: 5000, required: true });
    const [note] = await db.insert('application_notes', [{ application_id: row.id, author_id: ctx.user.id, body: text }]);
    await ctx.audit('application.note', { type: 'application', id: row.id }, { note_id: note.id });
    return { ok: true, note };
  });

  api.del('/api/admin/applications/:id', { auth: true, perm: ['applications.delete'] }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const paths = [row.cv_path, row.letter_path, row.photo_path].filter(Boolean);
    if (paths.length) await storage.remove('applicant-docs', paths);
    await db.remove('applications', { id: `eq.${row.id}` });
    const others = await db.count('applications', { applicant_id: `eq.${row.applicant_id}` });
    if (!others) await db.remove('applicants', { id: `eq.${row.applicant_id}` });
    await ctx.audit('application.delete', { type: 'application', id: row.id }, { applicant: row.applicants && row.applicants.email ? '[redacted]' : null, files: paths.length });
    return { ok: true };
  });
};
module.exports.STATUSES = STATUSES;
