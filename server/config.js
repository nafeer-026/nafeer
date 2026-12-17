'use strict';
/** Runtime configuration. Every secret comes from the environment; nothing is hard-coded. */
const env = process.env;

function num(v, d) { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : d; }

const config = {
  supabaseUrl: (env.SUPABASE_URL || '').replace(/\/+$/, ''),
  serviceKey: env.SUPABASE_SERVICE_KEY || '',
  anonKey: env.SUPABASE_ANON_KEY || '',
  sessionSecret: env.SESSION_SECRET || '',
  siteUrl: (env.SITE_URL || 'https://nafeerdigital.com').replace(/\/+$/, ''),
  deployHookUrl: env.VERCEL_DEPLOY_HOOK_URL || '',
  cronSecret: env.CRON_SECRET || '',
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
    vercelWebAnalytics: env.VERCEL_WEB_ANALYTICS === '1'
  }
};

config.ready = () => Boolean(config.supabaseUrl && config.serviceKey && config.sessionSecret && config.sessionSecret.length >= 32);
module.exports = config;
