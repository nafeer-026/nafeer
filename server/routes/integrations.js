'use strict';
/**
 * Third-party insights shown in the admin:
 *   GET /api/admin/insights/clarity          Microsoft Clarity Data Export API (live insights, last 3 days)
 *   GET /api/admin/insights/search-console   Google Search Console search analytics (last 28 days)
 *
 * Both are cached in site_settings (keys _cache_clarity / _cache_gsc) for INSIGHTS_CACHE_HOURS (default 6).
 * Clarity allows only 10 export calls per project per day, so the API spends at most CLARITY_DAILY_BUDGET (8)
 * of them per UTC day and a manual refresh is only honoured when the cached copy is older than 30 minutes.
 * Nothing is invented: when a service is not connected the response says so and carries no numbers.
 */
const config = require('../config');
const kv = require('../kv');
const google = require('../google');
const { db } = require('../supabase');

const CLARITY_URL = 'https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=3';
const CLARITY_DAILY_BUDGET = 8;
const MIN_FORCE_AGE_MS = 30 * 60000;
const GSC_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';

const cacheMs = () => config.cacheHours * 3600000;
const pad2 = n => String(n).padStart(2, '0');
const ymdUtc = d => `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
const utcDay = (d = new Date()) => ymdUtc(d);
const num = x => { const n = Number(x); return Number.isFinite(n) ? n : 0; };
const norm = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

/* ------------------------------------------------------------- Clarity ------------------------------------------------------------- */

/** Effective Clarity project ID: Website settings → Tracking wins, then the CLARITY_PROJECT_ID env var. */
async function clarityProjectId() {
  try {
    const row = await db.select('site_settings', { key: 'eq.analytics', select: 'value' }, { single: true });
    const id = row && row.value && row.value.clarity_project_id;
    if (id) return String(id);
  } catch (_) { /* fall back to env */ }
  return config.analytics.clarityProjectId;
}

/** Turn a list of {label..., count...} rows into [{label, value}] using the first text and first count-like field. */
function labelled(rows, preferLabel) {
  return (rows || []).map(r => {
    const keys = Object.keys(r || {});
    const lk = (preferLabel && keys.find(k => preferLabel.test(k))) || keys.find(k => typeof r[k] === 'string' && isNaN(Number(r[k])));
    const vk = keys.find(k => /visit|count|session/i.test(k) && !isNaN(Number(r[k])));
    return lk && vk ? { label: String(r[lk]), value: num(r[vk]) } : null;
  }).filter(Boolean).sort((a, b) => b.value - a.value).slice(0, 10);
}

/** Parse the Clarity live-insights array into the figures the admin shows. Unknown shapes become nulls, never zeros. */
function parseClarity(arr) {
  const by = {};
  for (const m of Array.isArray(arr) ? arr : []) by[norm(m.metricName)] = Array.isArray(m.information) ? m.information : [];
  const out = { sessions: null, bot_sessions: null, users: null, pages_per_session: null, scroll_depth: null, engagement: null, dead_clicks: null, rage_clicks: null, quickbacks: null, script_errors: null, top_pages: [], referrers: [], devices: [], countries: [] };
  const t = by.traffic;
  if (t && t.length) {
    out.sessions = t.reduce((s, r) => s + num(r.totalSessionCount), 0);
    out.bot_sessions = t.reduce((s, r) => s + num(r.totalBotSessionCount), 0);
    out.users = t.reduce((s, r) => s + num(r.distantUserCount), 0);
    const w = t.reduce((s, r) => s + num(r.totalSessionCount), 0);
    out.pages_per_session = w ? Math.round(t.reduce((s, r) => s + num(r.PagesPerSessionPercentage) * num(r.totalSessionCount), 0) / w * 100) / 100 : (t[0].PagesPerSessionPercentage !== undefined ? num(t[0].PagesPerSessionPercentage) : null);
  }
  if (by.scrolldepth && by.scrolldepth[0] && by.scrolldepth[0].averageScrollDepth !== undefined) out.scroll_depth = Math.round(num(by.scrolldepth[0].averageScrollDepth) * 10) / 10;
  if (by.engagementtime && by.engagementtime[0]) out.engagement = { total_seconds: num(by.engagementtime[0].totalTime), active_seconds: num(by.engagementtime[0].activeTime) };
  const clicks = k => {
    const r = by[k] && by[k][0]; if (!r) return null;
    return { sessions: num(r.sessionsCount), percent: r.sessionsWithMetricPercentage !== undefined ? num(r.sessionsWithMetricPercentage) : null, total: r.subTotal !== undefined ? num(r.subTotal) : null };
  };
  out.dead_clicks = clicks('deadclickcount'); out.rage_clicks = clicks('rageclickcount'); out.quickbacks = clicks('quickbackclick'); out.script_errors = clicks('scripterrorcount');
  out.top_pages = labelled(by.popularpages, /url|page/i);
  out.referrers = labelled(by.referrerurl, /url|referr|name/i);
  out.devices = labelled(by.device, /device|name/i);
  out.countries = labelled(by.countryregion || by.country, /country|region|name/i);
  out.metrics_seen = Object.keys(by);
  return out;
}

async function clarityReport({ refresh = false, fetchImpl = fetch } = {}) {
  const projectId = await clarityProjectId();
  const base = { project_id: projectId || null, tracking: Boolean(projectId), dashboard_url: projectId ? `https://clarity.microsoft.com/projects/view/${encodeURIComponent(projectId)}/dashboard` : 'https://clarity.microsoft.com/' };
  if (!config.analytics.clarityApiToken) return Object.assign(base, { connected: false });
  const cur = (await kv.get('_cache_clarity')).value || {};
  const now = Date.now();
  const age = cur.fetched_at ? now - Date.parse(cur.fetched_at) : Infinity;
  const calls = cur.calls && cur.calls.day === utcDay() ? cur.calls.n : 0;
  const answer = (extra) => Object.assign(base, { connected: true, fetched_at: cur.fetched_at || null, data: cur.data || null, error: cur.error || null, calls_today: calls, daily_budget: CLARITY_DAILY_BUDGET, cache_hours: config.cacheHours }, extra || {});

  const wantFetch = age > cacheMs() || (refresh && age > MIN_FORCE_AGE_MS);
  if (!wantFetch) return answer({ cached: true, note: refresh && cur.data ? 'Updated less than 30 minutes ago; showing the saved copy to stay inside Clarity\'s 10 requests per day.' : null });
  if (calls >= CLARITY_DAILY_BUDGET) return answer({ cached: true, note: `Today's Clarity request budget (${CLARITY_DAILY_BUDGET} of 10) is used; showing the last saved copy. It refreshes after midnight UTC.` });
  if (cur.lock_until && Date.parse(cur.lock_until) > now) return answer({ cached: true, note: 'Another refresh is running; showing the last saved copy.' });

  // take the lock and count the call before spending it
  const next = Object.assign({}, cur, { lock_until: new Date(now + 60000).toISOString(), calls: { day: utcDay(), n: calls + 1 } });
  await kv.put('_cache_clarity', next);
  let res, body;
  try {
    res = await fetchImpl(CLARITY_URL, { headers: { Authorization: `Bearer ${config.analytics.clarityApiToken}`, 'Content-Type': 'application/json' } });
    body = await res.json().catch(() => null);
  } catch (e) { res = { ok: false, status: 0 }; body = { message: e.message }; }
  if (res.ok && Array.isArray(body)) {
    Object.assign(next, { fetched_at: new Date().toISOString(), data: parseClarity(body), error: null, lock_until: null });
  } else {
    const msg = res.status === 401 ? 'Clarity refused the API token (401). Generate a new token in Clarity → Settings → Data Export and update CLARITY_API_TOKEN.'
      : res.status === 403 ? 'The Clarity token is not allowed to export this project (403).'
      : res.status === 429 ? 'Clarity\'s daily limit of 10 requests is reached; the saved copy is shown until tomorrow (UTC).'
      : `Clarity could not be reached (${res.status || 'network'}).`;
    if (res.status === 429) next.calls = { day: utcDay(), n: CLARITY_DAILY_BUDGET };
    Object.assign(next, { error: msg, error_at: new Date().toISOString(), lock_until: null });
  }
  await kv.put('_cache_clarity', next);
  Object.assign(cur, next);
  return answer({ cached: false, calls_today: next.calls.n });
}

