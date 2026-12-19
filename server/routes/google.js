'use strict';
/**
 * Settings → Integrations → Google account (Gmail send + Calendar/Meet), used for interview invitations
 * and assessment emails from the application page.
 *
 *   GET  /api/admin/google/status       connection state (never the token)
 *   GET  /api/admin/google/connect      returns the Google consent URL; sets a short-lived nonce cookie
 *   GET  /api/admin/google/callback     Google redirects here (no admin cookie: SameSite=Strict cookies are not
 *                                       sent on a cross-site redirect). Trust comes from the signed state (user id,
 *                                       expiry, redirect URI) + the SameSite=Lax nonce cookie set by /connect, and the
 *                                       user's permissions are re-checked from the database.
 *   POST /api/admin/google/disconnect   revokes the refresh token at Google and forgets it
 *
 * Only members with settings.edit (or the Super Admin) can connect or disconnect.
 */
const crypto = require('crypto');
const google = require('../google');
const rbac = require('../rbac');
const { fail, parseCookies, cookie, addCookie } = require('../http');
const { audit } = require('../audit');

const NONCE_COOKIE = 'nd_goauth';
const MANAGE = ['settings.edit'];
const STATUS_PERMS = ['settings.edit', 'recruitment.interview', 'applications.edit', 'applications.view', 'applications.view_assigned'];

function back(code, extra) {
  const q = code === 'connected' ? 'google=connected' : 'google_error=' + encodeURIComponent(code) + (extra ? '&detail=' + encodeURIComponent(String(extra).slice(0, 120)) : '');
  return { __raw: true, status: 302, body: '', headers: { Location: `/admin/settings/?${q}#set-integrations`, 'Set-Cookie': cookie(NONCE_COOKIE, '', { maxAge: 0, path: '/api/admin/google', sameSite: 'Lax' }) } };
}

module.exports = (api) => {
  api.get('/api/admin/google/status', { auth: true, perm: STATUS_PERMS }, async (ctx) => {
    const s = await google.connectionStatus();
    return Object.assign(s, { can_manage: ctx.can('settings.edit') });
  });

  api.get('/api/admin/google/connect', { auth: true, perm: MANAGE }, async (ctx) => {
    if (!google.oauthConfigured()) fail(503, 'Google sign-in is not set up on the server yet: GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET must be added in Vercel (then redeploy).');
    const nonce = crypto.randomBytes(18).toString('base64url');
    const redirect = google.redirectUri(ctx.req);
    const state = google.makeState({ u: ctx.user.id, n: nonce, r: redirect, e: Date.now() + 10 * 60000 });
    addCookie(ctx.res, cookie(NONCE_COOKIE, nonce, { maxAge: 600, path: '/api/admin/google', sameSite: 'Lax' }));
    await ctx.audit('google.connect_start', { type: 'integration', id: 'google' }, { redirect_uri: redirect });
    return { url: google.authUrl({ state, redirect }), redirect_uri: redirect };
  });

  // Public on purpose (Google redirects the browser here); see the header comment for how it is protected.
  api.get('/api/admin/google/callback', { oauthCallback: true }, async (ctx) => {
    const q = ctx.query;
    const st = google.readState(q.state);
    if (!st) return back('state');
    const nonce = parseCookies(ctx.req)[NONCE_COOKIE];
    if (!nonce || nonce.length !== String(st.n).length || !crypto.timingSafeEqual(Buffer.from(nonce), Buffer.from(String(st.n)))) return back('session');
    if (q.error) return back(q.error === 'access_denied' ? 'denied' : 'google', q.error);
    if (!q.code) return back('code');
    const who = await rbac.loadUser(st.u, null);
    if (!who || who.user.status !== 'active' || !(who.user.is_super_admin || who.perms.has('settings.edit'))) return back('forbidden');
    let tok;
    try { tok = await google.exchangeCode(String(q.code), st.r); } catch (e) { console.error('google oauth exchange failed', e.code || e.message); return back('exchange', e.code || ''); }
    const granted = String(tok.scope || '').split(/\s+/);
    const missing = google.OAUTH_SCOPES.filter(s => s.startsWith('https://') && !granted.includes(s));
    if (missing.length) return back('scopes', missing.map(s => s.split('/').pop()).join(','));
    if (!tok.refresh_token) return back('no_refresh');
    await google.saveAccount(tok, who.user);
    await audit(ctx.req, who.user, 'google.connect', { type: 'integration', id: 'google' }, { account: tok.email, scopes: granted.filter(s => s.startsWith('https://')).map(s => s.split('/').pop()) });
    return back('connected');
  });

  api.post('/api/admin/google/disconnect', { auth: true, perm: MANAGE }, async (ctx) => {
    const r = await google.disconnect();
    await ctx.audit('google.disconnect', { type: 'integration', id: 'google' }, { account: r.email, revoked_at_google: r.revoked });
    return { ok: true };
  });
};
