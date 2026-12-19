'use strict';
/**
 * Runtime configuration. Every secret comes from the environment; nothing is hard-coded.
 * SESSION_SECRET and CRON_SECRET are optional: when unset they are derived from SUPABASE_SERVICE_KEY with
 * HKDF-SHA256 (info "nafeer-session-v1" / "nafeer-cron-v1"), so the deployment only needs the Supabase keys.
 * Explicit env values always win. Rotating the service key changes derived values (everyone is signed out).
 */
const crypto = require('crypto');
const env = process.env;

/** HKDF-SHA256(ikm, salt = empty, info) -> 32 bytes, hex. Returns '' when there is no key to derive from. */
function derive(ikm, info) {
  if (!ikm) return '';
  return Buffer.from(crypto.hkdfSync('sha256', Buffer.from(ikm, 'utf8'), Buffer.alloc(0), Buffer.from(info, 'utf8'), 32)).toString('hex');
}

function num(v, d) { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : d; }

const config = {
  supabaseUrl: (env.SUPABASE_URL || '').replace(/\/+$/, ''),
  serviceKey: env.SUPABASE_SERVICE_KEY || '',
  anonKey: env.SUPABASE_ANON_KEY || '',
  sessionSecret: env.SESSION_SECRET || derive(env.SUPABASE_SERVICE_KEY, 'nafeer-session-v1'),
  sessionSecretSource: env.SESSION_SECRET ? 'env' : env.SUPABASE_SERVICE_KEY ? 'derived' : 'missing',
  siteUrl: (env.SITE_URL || 'https://nafeerdigital.com').replace(/\/+$/, ''),
  deployHookUrl: env.VERCEL_DEPLOY_HOOK_URL || '',
  cronSecret: env.CRON_SECRET || derive(env.SUPABASE_SERVICE_KEY, 'nafeer-cron-v1'),
  cronSecretFromEnv: Boolean(env.CRON_SECRET),
  // Session lifetime: idle timeout and absolute lifetime (minutes)
  idleMinutes: num(env.SESSION_IDLE_MINUTES, 60),
  absoluteMinutes: num(env.SESSION_ABSOLUTE_MINUTES, 12 * 60),
  // Login lockout
  lockoutThreshold: num(env.LOGIN_LOCKOUT_THRESHOLD, 5),
  lockoutWindowMinutes: num(env.LOGIN_LOCKOUT_MINUTES, 15),
  // "email" (GoTrue sends the invite) or "link" (return the link to the inviter to share manually)
  inviteDelivery: env.INVITE_DELIVERY === 'link' ? 'link' : 'email',
  // Allow http cookies for local development/tests only
  insecureCookies: env.ADMIN_INSECURE_COOKIES === '1',
  analytics: {
    ga4PropertyId: env.GA4_PROPERTY_ID || '',
    ga4ClientEmail: env.GA4_CLIENT_EMAIL || '',
    ga4PrivateKey: (env.GA4_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    vercelWebAnalytics: env.VERCEL_WEB_ANALYTICS === '1',
    // Microsoft Clarity: project ID (tracking script, also settable in Website settings) and Data Export API token
    clarityProjectId: (env.CLARITY_PROJECT_ID || 'zv9qxe5dwp').trim(), // NAFEER DIGITAL's Clarity project (default)
    clarityApiToken: (env.CLARITY_API_TOKEN || '').trim(),
    // Google Search Console: property and service-account key (raw JSON or base64 JSON)
    gscSiteUrl: (env.GSC_SITE_URL || 'sc-domain:nafeerdigital.com').trim(),
    gscServiceAccountJson: env.GSC_SERVICE_ACCOUNT_JSON || ''
  },
  cacheHours: num(env.INSIGHTS_CACHE_HOURS, 6)
};

config.ready = () => Boolean(config.supabaseUrl && config.serviceKey && config.sessionSecret && config.sessionSecret.length >= 32);
config.derive = derive;
module.exports = config;
