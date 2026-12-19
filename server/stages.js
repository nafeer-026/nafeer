'use strict';
/**
 * Application status changes, including the "assessment" stage.
 *
 * Migration 0007 adds 'assessment' to the applications.status check constraint. Until it is applied the
 * database refuses that value, so the stage is kept in site_settings (_application_stages) as an overlay:
 * { <application id>: { stage: 'assessment', base_status: <status in the table>, at } }. The overlay is
 * shown only while the table still holds base_status, so any later status change wins automatically.
 * The status history table has no constraint, so every change (including 'assessment') is recorded there.
 */
const { db } = require('./supabase');
const kv = require('./kv');

const STATUSES = ['new', 'under_review', 'shortlisted', 'assessment', 'interview', 'hired', 'rejected'];
const KEY = '_application_stages';

const isCheckViolation = e => Boolean(e && (e.code === '23514' || (e.body && e.body.code === '23514') || /check constraint/i.test(e.message || '')));

async function overlays() {
  try { return (await kv.get(KEY)).value || {}; } catch (_) { return {}; }
}
function effective(row, ov) {
  const o = ov && ov[row.id];
  return o && o.base_status === row.status ? o.stage : row.status;
}
/** Overlay-aware status for a list of rows ({id, status}); returns new objects with .status replaced. */
function applyOverlay(rows, ov) {
  return rows.map(r => { const s = effective(r, ov); return s === r.status ? r : Object.assign({}, r, { status: s, stored_status: r.status }); });
}
/** Adjust {status: count} maps for overlays (needs the current table status of the overlaid applications). */
async function adjustCounts(byStatus, { onlyIds } = {}) {
  const ov = await overlays();
  let ids = Object.keys(ov);
  if (onlyIds) ids = ids.filter(i => onlyIds.includes(i));
  if (!ids.length) return byStatus;
  const rows = await db.select('applications', { id: `in.(${ids.join(',')})`, archived: 'eq.false', select: 'id,status' });
  const out = Object.assign({}, byStatus);
  for (const r of rows) {
    const s = effective(r, ov);
    if (s !== r.status) { out[r.status] = Math.max(0, (out[r.status] || 0) - 1); out[s] = (out[s] || 0) + 1; }
  }
  return out;
}

/**
 * Move an application to `to`. row = the applications row (id, status). Returns { from, to, changed, stored }.
 * Records the status history and keeps the overlay consistent.
 */
async function setStatus(row, to, userId) {
  const ov = await overlays();
  const from = effective(row, ov);
  if (from === to) return { from, to, changed: false };
  let stored = 'table';
  const hadOverlay = Boolean(ov[row.id]);
  if (to === row.status) {
    // back to the value already in the table: just drop the overlay
  } else {
    try { await db.update('applications', { id: `eq.${row.id}` }, { status: to }); }
    catch (e) {
      if (to !== 'assessment' || !isCheckViolation(e)) throw e;
      stored = 'overlay';
    }
  }
  if (stored === 'overlay') await kv.update(KEY, cur => Object.assign(cur || {}, { [row.id]: { stage: to, base_status: row.status, at: new Date().toISOString() } }), { empty: {} });
  else if (hadOverlay) await kv.update(KEY, cur => { const n = Object.assign({}, cur || {}); delete n[row.id]; return n; }, { empty: {} });
  await db.insert('application_status_history', [{ application_id: row.id, from_status: from, to_status: to, changed_by: userId || null }], { returning: false });
  return { from, to, changed: true, stored };
}

module.exports = { STATUSES, KEY, overlays, effective, applyOverlay, adjustCounts, setStatus, isCheckViolation };
