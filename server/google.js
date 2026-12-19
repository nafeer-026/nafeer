'use strict';
/** Google service-account access tokens (JWT bearer grant signed with node:crypto; no SDK). */
const crypto = require('crypto');

const cache = new Map(); // `${email}|${scope}` -> { value, exp }

/** Parse a service-account key given as raw JSON or base64-encoded JSON. Returns null when unusable. */
function parseServiceAccount(raw) {
  if (!raw) return null;
  let s = String(raw).trim();
  if (!s.startsWith('{')) { try { s = Buffer.from(s, 'base64').toString('utf8'); } catch (_) { return null; } }
  try {
    const j = JSON.parse(s);
    if (!j.client_email || !j.private_key) return null;
    return { client_email: j.client_email, private_key: String(j.private_key).replace(/\\n/g, '\n') };
  } catch (_) { return null; }
}

function signedAssertion({ client_email, private_key }, scope, now = Math.floor(Date.now() / 1000)) {
  const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({ iss: client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const sig = crypto.sign('RSA-SHA256', Buffer.from(unsigned), private_key).toString('base64url');
  return `${unsigned}.${sig}`;
}

async function accessToken(creds, scope) {
  const k = `${creds.client_email}|${scope}`;
  const c = cache.get(k);
  if (c && c.exp > Date.now() + 60000) return c.value;
  const assertion = signedAssertion(creds, scope);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${assertion}` });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.error || 'Google token request failed');
  cache.set(k, { value: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 });
  return j.access_token;
}

module.exports = { parseServiceAccount, signedAssertion, accessToken };

/* =====================================================================================================
 * Google account connection (OAuth 2.0 authorization code, offline access) for Gmail + Calendar.
 * One company Google account is connected in Settings → Integrations. Its refresh token is stored
 * AES-256-GCM-encrypted in site_settings (_google_account) with a key derived (HKDF) from the session
 * secret (SESSION_SECRET, or the value derived from SUPABASE_SERVICE_KEY). Rotating that secret makes
 * the stored token unreadable: the admin then shows "Reconnect Google".
 * ===================================================================================================== */
const config = require('./config');

const OAUTH_SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/gmail.send', 'https://www.googleapis.com/auth/calendar.events'];
const KV_ACCOUNT = '_google_account';
const OAUTH_HOSTS = ['nafeerdigital.com', 'www.nafeerdigital.com'];

function oauthClient() {
  return { id: (process.env.GOOGLE_OAUTH_CLIENT_ID || '').trim(), secret: (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim() };
}
const oauthConfigured = () => { const c = oauthClient(); return Boolean(c.id && c.secret); };

function boxKey(purpose) {
  const secret = config.sessionSecret;
  if (!secret || String(secret).length < 16) throw new Error('No server secret to encrypt Google tokens (SESSION_SECRET).');
  return Buffer.from(crypto.hkdfSync('sha256', Buffer.from(String(secret)), Buffer.from('nafeer-admin'), Buffer.from(purpose), 32));
}
/** Encrypt text with AES-256-GCM. Output: "v1.<base64url(iv|tag|ciphertext)>". */
function encrypt(text, purpose = 'google-oauth-token-v1') {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', boxKey(purpose), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return 'v1.' + Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64url');
}
function decrypt(box, purpose = 'google-oauth-token-v1') {
  try {
    if (typeof box !== 'string' || !box.startsWith('v1.')) return null;
    const b = Buffer.from(box.slice(3), 'base64url');
    if (b.length < 29) return null;
    const d = crypto.createDecipheriv('aes-256-gcm', boxKey(purpose), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  } catch (_) { return null; }
}

/* ---------- OAuth state: signed, short-lived, bound to the browser by a nonce cookie ---------- */
function hmac(s) { return crypto.createHmac('sha256', boxKey('google-oauth-state-v1')).update(s).digest('base64url'); }
function makeState(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${hmac(body)}`;
}
function readState(state, now = Date.now()) {
  const [body, sig] = String(state || '').split('.');
  if (!body || !sig) return null;
  const want = hmac(body);
  if (want.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); return p && p.e > now ? p : null; } catch (_) { return null; }
}

/** The callback URL for the host the admin is open on (www or apex). Override with GOOGLE_OAUTH_REDIRECT_URI. */
function redirectUri(req) {
  if (process.env.GOOGLE_OAUTH_REDIRECT_URI) return process.env.GOOGLE_OAUTH_REDIRECT_URI.trim();
  const raw = String((req && (req.headers['x-forwarded-host'] || req.headers.host)) || '').split(',')[0].trim().toLowerCase();
  let site = 'nafeerdigital.com'; try { site = new URL(config.siteUrl).host; } catch (_) { /* default */ }
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(raw)) return `http://${raw}/api/admin/google/callback`;
  const host = OAUTH_HOSTS.includes(raw) || raw === site ? raw : site;
  return `https://${host}/api/admin/google/callback`;
}
function redirectUris() { return OAUTH_HOSTS.map(h => `https://${h}/api/admin/google/callback`); }

