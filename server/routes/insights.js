'use strict';
/** Dashboard overview, analytics (real data only), activity log viewer, SEO overview. */
const crypto = require('crypto');
const config = require('../config');
const { db } = require('../supabase');
const { fail } = require('../http');
const v = require('../validate');
const stages = require('../stages');

/* ---------- GA4 Data API (optional, only when credentials are configured) ---------- */
let gaToken = { value: null, exp: 0 };
async function googleToken() {
  if (gaToken.value && gaToken.exp > Date.now() + 60000) return gaToken.value;
  const now = Math.floor(Date.now() / 1000);
  const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({ iss: config.analytics.ga4ClientEmail, scope: 'https://www.googleapis.com/auth/analytics.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const sig = crypto.sign('RSA-SHA256', Buffer.from(unsigned), config.analytics.ga4PrivateKey).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${unsigned}.${sig}` });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || 'Google token request failed');
  gaToken = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return gaToken.value;
}
async function ga4Report(days) {
  const token = await googleToken();
  const run = async body => {
    const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(config.analytics.ga4PropertyId)}:runReport`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) throw new Error((j.error && j.error.message) || 'GA4 report failed');
    return j;
  };
  const range = [{ startDate: `${days}daysAgo`, endDate: 'today' }];
  const [daily, pages, sources] = await Promise.all([
    run({ dateRanges: range, dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }], orderBys: [{ dimension: { dimensionName: 'date' } }] }),
    run({ dateRanges: range, dimensions: [{ name: 'pagePath' }], metrics: [{ name: 'screenPageViews' }], orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }], limit: 10 }),
    run({ dateRanges: range, dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 8 })
  ]);
  const rows = (j, n) => (j.rows || []).map(r => ({ key: r.dimensionValues[0].value, values: r.metricValues.slice(0, n).map(m => Number(m.value)) }));
  return {
    daily: rows(daily, 2).map(r => ({ day: `${r.key.slice(0, 4)}-${r.key.slice(4, 6)}-${r.key.slice(6, 8)}`, users: r.values[0], views: r.values[1] })),
    top_pages: rows(pages, 1).map(r => ({ path: r.key, views: r.values[0] })),
    channels: rows(sources, 1).map(r => ({ channel: r.key, sessions: r.values[0] }))
  };
}

async function contentCounts() {
  const kinds = ['service', 'project', 'article'];
  const out = {};
  await Promise.all(kinds.map(async k => {
    const [published, draft, scheduled] = await Promise.all([
      db.count('entries', { kind: `eq.${k}`, status: 'eq.published' }),
      db.count('entries', { kind: `eq.${k}`, status: 'eq.draft' }),
      db.count('entries', { kind: `eq.${k}`, status: 'eq.scheduled' })
    ]);
    out[k] = { published, draft, scheduled };
  }));
  return out;
}

module.exports = (api) => {
  api.get('/api/admin/dashboard', { auth: true, perm: ['dashboard.view'] }, async (ctx) => {
    const out = { cards: {}, can: {} };
    const canApps = ctx.can('applications.view') || ctx.can('applications.view_assigned');
    const jobs = [];
    if (canApps) {
      const assignedOnly = !ctx.can('applications.view');
      jobs.push((async () => {
        if (assignedOnly) {
          const rows = await db.select('applications', { assigned_to: `eq.${ctx.user.id}`, archived: 'eq.false', select: 'id,status' });
          const ov = await stages.overlays();
          const by = {}; rows.forEach(r => { const s = stages.effective(r, ov); by[s] = (by[s] || 0) + 1; });
          out.cards.applications_by_status = by; out.cards.assigned_only = true;
        } else {
          const rows = await db.rpc('application_status_counts');
          out.cards.applications_by_status = await stages.adjustCounts(Object.fromEntries(rows.map(r => [r.status, Number(r.total)])));
          out.trend = await db.rpc('application_trends', { p_days: 30 });
          out.cards.applications_7d = out.trend.slice(-7).reduce((s, d) => s + Number(d.total), 0);
        }
      })());
    }
    if (ctx.can('vacancies.view')) jobs.push((async () => { out.cards.active_vacancies = await db.count('vacancies', { status: 'eq.published' }); })());
    if (ctx.can('articles.view') || ctx.can('projects.view') || ctx.can('services.view')) jobs.push((async () => { out.cards.content = await contentCounts(); })());
    if (ctx.can('logs.view')) jobs.push((async () => { out.recent_activity = await db.select('activity_log', { select: 'id,actor_email,action,target_type,target_id,created_at', order: 'created_at.desc', limit: 10 }); })());
    else jobs.push((async () => { out.recent_activity = await db.select('activity_log', { actor_id: `eq.${ctx.user.id}`, select: 'id,actor_email,action,target_type,target_id,created_at', order: 'created_at.desc', limit: 10 }); out.activity_scope = 'mine'; })());
    if (ctx.can('leads.view') || ctx.can('leads.manage')) jobs.push((async () => {
      try { out.cards.leads = await require('./leads').leadCounts(); } catch (e) { console.error('lead counts', e.message); }
    })());
    jobs.push((async () => {
      const [pe, pb] = await Promise.all([db.count('entries', { pending: 'not.is.null' }), db.count('content_blocks', { pending: 'not.is.null' })]);
      out.cards.awaiting_approval = pe + pb;
    })());
    await Promise.all(jobs);
    return out;
  });

  api.get('/api/admin/analytics', { auth: true, perm: ['analytics.view', 'applications.view'] }, async (ctx) => {
    const days = v.int(ctx.query.days || 90, 'days', { min: 7, max: 365 });
    const out = { days };
    if (ctx.can('applications.view')) {
      const [trend, statuses, byVacancy, total] = await Promise.all([
        db.rpc('application_trends', { p_days: days }), db.rpc('application_status_counts'), db.rpc('application_vacancy_counts'), db.count('applications', {})
      ]);
      const st = await stages.adjustCounts(Object.fromEntries(statuses.map(s => [s.status, Number(s.total)])));
      const active = Object.values(st).reduce((a, b) => a + b, 0);
      const reached = k => k.reduce((s, x) => s + (st[x] || 0), 0);
      out.recruitment = {
        trend: trend.map(t => ({ day: t.day, total: Number(t.total) })), by_status: st, total_all_time: total,
        by_vacancy: byVacancy.map(r => ({ ...r, total: Number(r.total), hired: Number(r.hired), shortlisted: Number(r.shortlisted) })),
        funnel: [
          { stage: 'Received', count: active },
          { stage: 'Reviewed', count: reached(['under_review', 'shortlisted', 'assessment', 'interview', 'hired', 'rejected']) },
          { stage: 'Shortlisted', count: reached(['shortlisted', 'assessment', 'interview', 'hired']) },
          { stage: 'Interview', count: reached(['interview', 'hired']) },
          { stage: 'Hired', count: reached(['hired']) }
        ]
      };
    }
    if (ctx.can('analytics.view')) {
      out.content = await contentCounts();
      const a = config.analytics;
      out.web = { ga4_configured: Boolean(a.ga4PropertyId && a.ga4ClientEmail && a.ga4PrivateKey), vercel_web_analytics: a.vercelWebAnalytics };
      if (out.web.ga4_configured) {
        try { out.web.ga4 = await ga4Report(Math.min(days, 90)); } catch (e) { out.web.ga4_error = 'Google Analytics could not be reached: ' + e.message.slice(0, 200); }
      }
    }
    return out;
  });

  api.get('/api/admin/activity', { auth: true, perm: ['logs.view'] }, async (ctx) => {
    const q = ctx.query;
    const per = v.int(q.per || 50, 'per', { min: 1, max: 200 });
    const page = v.int(q.page || 1, 'page', { min: 1, max: 10000 });
    const p = { select: 'id,actor_id,actor_email,action,target_type,target_id,context,created_at', order: 'created_at.desc', limit: per, offset: (page - 1) * per };
    if (q.user) p.actor_id = `eq.${v.uuid(q.user, 'user')}`;
    if (q.action) { const a = v.str(q.action, 'action', { max: 60 }).replace(/[^a-z_.]/g, ''); if (a) p.action = a.includes('.') ? `eq.${a}` : `like.${a}.*`; }
    const and = [];
    if (q.from) and.push(`created_at.gte.${v.date(q.from, 'from')}T00:00:00+08:00`);
    if (q.to) and.push(`created_at.lte.${v.date(q.to, 'to')}T23:59:59+08:00`);
    if (and.length) p.and = `(${and.join(',')})`;
    const { rows, count } = await db.select('activity_log', p, { count: true });
    await ctx.audit('logs.view', { type: 'activity_log' }, { filters: q });
    return { items: rows, total: count, page, per };
  });

  api.get('/api/admin/seo', { auth: true, perm: ['seo.edit', 'seo.view', 'pages.view', 'articles.view', 'services.view', 'projects.view'] }, async () => {
    const source = require('../../scripts/site/source');
    const [entries, blocks] = await Promise.all([
      db.select('entries', { select: 'id,kind,slug,status,title_en,title_ar,excerpt_en,excerpt_ar,seo,links,body_en', order: 'kind,sort_order', limit: 5000 }),
      db.select('content_blocks', { select: 'id,page,block_key,data_en,data_ar', block_key: 'eq.seo' })
    ]);
    const L = source.loadLocal();
    const warn = (t, d) => { const w = []; if (!t) w.push('missing title'); else if (t.length > 75) w.push('title over 75 characters'); if (!d) w.push('missing description'); else if (d.length < 70 || d.length > 175) w.push(`description ${d.length} characters (aim for 70–175)`); return w; };
    const rows = entries.map(e => {
      const s = e.seo || {}; const se = s.en || {}; const sa = s.ar || {};
      let tEn = se.title, tAr = sa.title, dEn = se.description || e.excerpt_en, dAr = sa.description || e.excerpt_ar;
      if (e.kind === 'project') { const c = (e.links || {}).client || ''; tEn = tEn || `${c}: ${(e.body_en || {}).seoTitle || e.title_en} | NAFEER`; tAr = tAr || `${c}: ${e.title_ar} | نفير الرقمي`; }
      return { type: e.kind, id: e.id, slug: e.slug, status: e.status, label: e.title_en, en: { title: tEn, description: dEn, ...se }, ar: { title: tAr, description: dAr, ...sa }, warnings: warn(tEn, dEn).map(x => 'EN: ' + x).concat(warn(tAr, dAr).map(x => 'AR: ' + x)) };
    });
    const pageKeys = { home: ['homeTitle', 'homeDesc'], services_hub: ['servicesHubTitle', 'servicesHubDesc'], blog_hub: ['blogHubTitle', 'blogHubDesc'], work_hub: ['workHubTitle', 'workHubDesc'], contact: ['contactTitleMeta', 'contactDescMeta'], careers: ['metaTitle', 'metaDesc'] };
    const pages = blocks.map(b => {
      const [tk, dk] = pageKeys[b.page] || ['title', 'description'];
      const en = b.data_en || {}; const ar = b.data_ar || {};
      return { type: 'page', id: b.id, slug: b.page, label: b.page, en: { ...en, title: en[tk], description: en[dk] }, ar: { ...ar, title: ar[tk], description: ar[dk] }, keys: { title: tk, description: dk }, warnings: warn(en[tk], en[dk]).map(x => 'EN: ' + x).concat(warn(ar[tk], ar[dk]).map(x => 'AR: ' + x)) };
    });
    return { pages, entries: rows, defaults_note: L ? 'Pages without an override use the site-wide defaults in Settings → SEO defaults.' : '' };
  });
};
