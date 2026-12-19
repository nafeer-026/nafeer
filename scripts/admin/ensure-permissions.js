#!/usr/bin/env node
/**
 * Make sure the achievements permissions exist in the permission catalogue (table permissions), so they show up
 * in Admin → Roles & permissions. Insert-only and idempotent. The first time they are created, they are granted
 * to the Co-Founder and HR Manager roles (managers who record achievements); later changes made in the admin
 * are never overridden. Migration 0006 does the same in SQL.
 *
 * Runs automatically during the production build (scripts/build_site.js) and can be run by hand:
 *   SUPABASE_URL=… SUPABASE_SERVICE_KEY=… node scripts/admin/ensure-permissions.js
 */
'use strict';
const PERMISSIONS = [
  { key: 'achievements.view', module: 'team', description: 'View every team member’s achievements' },
  { key: 'achievements.manage', module: 'team', description: 'Add, edit and delete team achievements' }
];
const DEFAULT_GRANTS = { 'Co-Founder': ['achievements.view', 'achievements.manage'], 'HR Manager': ['achievements.view', 'achievements.manage'] };

async function ensurePermissions({ log = console.log } = {}) {
  const { db } = require('../../server/supabase');
  const have = new Set((await db.select('permissions', { key: `in.(${PERMISSIONS.map(p => p.key).join(',')})`, select: 'key' })).map(r => r.key));
  const missing = PERMISSIONS.filter(p => !have.has(p.key));
  if (missing.length) {
    await db.insert('permissions', missing, { upsert: true, onConflict: 'key', ignoreDuplicates: true, returning: false });
    const roles = await db.select('roles', { name: `in.(${Object.keys(DEFAULT_GRANTS).map(n => `"${n}"`).join(',')})`, select: 'id,name' });
    const rows = [];
    for (const r of roles) for (const k of DEFAULT_GRANTS[r.name]) if (missing.some(m => m.key === k)) rows.push({ role_id: r.id, permission_key: k });
    if (rows.length) await db.insert('role_permissions', rows, { upsert: true, onConflict: 'role_id,permission_key', ignoreDuplicates: true, returning: false });
  }
  log(`Permissions: ${missing.length ? 'created ' + missing.map(p => p.key).join(', ') : 'achievements permissions present'}.`);
  return { created: missing.map(p => p.key) };
}
module.exports = { ensurePermissions, PERMISSIONS, DEFAULT_GRANTS };
if (require.main === module) ensurePermissions().catch(e => { console.error('ensure-permissions failed:', e.message); process.exit(1); });
