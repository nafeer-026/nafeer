'use strict';
/**
 * Authentication + authorisation for every admin request.
 * - The user's status, roles and permissions are reloaded from the database on EVERY request,
 *   so revocations and suspensions take effect immediately.
 * - Super Admin bypasses permission checks. Everyone else is deny-by-default.
 */
const config = require('./config');
const { db, auth } = require('./supabase');
const { fail, HttpError, ipHash } = require('./http');
const S = require('./session');

const PRIVILEGED = ['users.manage', 'roles.manage'];

async function loadUser(userId, sessionId) {
  const params = {
    id: `eq.${userId}`,
    select: 'id,email,full_name,status,is_super_admin,last_login_at,user_roles(roles(id,name,role_permissions(permission_key))),admin_sessions(id,created_at,last_seen_at,expires_at,revoked_at,aal)'
  };
  if (sessionId) params['admin_sessions.id'] = `eq.${sessionId}`;
  else params['admin_sessions.limit'] = '0';
  const row = await db.select('admin_users', params, { single: true });
  if (!row) return null;
  const perms = new Set();
  const roles = [];
  for (const ur of row.user_roles || []) {
    if (!ur.roles) continue;
    roles.push({ id: ur.roles.id, name: ur.roles.name });
    for (const rp of ur.roles.role_permissions || []) perms.add(rp.permission_key);
  }
  return { user: { id: row.id, email: row.email, full_name: row.full_name, status: row.status, is_super_admin: row.is_super_admin, last_login_at: row.last_login_at }, roles, perms, session: (row.admin_sessions || [])[0] || null };
}

/** Create the server-side session row + cookie after a successful GoTrue sign-in. */
async function startSession(req, res, tokenBody, { mfaPending = false } = {}) {
  const userId = tokenBody.user ? tokenBody.user.id : S.decodeJwt(tokenBody.access_token).payload.sub;
  const now = Date.now();
  const [row] = await db.insert('admin_sessions', [{
    user_id: userId,
    expires_at: new Date(now + config.absoluteMinutes * 60000).toISOString(),
    aal: (S.decodeJwt(tokenBody.access_token).payload.aal) || 'aal1',
    ip_hash: ipHash(req),
    user_agent: String(req.headers['user-agent'] || '').slice(0, 300)
  }]);
  S.writeSession(res, { sid: row.id, uid: userId, at: tokenBody.access_token, rt: tokenBody.refresh_token, mfa: mfaPending ? 1 : 0 });
  S.issueCsrf(req, res);
  return row;
}

async function revokeSession(sid) {
  if (sid) await db.update('admin_sessions', { id: `eq.${sid}` }, { revoked_at: new Date().toISOString() }).catch(() => {});
}
async function revokeAllSessions(userId) {
  await db.update('admin_sessions', { user_id: `eq.${userId}`, revoked_at: 'is.null' }, { revoked_at: new Date().toISOString() }).catch(() => {});
}

/**
 * Authenticate the request. Returns ctx {user, roles, perms, session, token, sealed}.
 * opts.allowMfaPending: allow sessions that still need the 2FA step (only MFA + me routes).
 */
async function authenticate(req, res, { allowMfaPending = false } = {}) {
  const sealed = S.readSession(req);
  const deny = (msg) => { S.clearSession(res); fail(401, msg || 'Please sign in.'); };
  if (!sealed || !sealed.sid || !sealed.uid || !sealed.at) deny();

  let token = sealed.at;
  let claims = await S.verifyAccessToken(token);
  const soon = Math.floor(Date.now() / 1000) + 60;
  if (!claims || claims.exp < soon) {
    // refresh the Supabase session
    if (!sealed.rt) deny('Your session has expired. Please sign in again.');
    let fresh;
    try { fresh = await auth.refresh(sealed.rt); } catch (e) { await revokeSession(sealed.sid); deny('Your session has expired. Please sign in again.'); }
    token = fresh.access_token;
    claims = await S.verifyAccessToken(token);
    if (!claims) deny();
    sealed.at = fresh.access_token; sealed.rt = fresh.refresh_token;
    S.writeSession(res, sealed);
  }
  if (claims.sub !== sealed.uid) deny();

  const ctx = await loadUser(sealed.uid, sealed.sid);
  if (!ctx) deny('Your account no longer has admin access.');
  const s = ctx.session;
  const now = Date.now();
  if (!s || s.revoked_at) deny('You were signed out. Please sign in again.');
  if (Date.parse(s.expires_at) < now) { await revokeSession(s.id); deny('Your session reached its maximum length. Please sign in again.'); }
  if (now - Date.parse(s.last_seen_at) > config.idleMinutes * 60000) { await revokeSession(s.id); deny('You were signed out after a period of inactivity.'); }
  if (ctx.user.status !== 'active') { await revokeAllSessions(ctx.user.id); deny('Your account is not active.'); }

  const mfaPending = Boolean(sealed.mfa) && claims.aal !== 'aal2';
  if (mfaPending && !allowMfaPending) fail(401, 'Two-factor verification required.', { mfa_required: true });

  if (now - Date.parse(s.last_seen_at) > 60000 || (claims.aal && claims.aal !== s.aal)) {
    db.update('admin_sessions', { id: `eq.${s.id}` }, { last_seen_at: new Date().toISOString(), aal: claims.aal || s.aal }).catch(() => {});
  }
  return Object.assign(ctx, { token, claims, sealed, mfaPending });
}

function can(ctx, key) {
  if (!ctx || !ctx.user) return false;
  if (ctx.user.is_super_admin) return true;
  return ctx.perms.has(key);
}
/** Throws 403 unless the user has ANY of the given permissions. */
function requirePermission(ctx, ...keys) {
  if (!keys.length) throw new HttpError(500, 'Permission not specified.');
  if (keys.some(k => can(ctx, k))) return true;
  fail(403, 'You do not have permission to do this.');
}
function requireSuper(ctx) { if (!ctx.user.is_super_admin) fail(403, 'Only the Super Admin can do this.'); }

module.exports = { authenticate, startSession, revokeSession, revokeAllSessions, loadUser, can, requirePermission, requireSuper, PRIVILEGED };
