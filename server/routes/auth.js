'use strict';
const config = require('../config');
const { db, auth } = require('../supabase');
const { fail, ipHash } = require('../http');
const S = require('../session');
const rbac = require('../rbac');
const v = require('../validate');
const { limit } = require('../ratelimit');
const { audit } = require('../audit');

const GENERIC = 'Incorrect email or password.';

async function allPermissionKeys() {
  return (await db.select('permissions', { select: 'key', order: 'key' })).map(p => p.key);
}

async function checkLockout(email, ih) {
  const since = new Date(Date.now() - config.lockoutWindowMinutes * 60000).toISOString();
  const [byEmail, byIp] = await Promise.all([
    db.count('login_attempts', { email: `eq.${email}`, success: 'eq.false', created_at: `gte.${since}` }),
    db.count('login_attempts', { ip_hash: `eq.${ih}`, success: 'eq.false', created_at: `gte.${since}` })
  ]);
  if (byEmail >= config.lockoutThreshold || byIp >= config.lockoutThreshold * 4) {
    fail(429, `Too many failed sign-in attempts. The account is locked for ${config.lockoutWindowMinutes} minutes.`, { retryAfter: config.lockoutWindowMinutes * 60, locked: true });
  }
}
const recordAttempt = (email, ih, success) => db.insert('login_attempts', [{ email, ip_hash: ih, success }], { returning: false }).catch(() => {});

/** Validate a token that came back from an emailed link (invite / recovery). Returns { user, accessToken }. */
async function tokenFromLink(body, type) {
  if (body.token_hash) {
    const tok = v.str(body.token_hash, 'token', { max: 500, required: true });
    let s;
    try { s = await auth.verifyTokenHash(type, tok); } catch (_) { fail(400, 'This link is invalid or has expired. Ask for a new one.'); }
    return { user: s.user, accessToken: s.access_token };
  }
  const at = v.str(body.access_token, 'token', { max: 5000, required: true });
  const d = S.decodeJwt(at);
  if (!d) fail(400, 'This link is invalid or has expired. Ask for a new one.');
  const methods = (d.payload.amr || []).map(a => a.method);
  if (!methods.some(m => ['otp', 'recovery', 'invite', 'magiclink', 'email/signup'].includes(m))) fail(400, 'This link is invalid. Use the link from the email.');
  let user;
  try { user = await auth.getUser(at); } catch (_) { fail(400, 'This link is invalid or has expired. Ask for a new one.'); }
  return { user, accessToken: at };
}

