'use strict';
/**
 * Small JSON key-value store on top of the existing site_settings table (no migration needed).
 * Internal keys start with "_" so they are never treated as website settings:
 *   _cache_clarity, _cache_gsc  – cached third-party reports
 *   _achievements               – employee achievements until migration 0006 creates their table
 * Writes are optimistic: an update only lands when updated_at still matches what was read,
 * so two admins saving at the same moment never overwrite each other silently.
 */
const { db } = require('./supabase');
const { HttpError } = require('./http');

const isInternal = key => typeof key === 'string' && key.charAt(0) === '_';

async function get(key) {
  if (!isInternal(key)) throw new Error('kv keys must start with _');
  const row = await db.select('site_settings', { key: `eq.${key}`, select: 'value,updated_at' }, { single: true });
  return row ? { value: row.value, updated_at: row.updated_at } : { value: null, updated_at: null };
}

/** Overwrite (last write wins). Used for caches. */
async function put(key, value) {
  if (!isInternal(key)) throw new Error('kv keys must start with _');
  await db.insert('site_settings', [{ key, value }], { upsert: true, onConflict: 'key', returning: false });
}

/**
 * Read-modify-write with optimistic concurrency. fn(current) returns the new value
 * (it may throw to abort). Retries a few times when someone else wrote in between.
 */
async function update(key, fn, { empty = null, tries = 4 } = {}) {
  if (!isInternal(key)) throw new Error('kv keys must start with _');
  for (let i = 0; i < tries; i++) {
    const cur = await get(key);
    const base = cur.value === null || cur.value === undefined ? JSON.parse(JSON.stringify(empty)) : cur.value;
    const next = await fn(base);
    if (!cur.updated_at) {
      try { await db.insert('site_settings', [{ key, value: next }], { returning: false }); return next; }
      catch (e) { if (e && (e.status === 409 || e.code === '23505' || (e.body && e.body.code === '23505'))) continue; throw e; }
    }
    const rows = await db.update('site_settings', { key: `eq.${key}`, updated_at: `eq.${cur.updated_at}` }, { value: next });
    if (rows.length) return next;
  }
  throw new HttpError(409, 'Someone else saved at the same moment. Please try again.');
}

module.exports = { get, put, update, isInternal };