/* --------------------------------------------------------- Search Console --------------------------------------------------------- */

function gscRange(today = new Date()) {
  const d = n => { const x = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - n)); return ymdUtc(x); };
  // Search Console data lags 1–3 days; the window ends yesterday and spans 28 days, plus the 28 days before for comparison.
  return { start: d(28), end: d(1), prevStart: d(56), prevEnd: d(29) };
}
const round = (x, p) => Math.round(x * Math.pow(10, p)) / Math.pow(10, p);
function row(r) { return { key: (r.keys || [])[0] || '', clicks: num(r.clicks), impressions: num(r.impressions), ctr: round(num(r.ctr) * 100, 2), position: round(num(r.position), 1) }; }

async function gscFetch({ fetchImpl = fetch, creds, site, today } = {}) {
  const token = await google.accessToken(creds, GSC_SCOPE);
  const R = gscRange(today);
  const q = async body => {
    const r = await fetchImpl(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ dataState: 'all' }, body)) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error((j.error && j.error.message) || `Search Console request failed (${r.status})`); e.status = r.status; throw e; }
    return j.rows || [];
  };
  const [tot, prev, daily, queries, pages] = await Promise.all([
    q({ startDate: R.start, endDate: R.end }),
    q({ startDate: R.prevStart, endDate: R.prevEnd }),
    q({ startDate: R.start, endDate: R.end, dimensions: ['date'], rowLimit: 100 }),
    q({ startDate: R.start, endDate: R.end, dimensions: ['query'], rowLimit: 25 }),
    q({ startDate: R.start, endDate: R.end, dimensions: ['page'], rowLimit: 25 })
  ]);
  const totals = tot[0] ? row(tot[0]) : { clicks: 0, impressions: 0, ctr: 0, position: null };
  delete totals.key;
  const previous = prev[0] ? row(prev[0]) : null; if (previous) delete previous.key;
  return { range: { start: R.start, end: R.end }, previous_range: { start: R.prevStart, end: R.prevEnd }, totals, previous,
    daily: daily.map(row).map(r => ({ day: r.key, clicks: r.clicks, impressions: r.impressions, position: r.position })).sort((a, b) => a.day < b.day ? -1 : 1),
    queries: queries.map(row).map(r => ({ query: r.key, clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position })),
    pages: pages.map(row).map(r => ({ page: r.key, clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position })) };
}

