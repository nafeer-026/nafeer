'use strict';
const config = require('../config');
const { db, auth } = require('../supabase');
const { fail, jsonBody } = require('../http');
const rbac = require('../rbac');
const v = require('../validate');
const { limit } = require('../ratelimit');

const PRIV = rbac.PRIVILEGED;

async function rolePerms(roleIds) {
  if (!roleIds.length) return [];
  const rows = await db.select('role_permissions', { role_id: `in.(${roleIds.join(',')})`, select: 'permission_key' });
  return [...new Set(rows.map(r => r.permission_key))];
}
async function userPerms(userId) {
  const roles = await db.select('user_roles', { user_id: `eq.${userId}`, select: 'role_id' });
  return rolePerms(roles.map(r => r.role_id));
}
async function getTarget(id) {
  const t = await db.select('admin_users', { id: `eq.${v.uuid(id)}`, select: '*' }, { single: true });
  if (!t) fail(404, 'Team member not found.');
  return t;
}
/** Shared guards for any change to another member. */
async function guardTarget(ctx, target) {
  if (target.id === ctx.user.id) fail(403, 'You cannot change your own access. Ask another administrator.');
  if (target.is_super_admin) fail(403, 'The Super Admin account cannot be changed here.');
  if (!ctx.user.is_super_admin) {
    const tp = await userPerms(target.id);
    if (tp.some(p => PRIV.includes(p))) fail(403, 'Only the Super Admin can change members who manage users or roles.');
  }
}
async function guardRoleGrant(ctx, roleIds) {
  if (ctx.user.is_super_admin) return;
  const perms = await rolePerms(roleIds);
  if (perms.some(p => PRIV.includes(p))) fail(403, 'Only the Super Admin can grant roles that manage users or roles.');
}
async function validRoleIds(list) {
  const ids = (Array.isArray(list) ? list : []).map(x => v.uuid(x, 'role'));
  if (ids.length > 20) fail(400, 'Too many roles.');
  if (!ids.length) return [];
  const found = await db.select('roles', { id: `in.(${ids.join(',')})`, select: 'id' });
  if (found.length !== new Set(ids).size) fail(400, 'One of the roles does not exist.');
  return [...new Set(ids)];
}
async function setRoles(userId, roleIds) {
  await db.remove('user_roles', { user_id: `eq.${userId}` });
  if (roleIds.length) await db.insert('user_roles', roleIds.map(r => ({ user_id: userId, role_id: r })), { returning: false });
}

async function sendInvite(email, fullName) {
  const redirect = `${config.siteUrl}/admin/accept-invite/`;
  if (config.inviteDelivery === 'link') {
    const l = await auth.admin.generateLink('invite', email, redirect, { full_name: fullName });
    return { user: l.user || l, link: l.action_link || (l.properties && l.properties.action_link), delivery: 'link' };
  }
  try {
    const u = await auth.admin.invite(email, { full_name: fullName }, redirect);
    return { user: u, delivery: 'email' };
  } catch (e) {
    // Email could not be sent (SMTP not configured / rate limit): fall back to a link the inviter shares.
    console.error('invite email failed, falling back to link', e.message);
    const l = await auth.admin.generateLink('invite', email, redirect, { full_name: fullName });
    return { user: l.user || l, link: l.action_link || (l.properties && l.properties.action_link), delivery: 'link', note: 'The invitation email could not be sent, so share this one-time link with the person directly.' };
  }
}

