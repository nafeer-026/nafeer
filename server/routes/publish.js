'use strict';
/** "Publish to website": trigger a Vercel Deploy Hook so the site is rebuilt from the CMS. Also the scheduled-publish cron. */
const crypto = require('crypto');
const config = require('../config');
const { db } = require('../supabase');
const { fail, jsonBody } = require('../http');
const v = require('../validate');
const { limit } = require('../ratelimit');
const { audit } = require('../audit');

const PUBLISH_PERMS = ['pages.publish', 'services.publish', 'projects.publish', 'articles.publish', 'settings.edit'];

async function trigger(reason, userId) {
  const [job] = await db.insert('publish_jobs', [{ requested_by: userId || null, reason, status: 'queued' }]);
  if (!config.deployHookUrl) {
    await db.update('publish_jobs', { id: `eq.${job.id}` }, { status: 'skipped', detail: 'VERCEL_DEPLOY_HOOK_URL is not configured', finished_at: new Date().toISOString() });
    return { job, status: 'skipped' };
  }
  let status = 'triggered'; let detail = '';
  try {
    const r = await fetch(config.deployHookUrl, { method: 'POST' });
    const text = (await r.text()).slice(0, 500);
    if (!r.ok) { status = 'failed'; detail = `HTTP ${r.status}: ${text}`; }
    else { try { const j = JSON.parse(text); detail = j.job ? `Vercel job ${j.job.id} (${j.job.state})` : text; } catch (_) { detail = text; } }
  } catch (e) { status = 'failed'; detail = e.message; }
  await db.update('publish_jobs', { id: `eq.${job.id}` }, { status, detail, finished_at: new Date().toISOString() });
  return { job, status, detail };
}

/**
 * Who may call the cron route:
 *  - "Authorization: Bearer <CRON_SECRET>" (CRON_SECRET from env, or derived from the service key when unset);
 *  - ONLY when CRON_SECRET is not set in the environment: Vercel's own cron request markers (x-vercel-cron header or
 *    user-agent vercel-cron/1.0). Vercel sends the Bearer header only when CRON_SECRET is set, and these markers can be
 *    spoofed, which is why the job is idempotent and harmless (see the route).
 * Returns 'secret' | 'vercel-cron' | null.
 */
function cronAuth(req) {
  const got = String(req.headers.authorization || '');
  const expected = config.cronSecret ? `Bearer ${config.cronSecret}` : '';
  if (expected && got.length === expected.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected))) return 'secret';
  if (!config.cronSecretFromEnv) {
    const ua = String(req.headers['user-agent'] || '');
    if (req.headers['x-vercel-cron'] !== undefined || /^vercel-cron\//i.test(ua)) return 'vercel-cron';
  }
  return null;
}

module.exports = (api) => {
  api.get('/api/admin/publish', { auth: true, perm: PUBLISH_PERMS.concat(['dashboard.view']) }, async () => {
    const jobs = await db.select('publish_jobs', { select: 'id,reason,status,detail,created_at,finished_at,admin_users(email,full_name)', order: 'created_at.desc', limit: 20 });
    const lastOk = jobs.find(j => j.status === 'triggered');
    const since = lastOk ? lastOk.created_at : '1970-01-01T00:00:00Z';
    const [entries, blocks, settings, pendingE, pendingB] = await Promise.all([
      db.count('entries', { updated_at: `gt.${since}` }),
      db.count('content_blocks', { updated_at: `gt.${since}` }),
      db.count('site_settings', { select: 'key', updated_at: `gt.${since}` }),
      db.count('entries', { pending: 'not.is.null' }),
      db.count('content_blocks', { pending: 'not.is.null' })
    ]);
    return { jobs, configured: Boolean(config.deployHookUrl), unpublished_changes: entries + blocks + settings, awaiting_approval: pendingE + pendingB, last_published_at: lastOk ? lastOk.created_at : null };
  });

  api.post('/api/admin/publish', { auth: true, perm: PUBLISH_PERMS }, async (ctx) => {
    const body = await jsonBody(ctx.req);
    const reason = v.str(body.reason, 'Note', { max: 200 }) || 'Manual publish';
    await limit('publish', 'site', 12, 3600, 'The website was published many times in the last hour. Please wait a little.');
    const r = await trigger(reason, ctx.user.id);
    await ctx.audit('site.publish', { type: 'publish_job', id: r.job.id }, { status: r.status, reason });
    if (r.status === 'skipped') fail(503, 'Publishing is not set up yet: add VERCEL_DEPLOY_HOOK_URL in Vercel (see docs/DEPLOYMENT.md). Your changes are saved.');
    if (r.status === 'failed') fail(502, 'Vercel did not accept the publish request. Your changes are saved; try again in a minute.');
    return { ok: true, message: 'Publishing started. The website updates in about 1–2 minutes.', job_id: r.job.id };
  });

  // Vercel Cron (vercel.json "crons"): publish scheduled entries whose time has come.
  // Idempotent and harmless: it only ever triggers a site rebuild (never changes content), only when an entry's
  // publish_at has passed since the last successful publish, never twice within 15 minutes, and at most 6 times a day.
  api.get('/api/cron/scheduled', {}, async ({ req }) => {
    const via = cronAuth(req);
    if (!via) fail(401, 'Unauthorized.');
    const lastOk = await db.select('publish_jobs', { status: 'eq.triggered', select: 'created_at', order: 'created_at.desc', limit: 1 }, { single: true });
    const since = lastOk ? lastOk.created_at : '1970-01-01T00:00:00Z';
    const now = new Date().toISOString();
    const due = await db.select('entries', { status: 'eq.scheduled', and: `(publish_at.lte.${now},publish_at.gt.${since})`, select: 'id,slug,kind' });
    if (!due.length) return { ok: true, due: 0 };
    const recent = await db.count('publish_jobs', { status: 'in.(queued,triggered)', created_at: `gte.${new Date(Date.now() - 15 * 60000).toISOString()}` });
    if (recent) return { ok: true, due: due.length, status: 'already_publishing' };
    await limit('cron_publish', 'site', 6, 86400, 'Scheduled publishing already ran several times today.');
    const r = await trigger(`Scheduled: ${due.map(d => d.slug).join(', ').slice(0, 180)}`, null);
    await audit(req, null, 'site.publish_scheduled', { type: 'publish_job', id: r.job.id }, { entries: due.map(d => d.id), status: r.status, via });
    return { ok: true, due: due.length, status: r.status };
  });
};
module.exports.cronAuth = cronAuth;