async function gscReport({ refresh = false, fetchImpl = fetch } = {}) {
  const creds = google.parseServiceAccount(config.analytics.gscServiceAccountJson);
  const site = config.analytics.gscSiteUrl;
  const base = { site_url: site, console_url: `https://search.google.com/search-console?resource_id=${encodeURIComponent(site)}` };
  if (!creds) return Object.assign(base, { connected: false, key_invalid: Boolean(config.analytics.gscServiceAccountJson) });
  base.service_account_email = creds.client_email; // not secret: needed to grant access in Search Console
  const cur = (await kv.get('_cache_gsc')).value || {};
  const age = cur.fetched_at && cur.site_url === site ? Date.now() - Date.parse(cur.fetched_at) : Infinity;
  const answer = extra => Object.assign(base, { connected: true, fetched_at: cur.site_url === site ? cur.fetched_at || null : null, data: cur.site_url === site ? cur.data || null : null, error: cur.error || null, cache_hours: config.cacheHours }, extra || {});
  if (age < cacheMs() && !(refresh && age > 5 * 60000)) return answer({ cached: true });
  try {
    const data = await gscFetch({ fetchImpl, creds, site });
    Object.assign(cur, { site_url: site, fetched_at: new Date().toISOString(), data, error: null });
  } catch (e) {
    const msg = e.status === 403 ? `Search Console refused access to ${site}. Add ${creds.client_email} as a user (Restricted is enough) on that property, or check GSC_SITE_URL.`
      : e.status === 404 ? `Search Console property ${site} was not found. Set GSC_SITE_URL to the exact property (sc-domain:nafeerdigital.com or https://www.nafeerdigital.com/).`
      : 'Search Console could not be reached: ' + String(e.message).slice(0, 200);
    Object.assign(cur, { error: msg, error_at: new Date().toISOString() });
  }
  await kv.put('_cache_gsc', cur);
  return answer({ cached: false });
}

module.exports = (api) => {
  api.get('/api/admin/insights/clarity', { auth: true, perm: ['analytics.view'] }, async (ctx) => clarityReport({ refresh: ctx.query.refresh === '1' }));
  api.get('/api/admin/insights/search-console', { auth: true, perm: ['analytics.view', 'seo.edit', 'seo.view'] }, async (ctx) => gscReport({ refresh: ctx.query.refresh === '1' }));
};
module.exports.parseClarity = parseClarity;
module.exports.clarityReport = clarityReport;
module.exports.gscReport = gscReport;
module.exports.gscRange = gscRange;
module.exports.CLARITY_DAILY_BUDGET = CLARITY_DAILY_BUDGET;
