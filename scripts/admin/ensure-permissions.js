#!/usr/bin/env node
/**
 * Make sure newer permissions exist in the permission catalogue (table permissions), so they show up in
 * Admin → Roles & permissions, and that the optional starter roles exist. Insert-only and idempotent:
 *   - a permission is created once; the first time, it is granted to the roles in DEFAULT_GRANTS
 *   - a starter role is created once (with its permissions); if it already exists it is left exactly as it is
 * Changes made later in the admin are never overridden. Migrations 0006, 0007 and 0008 do the same in SQL.
 *
 * Runs automatically during the production build (scripts/build_site.js) and can be run by hand:
 *   SUPABASE_URL=… SUPABASE_SERVICE_KEY=… node scripts/admin/ensure-permissions.js
 */
'use strict';
const PERMISSIONS = [
  { key: 'achievements.view', module: 'team', description: 'View every team member’s achievements' },
  { key: 'achievements.manage', module: 'team', description: 'Add, edit and delete team achievements' },
  { key: 'recruitment.interview', module: 'recruitment', description: 'Schedule interviews (Google Meet) and send interview and assessment emails' },
  { key: 'seo.view', module: 'seo', description: 'View the SEO overview and Google Search Console rankings (read only)' },
  { key: 'analytics.view', module: 'analytics', description: 'View analytics and reports' },
  { key: 'leads.view', module: 'leads', description: 'View website enquiries (leads) and export them as CSV' },
  { key: 'leads.manage', module: 'leads', description: 'Update leads: status, assignment, notes, delete' }
];
const DEFAULT_GRANTS = {
  'Co-Founder': ['achievements.view', 'achievements.manage', 'recruitment.interview', 'seo.view', 'leads.view', 'leads.manage'],
  'HR Manager': ['achievements.view', 'achievements.manage', 'recruitment.interview'],
  'Marketing Manager': ['seo.view', 'leads.view']
};
/** Optional ready-made roles for giving someone limited access. Created only when missing. */
const STARTER_ROLES = [
  { name: 'Analytics Viewer', description: 'Read-only: dashboard, analytics (Clarity, Search Console) and the SEO overview', permissions: ['dashboard.view', 'analytics.view', 'seo.view'] },
  { name: 'Applications Viewer', description: 'Read-only: every application, CVs and documents, vacancies', permissions: ['dashboard.view', 'applications.view', 'applications.download', 'vacancies.view'] },
  { name: 'Interviewer', description: 'Applications assigned to them: open CVs, update status, schedule interviews and send assessments', permissions: ['dashboard.view', 'applications.view_assigned', 'applications.edit', 'applications.download', 'recruitment.interview', 'vacancies.view'] },
  { name: 'Leads Manager', description: 'Website enquiries: view, assign, update status, add notes and export leads', permissions: ['dashboard.view', 'leads.view', 'leads.manage'] }
];

async function ensurePermissions({ log = console.log, db: dbOverride } = {}) {
  const db = dbOverride || require('../../server/supabase').db;
  const have = new Set((await db.select('permissions', { key: `in.(${PERMISSIONS.map(p => p.key).join(',')})`, select: 'key' })).map(r => r.key));
  const missing = PERMISSIONS.filter(p => !have.has(p.key));
  if (missing.length) {
    await db.insert('permissions', missing, { upsert: true, onConflict: 'key', ignoreDuplicates: true, returning: false });
    const roles = await db.select('roles', { name: `in.(${Object.keys(DEFAULT_GRANTS).map(n => `"${n}"`).join(',')})`, select: 'id,name' });
    const rows = [];
    for (const r of roles) for (const k of DEFAULT_GRANTS[r.name] || []) if (missing.some(m => m.key === k)) rows.push({ role_id: r.id, permission_key: k });
    if (rows.length) await db.insert('role_permissions', rows, { upsert: true, onConflict: 'role_id,permission_key', ignoreDuplicates: true, returning: false });
  }
  const existingRoles = new Set((await db.select('roles', { name: `in.(${STARTER_ROLES.map(r => `"${r.name}"`).join(',')})`, select: 'name' })).map(r => r.name));
  const newRoles = STARTER_ROLES.filter(r => !existingRoles.has(r.name));
  for (const r of newRoles) {
    const created = await db.insert('roles', [{ name: r.name, description: r.description, is_system: false }], { upsert: true, onConflict: 'name', ignoreDuplicates: true });
    const id = created && created[0] && created[0].id;
    if (id) await db.insert('role_permissions', r.permissions.map(k => ({ role_id: id, permission_key: k })), { upsert: true, onConflict: 'role_id,permission_key', ignoreDuplicates: true, returning: false });
  }
  log(`Permissions: ${missing.length ? 'created ' + missing.map(p => p.key).join(', ') : 'all present'}; starter roles: ${newRoles.length ? 'created ' + newRoles.map(r => r.name).join(', ') : 'present'}.`);
  return { created: missing.map(p => p.key), roles: newRoles.map(r => r.name) };
}
module.exports = { ensurePermissions, PERMISSIONS, DEFAULT_GRANTS, STARTER_ROLES };
if (require.main === module) ensurePermissions().catch(e => { console.error('ensure-permissions failed:', e.message); process.exit(1); });