module.exports = (api) => {
  api.get('/api/auth/csrf', {}, async ({ req, res }) => ({ csrf: S.issueCsrf(req, res) }));

  api.post('/api/auth/login', { csrf: true }, async ({ req, res }) => {
    const body = await require('../http').jsonBody(req);
    const email = v.email(body.email);
    const password = v.str(body.password, 'Password', { max: 200, required: true, trim: false });
    const ih = ipHash(req);
    await checkLockout(email, ih);
    let tokens;
    try { tokens = await auth.passwordGrant(email, password); }
    catch (e) {
      await recordAttempt(email, ih, false);
      await audit(req, null, 'auth.login_failed', { type: 'email', id: email }, { reason: 'bad_credentials' });
      fail(401, GENERIC);
    }
    const ctx = await rbac.loadUser(tokens.user.id);
    if (!ctx || ctx.user.status !== 'active') {
      await auth.logout(tokens.access_token);
      await recordAttempt(email, ih, false);
      await audit(req, null, 'auth.login_failed', { type: 'email', id: email }, { reason: ctx ? 'status_' + ctx.user.status : 'not_admin' });
      if (ctx && ctx.user.status === 'invited') fail(401, 'Please accept your invitation (check your email) before signing in.');
      fail(401, GENERIC);
    }
    const factors = (tokens.user.factors || []).filter(f => f.status === 'verified');
    await rbac.startSession(req, res, tokens, { mfaPending: factors.length > 0 });
    await recordAttempt(email, ih, true);
    await db.update('admin_users', { id: `eq.${ctx.user.id}` }, { last_login_at: new Date().toISOString() });
    await audit(req, ctx.user, 'auth.login', { type: 'admin_user', id: ctx.user.id }, { mfa: factors.length > 0 });
    return { ok: true, mfa_required: factors.length > 0, factors: factors.map(f => ({ id: f.id, friendly_name: f.friendly_name })) };
  });

  api.post('/api/auth/logout', { csrf: true }, async ({ req, res }) => {
    const sealed = S.readSession(req);
    if (sealed) {
      await rbac.revokeSession(sealed.sid);
      if (sealed.at) await auth.logout(sealed.at);
      const u = sealed.uid ? await db.select('admin_users', { id: `eq.${sealed.uid}`, select: 'id,email' }, { single: true }).catch(() => null) : null;
      await audit(req, u, 'auth.logout', { type: 'admin_user', id: sealed.uid });
    }
    S.clearSession(res);
    return { ok: true };
  });

  api.get('/api/auth/me', { auth: true, mfaOk: true }, async (ctx) => {
    const perms = ctx.user.is_super_admin ? await allPermissionKeys() : [...ctx.perms].sort();
    let factors = [];
    try { const u = await auth.getUser(ctx.token); factors = (u.factors || []).map(f => ({ id: f.id, friendly_name: f.friendly_name, status: f.status, created_at: f.created_at })); } catch (_) { /* ignore */ }
    return {
      user: ctx.user, roles: ctx.roles, permissions: perms, mfa_pending: ctx.mfaPending, aal: ctx.claims.aal || 'aal1',
      factors, csrf: S.issueCsrf(ctx.req, ctx.res),
      session: { idle_minutes: config.idleMinutes, expires_at: ctx.session.expires_at }
    };
  });

  api.post('/api/auth/recover', { csrf: true }, async ({ req }) => {
    const body = await require('../http').jsonBody(req);
    const email = v.email(body.email);
    await limit('recover_ip', ipHash(req), 5, 3600, 'Too many reset requests. Please try again later.');
    await limit('recover_email', email, 3, 3600, 'Too many reset requests. Please try again later.');
    const u = await db.select('admin_users', { email: `eq.${email}`, select: 'id,email,status' }, { single: true });
    if (u && u.status === 'active') {
      try { await auth.recover(email, `${config.siteUrl}/admin/reset-password/`); }
      catch (e) { console.error('recover email failed', e.message); }
      await audit(req, u, 'auth.recovery_requested', { type: 'admin_user', id: u.id });
    }
    // Same answer whether or not the address exists (no account enumeration)
    return { ok: true, message: 'If this email belongs to an active team member, a reset link is on its way.' };
  });

  api.post('/api/auth/reset', { csrf: true }, async ({ req }) => {
    const body = await require('../http').jsonBody(req);
    const password = v.password(body.password);
    await limit('reset_ip', ipHash(req), 10, 3600);
    const { user } = await tokenFromLink(body, 'recovery');
    const row = await db.select('admin_users', { id: `eq.${user.id}`, select: 'id,email,status' }, { single: true });
    if (!row || row.status !== 'active') fail(400, 'This link is invalid or has expired. Ask for a new one.');
    await auth.admin.updateUser(user.id, { password });
    await rbac.revokeAllSessions(user.id);
    await audit(req, row, 'auth.password_reset', { type: 'admin_user', id: row.id });
    return { ok: true, message: 'Your password has been changed. You can sign in now.' };
  });

  api.post('/api/auth/accept-invite', { csrf: true }, async ({ req, res }) => {
    const body = await require('../http').jsonBody(req);
    const password = v.password(body.password);
    const fullName = v.str(body.full_name, 'Full name', { max: 120 });
    await limit('invite_ip', ipHash(req), 10, 3600);
    const { user } = await tokenFromLink(body, 'invite');
    const row = await db.select('admin_users', { id: `eq.${user.id}`, select: 'id,email,status,full_name' }, { single: true });
    if (!row) fail(400, 'This invitation is not valid.');
    if (row.status === 'suspended') fail(400, 'This invitation is no longer valid.');
    if (row.status === 'active') fail(400, 'This invitation was already accepted. Please sign in.');
    await auth.admin.updateUser(user.id, { password, email_confirm: true });
    await db.update('admin_users', { id: `eq.${row.id}` }, { status: 'active', full_name: fullName || row.full_name, last_login_at: new Date().toISOString() });
    const tokens = await auth.passwordGrant(row.email, password);
    await rbac.startSession(req, res, tokens, { mfaPending: false });
    await audit(req, row, 'auth.invite_accepted', { type: 'admin_user', id: row.id });
    return { ok: true };
  });

  api.post('/api/auth/password', { auth: true }, async (ctx) => {
    const body = await require('../http').jsonBody(ctx.req);
    const current = v.str(body.current_password, 'Current password', { max: 200, required: true, trim: false });
    const password = v.password(body.password);
    await limit('pwchange', ctx.user.id, 5, 900);
    let t;
    try { t = await auth.passwordGrant(ctx.user.email, current); } catch (_) { fail(400, 'Your current password is not correct.'); }
    await auth.logout(t.access_token);
    await auth.admin.updateUser(ctx.user.id, { password });
    // sign out every other session
    await db.update('admin_sessions', { user_id: `eq.${ctx.user.id}`, id: `neq.${ctx.session.id}`, revoked_at: 'is.null' }, { revoked_at: new Date().toISOString() });
    await ctx.audit('auth.password_changed', { type: 'admin_user', id: ctx.user.id });
    return { ok: true };
  });

  /* ---------- TOTP two-factor (Supabase MFA) ---------- */
  api.post('/api/auth/mfa/enroll', { auth: true }, async (ctx) => {
    const u = await auth.getUser(ctx.token);
    // remove abandoned, unverified factors first
    for (const f of (u.factors || []).filter(f => f.status !== 'verified')) await auth.mfa.unenroll(ctx.token, f.id).catch(() => {});
    if ((u.factors || []).some(f => f.status === 'verified') && ctx.claims.aal !== 'aal2') fail(403, 'Verify your existing authenticator first.');
    const f = await auth.mfa.enroll(ctx.token, 'Authenticator ' + new Date().toISOString().slice(0, 16));
    await ctx.audit('auth.mfa_enroll_started', { type: 'admin_user', id: ctx.user.id });
    return { factor_id: f.id, qr_code: f.totp && f.totp.qr_code, secret: f.totp && f.totp.secret, uri: f.totp && f.totp.uri };
  });

  api.post('/api/auth/mfa/verify', { auth: true, mfaOk: true }, async (ctx) => {
    const body = await require('../http').jsonBody(ctx.req);
    const factorId = v.uuid(body.factor_id, 'factor');
    const code = v.str(body.code, 'Code', { max: 10, required: true });
    if (!/^\d{6}$/.test(code)) fail(400, 'Enter the 6-digit code from your authenticator app.');
    await limit('mfa_verify', ctx.user.id, 8, 900, 'Too many attempts. Wait 15 minutes and try again.');
    let tokens;
    try {
      const ch = await auth.mfa.challenge(ctx.token, factorId);
      tokens = await auth.mfa.verify(ctx.token, factorId, ch.id, code);
    } catch (e) {
      await ctx.audit('auth.mfa_failed', { type: 'admin_user', id: ctx.user.id });
      fail(400, 'That code is not correct or has expired.');
    }
    S.writeSession(ctx.res, Object.assign({}, ctx.sealed, { at: tokens.access_token, rt: tokens.refresh_token, mfa: 1 }));
    await db.update('admin_sessions', { id: `eq.${ctx.session.id}` }, { aal: 'aal2', last_seen_at: new Date().toISOString() });
    await ctx.audit('auth.mfa_verified', { type: 'admin_user', id: ctx.user.id });
    return { ok: true };
  });

  api.post('/api/auth/mfa/unenroll', { auth: true }, async (ctx) => {
    const body = await require('../http').jsonBody(ctx.req);
    const factorId = v.uuid(body.factor_id, 'factor');
    if (ctx.claims.aal !== 'aal2') fail(403, 'Verify with your authenticator before removing it.');
    await auth.mfa.unenroll(ctx.token, factorId);
    S.writeSession(ctx.res, Object.assign({}, ctx.sealed, { mfa: 0 }));
    await ctx.audit('auth.mfa_removed', { type: 'admin_user', id: ctx.user.id });
    return { ok: true };
  });
};