module.exports = (api) => {
  api.get('/api/admin/users', { auth: true, perm: ['users.view', 'users.manage'] }, async () => {
    const rows = await db.select('admin_users', { select: 'id,email,full_name,status,is_super_admin,last_login_at,created_at,user_roles(roles(id,name,role_permissions(permission_key)))', order: 'created_at.asc' });
    // permissions per role are included so the Team page can say in plain words what each member can access
    return { users: rows.map(r => ({ ...r, roles: (r.user_roles || []).map(x => x.roles).filter(Boolean).map(x => ({ id: x.id, name: x.name, permissions: (x.role_permissions || []).map(p => p.permission_key) })), user_roles: undefined })) };
  });

  api.post('/api/admin/users/invite', { auth: true, perm: ['users.manage'] }, async (ctx) => {
    const body = await jsonBody(ctx.req);
    const email = v.email(body.email);
    const fullName = v.str(body.full_name, 'Full name', { max: 120 });
    const roleIds = await validRoleIds(body.role_ids);
    await guardRoleGrant(ctx, roleIds);
    await limit('invite_send', ctx.user.id, 20, 3600, 'Too many invitations sent. Try again later.');
    const existing = await db.select('admin_users', { email: `eq.${email}`, select: 'id' }, { single: true });
    if (existing) fail(409, 'This person is already on the team.');
    let r;
    try { r = await sendInvite(email, fullName); }
    catch (e) {
      if (e.status === 422 || /already/i.test(e.message)) fail(409, 'An account with this email already exists in Supabase Auth. Remove it there first or use another email.');
      throw e;
    }
    const uid = r.user.id;
    await db.insert('admin_users', [{ id: uid, email, full_name: fullName, status: 'invited', invited_by: ctx.user.id }], { returning: false });
    await setRoles(uid, roleIds);
    await ctx.audit('team.invite', { type: 'admin_user', id: uid }, { email, roles: roleIds, delivery: r.delivery });
    return { ok: true, id: uid, delivery: r.delivery, invite_link: r.link || undefined, note: r.note };
  });

  api.post('/api/admin/users/:id/resend-invite', { auth: true, perm: ['users.manage'] }, async (ctx) => {
    const t = await getTarget(ctx.params.id);
    await guardTarget(ctx, t);
    if (t.status !== 'invited') fail(400, 'This member has already accepted the invitation.');
    await limit('invite_send', ctx.user.id, 20, 3600, 'Too many invitations sent. Try again later.');
    const redirect = `${config.siteUrl}/admin/accept-invite/`;
    let link, delivery = 'email', note;
    if (config.inviteDelivery === 'link') { const l = await auth.admin.generateLink('invite', t.email, redirect); link = l.action_link || (l.properties && l.properties.action_link); delivery = 'link'; }
    else {
      try { await auth.admin.invite(t.email, { full_name: t.full_name }, redirect); }
      catch (e) {
        // user already exists in auth: a magic link works as a fresh invitation
        const l = await auth.admin.generateLink('magiclink', t.email, redirect);
        link = l.action_link || (l.properties && l.properties.action_link); delivery = 'link';
        note = 'The email could not be sent, so share this one-time link with the person directly.';
      }
    }
    await ctx.audit('team.invite_resent', { type: 'admin_user', id: t.id }, { delivery });
    return { ok: true, delivery, invite_link: link, note };
  });

  api.patch('/api/admin/users/:id', { auth: true, perm: ['users.manage'] }, async (ctx) => {
    const t = await getTarget(ctx.params.id);
    const body = await jsonBody(ctx.req);
    if (t.id !== ctx.user.id) await guardTarget(ctx, t);
    const fullName = v.str(body.full_name, 'Full name', { max: 120 });
    await db.update('admin_users', { id: `eq.${t.id}` }, { full_name: fullName });
    await ctx.audit('team.update', { type: 'admin_user', id: t.id }, { full_name: fullName });
    return { ok: true };
  });

  api.put('/api/admin/users/:id/roles', { auth: true, perm: ['users.manage'] }, async (ctx) => {
    const t = await getTarget(ctx.params.id);
    await guardTarget(ctx, t);
    const body = await jsonBody(ctx.req);
    const roleIds = await validRoleIds(body.role_ids);
    await guardRoleGrant(ctx, roleIds);
    const before = (await db.select('user_roles', { user_id: `eq.${t.id}`, select: 'role_id' })).map(r => r.role_id);
    await setRoles(t.id, roleIds);
    await ctx.audit('team.roles_changed', { type: 'admin_user', id: t.id }, { before, after: roleIds });
    return { ok: true };
  });

  api.post('/api/admin/users/:id/suspend', { auth: true, perm: ['users.manage'] }, async (ctx) => {
    const t = await getTarget(ctx.params.id);
    await guardTarget(ctx, t);
    await db.update('admin_users', { id: `eq.${t.id}` }, { status: 'suspended' });
    await rbac.revokeAllSessions(t.id);
    // also block sign-in at the auth layer
    await auth.admin.updateUser(t.id, { ban_duration: '876000h' }).catch(e => console.error('ban failed', e.message));
    await ctx.audit('team.suspend', { type: 'admin_user', id: t.id }, { email: t.email });
    return { ok: true };
  });

  api.post('/api/admin/users/:id/reactivate', { auth: true, perm: ['users.manage'] }, async (ctx) => {
    const t = await getTarget(ctx.params.id);
    await guardTarget(ctx, t);
    if (t.status !== 'suspended') fail(400, 'This member is not suspended.');
    const au = await auth.admin.getUser(t.id).catch(() => null);
    const confirmed = au && (au.email_confirmed_at || au.confirmed_at) && au.last_sign_in_at;
    await auth.admin.updateUser(t.id, { ban_duration: 'none' }).catch(e => console.error('unban failed', e.message));
    await db.update('admin_users', { id: `eq.${t.id}` }, { status: confirmed || t.last_login_at ? 'active' : 'invited' });
    await ctx.audit('team.reactivate', { type: 'admin_user', id: t.id }, { email: t.email });
    return { ok: true };
  });

  api.post('/api/admin/users/:id/reset-mfa', { auth: true, perm: ['users.manage'] }, async (ctx) => {
    rbac.requireSuper(ctx);
    const t = await getTarget(ctx.params.id);
    await guardTarget(ctx, t);
    const au = await auth.admin.getUser(t.id);
    const base = `${config.supabaseUrl}/auth/v1/admin/users/${t.id}/factors/`;
    for (const f of au.factors || []) {
      await fetch(base + f.id, { method: 'DELETE', headers: { apikey: config.serviceKey } });
    }
    await rbac.revokeAllSessions(t.id);
    await ctx.audit('team.mfa_reset', { type: 'admin_user', id: t.id });
    return { ok: true };
  });

  api.del('/api/admin/users/:id', { auth: true, perm: ['users.manage'] }, async (ctx) => {
    const t = await getTarget(ctx.params.id);
    await guardTarget(ctx, t);
    await rbac.revokeAllSessions(t.id);
    await db.remove('admin_users', { id: `eq.${t.id}` });
    await auth.admin.deleteUser(t.id).catch(e => console.error('auth delete failed', e.message));
    await ctx.audit('team.remove', { type: 'admin_user', id: t.id }, { email: t.email });
    return { ok: true };
  });

  /* ---------- roles & permissions ---------- */
  api.get('/api/admin/permissions', { auth: true, perm: ['users.view', 'users.manage', 'roles.manage'] }, async () => ({
    permissions: await db.select('permissions', { select: '*', order: 'module,key' })
  }));

  api.get('/api/admin/roles', { auth: true, perm: ['users.view', 'users.manage', 'roles.manage'] }, async () => {
    const rows = await db.select('roles', { select: 'id,name,description,is_system,created_at,role_permissions(permission_key),user_roles(user_id)', order: 'name' });
    return { roles: rows.map(r => ({ id: r.id, name: r.name, description: r.description, is_system: r.is_system, permissions: r.role_permissions.map(p => p.permission_key).sort(), members: r.user_roles.length })) };
  });

  async function cleanPerms(ctx, list, currentPerms = []) {
    if (!Array.isArray(list)) fail(400, 'permissions must be a list.');
    const all = new Set((await db.select('permissions', { select: 'key' })).map(p => p.key));
    const keys = [...new Set(list)];
    for (const k of keys) if (typeof k !== 'string' || !all.has(k)) fail(400, `Unknown permission: ${k}`);
    if (!ctx.user.is_super_admin) {
      const touched = keys.filter(k => !currentPerms.includes(k)).concat(currentPerms.filter(k => !keys.includes(k)));
      if (touched.some(k => PRIV.includes(k)) || currentPerms.some(k => PRIV.includes(k))) fail(403, 'Only the Super Admin can change roles that manage users or roles.');
    }
    return keys;
  }

  api.post('/api/admin/roles', { auth: true, perm: ['roles.manage'] }, async (ctx) => {
    const body = await jsonBody(ctx.req);
    const name = v.str(body.name, 'Role name', { min: 2, max: 60, required: true });
    const description = v.str(body.description, 'Description', { max: 300 });
    const perms = await cleanPerms(ctx, body.permissions || []);
    const [role] = await db.insert('roles', [{ name, description, is_system: false }]);
    if (perms.length) await db.insert('role_permissions', perms.map(k => ({ role_id: role.id, permission_key: k })), { returning: false });
    await ctx.audit('role.create', { type: 'role', id: role.id }, { name, permissions: perms });
    return { ok: true, id: role.id };
  });

  api.patch('/api/admin/roles/:id', { auth: true, perm: ['roles.manage'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    const role = await db.select('roles', { id: `eq.${id}`, select: 'id,name,is_system,role_permissions(permission_key)' }, { single: true });
    if (!role) fail(404, 'Role not found.');
    const current = role.role_permissions.map(p => p.permission_key);
    const body = await jsonBody(ctx.req);
    // A user may not widen a role they hold themselves (self-escalation)
    if (!ctx.user.is_super_admin && ctx.roles.some(r => r.id === id) && body.permissions) fail(403, 'You cannot change the permissions of a role you hold.');
    const patch = {};
    if (body.name !== undefined) patch.name = v.str(body.name, 'Role name', { min: 2, max: 60, required: true });
    if (body.description !== undefined) patch.description = v.str(body.description, 'Description', { max: 300 });
    if (Object.keys(patch).length) await db.update('roles', { id: `eq.${id}` }, patch);
    let perms = current;
    if (body.permissions !== undefined) {
      perms = await cleanPerms(ctx, body.permissions, current);
      await db.remove('role_permissions', { role_id: `eq.${id}` });
      if (perms.length) await db.insert('role_permissions', perms.map(k => ({ role_id: id, permission_key: k })), { returning: false });
    }
    await ctx.audit('role.update', { type: 'role', id }, { name: patch.name, added: perms.filter(k => !current.includes(k)), removed: current.filter(k => !perms.includes(k)) });
    return { ok: true };
  });

  api.del('/api/admin/roles/:id', { auth: true, perm: ['roles.manage'] }, async (ctx) => {
    const id = v.uuid(ctx.params.id);
    const role = await db.select('roles', { id: `eq.${id}`, select: 'id,name,is_system,role_permissions(permission_key)' }, { single: true });
    if (!role) fail(404, 'Role not found.');
    if (role.is_system) fail(400, 'Default roles cannot be deleted. Remove their permissions instead.');
    await cleanPerms(ctx, [], role.role_permissions.map(p => p.permission_key));
    await db.remove('roles', { id: `eq.${id}` });
    await ctx.audit('role.delete', { type: 'role', id }, { name: role.name });
    return { ok: true };
  });
};