function authUrl({ state, redirect, loginHint }) {
  const p = new URLSearchParams({ client_id: oauthClient().id, redirect_uri: redirect, response_type: 'code', scope: OAUTH_SCOPES.join(' '), access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state });
  if (loginHint) p.set('login_hint', loginHint);
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + p.toString();
}

async function tokenRequest(params, fetchImpl = fetch) {
  const c = oauthClient();
  const r = await fetchImpl('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(Object.assign({ client_id: c.id, client_secret: c.secret }, params)).toString() });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error_description || j.error || `Google token request failed (${r.status})`); e.code = j.error; e.status = r.status; throw e; }
  return j;
}
/** Exchange the authorization code. Returns { refresh_token, access_token, expires_in, scope, email }. */
async function exchangeCode(code, redirect, fetchImpl = fetch) {
  const j = await tokenRequest({ code, redirect_uri: redirect, grant_type: 'authorization_code' }, fetchImpl);
  let email = null;
  if (j.id_token) { try { email = JSON.parse(Buffer.from(j.id_token.split('.')[1], 'base64url').toString('utf8')).email || null; } catch (_) { /* none */ } }
  return Object.assign({}, j, { email });
}

/* ---------- stored account + access tokens ---------- */
let userTokenCache = { box: null, value: null, exp: 0 };
async function storedAccount() {
  const kv = require('./kv');
  const v = (await kv.get(KV_ACCOUNT)).value;
  return v && v.refresh_token ? v : null;
}
/** Public view of the connection (never the token). */
async function connectionStatus() {
  const a = await storedAccount();
  const base = { configured: oauthConfigured(), redirect_uris: redirectUris(), scopes: OAUTH_SCOPES };
  if (!a) return Object.assign(base, { connected: false });
  const readable = decrypt(a.refresh_token) !== null;
  return Object.assign(base, { connected: readable && !a.revoked, email: a.email, connected_at: a.connected_at, connected_by: a.connected_by ? a.connected_by.email : null, granted_scopes: a.scopes || [], needs_reconnect: !readable || !!a.revoked, problem: !readable ? 'The saved Google connection can no longer be decrypted (the server secret changed). Connect Google again.' : a.revoked ? 'Google refused the saved connection (it was revoked or expired). Connect Google again.' : null });
}
class GoogleNotConnected extends Error { constructor(msg) { super(msg || 'Connect a Google account first (Website settings → Integrations).'); this.code = 'google_not_connected'; } }

async function userAccessToken(fetchImpl = fetch) {
  const a = await storedAccount();
  if (!a || a.revoked) throw new GoogleNotConnected();
  if (!oauthConfigured()) throw new GoogleNotConnected('Google sign-in is not configured on the server (GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET).');
  if (userTokenCache.box === a.refresh_token && userTokenCache.exp > Date.now() + 60000) return { token: userTokenCache.value, email: a.email };
  const rt = decrypt(a.refresh_token);
  if (!rt) throw new GoogleNotConnected('The saved Google connection can no longer be read. Connect Google again in Website settings → Integrations.');
  try {
    const j = await tokenRequest({ refresh_token: rt, grant_type: 'refresh_token' }, fetchImpl);
    userTokenCache = { box: a.refresh_token, value: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
    return { token: j.access_token, email: a.email };
  } catch (e) {
    if (e.code === 'invalid_grant') {
      const kv = require('./kv');
      await kv.put(KV_ACCOUNT, Object.assign({}, a, { revoked: true, revoked_at: new Date().toISOString() })).catch(() => {});
      throw new GoogleNotConnected('Google refused the saved connection (revoked or expired). Connect Google again in Website settings → Integrations.');
    }
    throw e;
  }
}
async function saveAccount({ refresh_token, email, scope }, user) {
  const kv = require('./kv');
  userTokenCache = { box: null, value: null, exp: 0 };
  await kv.put(KV_ACCOUNT, { email: email || null, refresh_token: encrypt(refresh_token), scopes: String(scope || '').split(/\s+/).filter(Boolean), connected_at: new Date().toISOString(), connected_by: user ? { id: user.id, email: user.email } : null });
}
async function disconnect(fetchImpl = fetch) {
  const kv = require('./kv');
  const a = await storedAccount();
  userTokenCache = { box: null, value: null, exp: 0 };
  let revoked = false;
  const rt = a && decrypt(a.refresh_token);
  if (rt) { try { const r = await fetchImpl('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'token=' + encodeURIComponent(rt) }); revoked = r.ok; } catch (_) { /* still forget it */ } }
  await kv.put(KV_ACCOUNT, { disconnected_at: new Date().toISOString() }); // site_settings.value is NOT NULL
  return { had: Boolean(a), revoked, email: a ? a.email : null };
}

async function googleApi(method, url, body, fetchImpl = fetch) {
  const { token } = await userAccessToken(fetchImpl);
  const r = await fetchImpl(url, { method, headers: Object.assign({ Authorization: `Bearer ${token}` }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  if (r.status === 204) return {};
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error((j.error && j.error.message) || `Google API request failed (${r.status})`); e.status = r.status; e.google = true; throw e; }
  return j;
}

/* ---------- Calendar: event with a Google Meet link ---------- */
const CAL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
function meetLinkOf(ev) {
  if (!ev) return null;
  if (ev.hangoutLink) return ev.hangoutLink;
  const ep = ((ev.conferenceData && ev.conferenceData.entryPoints) || []).find(x => x.entryPointType === 'video');
  return ep ? ep.uri : null;
}
async function createMeetEvent({ summary, description, startLocal, endLocal, timeZone, attendee }, fetchImpl = fetch) {
  const body = {
    summary, description,
    start: { dateTime: startLocal, timeZone }, end: { dateTime: endLocal, timeZone },
    attendees: attendee ? [{ email: attendee.email, displayName: attendee.name || undefined }] : [],
    conferenceData: { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: 'hangoutsMeet' } } },
    guestsCanSeeOtherGuests: false
  };
  let ev = await googleApi('POST', `${CAL}?conferenceDataVersion=1&sendUpdates=none`, body, fetchImpl);
  for (let i = 0; i < 3 && !meetLinkOf(ev) && ev.id; i++) {
    await new Promise(r => setTimeout(r, 800));
    ev = await googleApi('GET', `${CAL}/${encodeURIComponent(ev.id)}?conferenceDataVersion=1`, null, fetchImpl);
  }
  return { id: ev.id, html_link: ev.htmlLink || null, meet_link: meetLinkOf(ev) };
}
async function deleteEvent(id, fetchImpl = fetch) {
  try { await googleApi('DELETE', `${CAL}/${encodeURIComponent(id)}?sendUpdates=none`, null, fetchImpl); return true; }
  catch (e) { if (e.status === 404 || e.status === 410) return true; throw e; }
}

/* ---------- Gmail: send a plain-text + HTML message ---------- */
const noBreaks = s => String(s || '').replace(/[\r\n]+/g, ' ').trim();
const encWord = s => /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`;
const addr = (name, email) => name ? `${/^[\w .'-]*$/.test(name) ? `"${name.replace(/"/g, '')}"` : encWord(name)} <${email}>` : `<${email}>`;
function escHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function textToHtml(text, rtl) {
  const linked = escHtml(text).replace(/https:\/\/[^\s<]+/g, u => `<a href="${u}">${u}</a>`).replace(/\r?\n/g, '<br>\n');
  return `<!doctype html><html><body><div dir="${rtl ? 'rtl' : 'ltr'}" style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#222">${linked}</div></body></html>`;
}
const b64lines = s => Buffer.from(s, 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n');
/** Build an RFC 5322 message. Header values are stripped of line breaks (no header injection). */
function buildMime({ fromName, fromEmail, to, toName, subject, text, rtl }) {
  const boundary = 'nd_' + crypto.randomBytes(12).toString('hex');
  const headers = [
    fromEmail ? `From: ${addr(noBreaks(fromName), noBreaks(fromEmail))}` : null,
    `To: ${addr(noBreaks(toName), noBreaks(to))}`,
    `Subject: ${encWord(noBreaks(subject))}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`
  ].filter(Boolean);
  return headers.join('\r\n') + '\r\n\r\n' +
    `--${boundary}\r\nContent-Type: text/plain; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64lines(text)}\r\n` +
    `--${boundary}\r\nContent-Type: text/html; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64lines(textToHtml(text, rtl))}\r\n` +
    `--${boundary}--\r\n`;
}
async function sendGmail({ to, toName, subject, text, rtl, fromName = 'NAFEER DIGITAL' }, fetchImpl = fetch) {
  const { email } = await userAccessToken(fetchImpl);
  const raw = Buffer.from(buildMime({ fromName, fromEmail: email, to, toName, subject, text, rtl }), 'utf8').toString('base64url');
  const j = await googleApi('POST', 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { raw }, fetchImpl);
  return { id: j.id || null, thread_id: j.threadId || null, from: email };
}

Object.assign(module.exports, {
  OAUTH_SCOPES, KV_ACCOUNT, oauthClient, oauthConfigured, encrypt, decrypt, makeState, readState, redirectUri, redirectUris, authUrl, exchangeCode,
  connectionStatus, userAccessToken, saveAccount, disconnect, createMeetEvent, deleteEvent, meetLinkOf, buildMime, sendGmail, GoogleNotConnected,
  _resetTokenCache: () => { userTokenCache = { box: null, value: null, exp: 0 }; }
});
