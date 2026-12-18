'use strict';
/** Append-only activity log. Never throws into the request path. */
const { db } = require('./supabase');
const { ipHash } = require('./http');

async function audit(req, actor, action, target = {}, context = {}) {
  try {
    await db.insert('activity_log', [{
      actor_id: actor ? actor.id : null,
      actor_email: actor ? actor.email : null,
      action,
      target_type: target.type || null,
      target_id: target.id ? String(target.id) : null,
      context: context || {},
      ip_hash: req ? ipHash(req) : null
    }], { returning: false });
  } catch (e) {
    console.error('audit write failed', action, e.message);
  }
}
module.exports = { audit };
