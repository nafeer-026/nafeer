'use strict';
/** Rate limiting backed by Postgres (works across serverless instances). */
const { db } = require('./supabase');
const { hashValue, fail } = require('./http');

/** Throws 429 if `key` has made >= max events in bucket within windowSeconds; otherwise records one event. */
async function limit(bucket, key, max, windowSeconds, message) {
  const keyHash = hashValue(bucket + ':' + key);
  const since = new Date(Date.now() - windowSeconds * 1000).toISOString();
  const n = await db.count('rate_events', { bucket: `eq.${bucket}`, key_hash: `eq.${keyHash}`, created_at: `gte.${since}` });
  if (n >= max) fail(429, message || 'Too many requests. Please wait a few minutes and try again.', { retryAfter: windowSeconds });
  await db.insert('rate_events', [{ bucket, key_hash: keyHash }], { returning: false });
  // opportunistic cleanup of old rows (1% of calls)
  if (Math.random() < 0.01) db.remove('rate_events', { created_at: `lt.${new Date(Date.now() - 7 * 864e5).toISOString()}` }).catch(() => {});
}
module.exports = { limit };
