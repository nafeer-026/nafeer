'use strict';
/** Small input validation helpers. All throw HttpError(400) with a field-level message. */
const { fail } = require('./http');

const EMAIL_RE = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[A-Za-z]{2,24}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function str(v, field, { min = 0, max = 1000, required = false, trim = true } = {}) {
  if (v === undefined || v === null || v === '') { if (required) fail(400, `${field} is required.`, { field }); return v === '' ? '' : null; }
  if (typeof v !== 'string') fail(400, `${field} must be text.`, { field });
  const s = trim ? v.trim() : v;
  if (required && !s) fail(400, `${field} is required.`, { field });
  if (s.length < min) fail(400, `${field} must be at least ${min} characters.`, { field });
  if (s.length > max) fail(400, `${field} must be at most ${max} characters.`, { field });
  // strip control chars except tab/newline
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}
function email(v, field = 'Email', required = true) {
  const s = str(v, field, { max: 254, required });
  if (!s) return s;
  if (!EMAIL_RE.test(s)) fail(400, `${field} is not a valid email address.`, { field });
  return s.toLowerCase();
}
function uuid(v, field = 'id', required = true) {
  if (!v && !required) return null;
  if (typeof v !== 'string' || !UUID_RE.test(v)) fail(400, `${field} is not valid.`, { field });
  return v.toLowerCase();
}
function oneOf(v, field, list, required = true) {
  if ((v === undefined || v === null || v === '') && !required) return null;
  if (!list.includes(v)) fail(400, `${field} must be one of: ${list.join(', ')}.`, { field });
  return v;
}
function bool(v, field) {
  if (v === undefined) return undefined;
  if (typeof v !== 'boolean') fail(400, `${field} must be true or false.`, { field });
  return v;
}
function int(v, field, { min = -1e9, max = 1e9, required = false } = {}) {
  if (v === undefined || v === null || v === '') { if (required) fail(400, `${field} is required.`, { field }); return null; }
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) fail(400, `${field} must be a whole number between ${min} and ${max}.`, { field });
  return n;
}
function slug(v, field = 'Slug', required = true) {
  const s = str(v, field, { max: 120, required });
  if (!s) return s;
  if (!SLUG_RE.test(s)) fail(400, `${field} may contain only lowercase letters, numbers and single hyphens.`, { field });
  return s;
}
function date(v, field, required = false) {
  if (!v) { if (required) fail(400, `${field} is required.`, { field }); return null; }
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v + 'T00:00:00Z'))) fail(400, `${field} must be a date (YYYY-MM-DD).`, { field });
  return v;
}
function datetime(v, field, required = false) {
  if (!v) { if (required) fail(400, `${field} is required.`, { field }); return null; }
  const t = Date.parse(v);
  if (typeof v !== 'string' || isNaN(t)) fail(400, `${field} must be a date and time.`, { field });
  return new Date(t).toISOString();
}
function strList(v, field, { maxItems = 50, max = 500 } = {}) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) fail(400, `${field} must be a list.`, { field });
  if (v.length > maxItems) fail(400, `${field} has too many items.`, { field });
  return v.map((x, i) => str(x, `${field} item ${i + 1}`, { max, required: true }));
}
function url(v, field, required = false) {
  const s = str(v, field, { max: 2000, required });
  if (!s) return s;
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  let u; try { u = new URL(s); } catch (_) { fail(400, `${field} must be a full URL (https://...) or a site path (/...).`, { field }); }
  if (!['https:', 'http:', 'mailto:'].includes(u.protocol)) fail(400, `${field} must use https.`, { field });
  return s;
}
function password(v) {
  const s = typeof v === 'string' ? v : '';
  if (s.length < 12) fail(400, 'Password must be at least 12 characters.', { field: 'password' });
  if (s.length > 128) fail(400, 'Password must be at most 128 characters.', { field: 'password' });
  if (!/[a-zA-Z]/.test(s) || !/[0-9]/.test(s)) fail(400, 'Password must contain letters and numbers.', { field: 'password' });
  return s;
}
/** JSON value with size cap (for structured content fields). */
function json(v, field, maxBytes = 200000) {
  if (v === undefined) return undefined;
  if (v === null || typeof v !== 'object') fail(400, `${field} must be an object.`, { field });
  if (Buffer.byteLength(JSON.stringify(v)) > maxBytes) fail(400, `${field} is too large.`, { field });
  return v;
}
module.exports = { str, email, uuid, oneOf, bool, int, slug, date, datetime, strList, url, password, json, EMAIL_RE, UUID_RE };
