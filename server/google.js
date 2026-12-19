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
