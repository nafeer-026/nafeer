'use strict';
/**
 * Automatic applicant emails.
 *
 * Application receipt: after a successful POST /api/apply the candidate gets a "We received your application"
 * email (English or Arabic, by the language of the form) from the connected Google (Gmail) account.
 * It never fails the application: when Google is not connected, the send fails or takes too long, or the
 * feature is switched off, the outcome is recorded on the application (applications.answers.receipt_email)
 * and the admin shows "Receipt email not sent" with a button to send it later.
 *
 * Settings (site_settings._recruitment_settings): { receipt_email: true|false } (default true), edited in
 * Website settings → Email templates.
 */
const { db } = require('./supabase');
const kv = require('./kv');
const google = require('./google');
const mail = require('./recruit-mail');

const SETTINGS_KEY = '_recruitment_settings';
const DEFAULT_SETTINGS = { receipt_email: true };
const SEND_TIMEOUT_MS = 8000;

async function getSettings() {
  let saved = {};
  try { saved = (await kv.get(SETTINGS_KEY)).value || {}; } catch (_) { saved = {}; }
  return { receipt_email: saved.receipt_email !== false };
}
async function saveSettings(patch) {
  const cur = await getSettings();
  const next = Object.assign({}, cur, patch);
  await kv.put(SETTINGS_KEY, next);
  return next;
}

function withTimeout(promise, ms) {
  let t;
  return Promise.race([promise, new Promise((_, rej) => { t = setTimeout(() => { const e = new Error('Gmail did not answer in time.'); e.code = 'timeout'; rej(e); }, ms); })]).finally(() => clearTimeout(t));
}
const nowIso = () => mail.isoUtc(new Date());
function reasonOf(e) {
  if (!e) return 'Unknown error';
  if (e instanceof google.GoogleNotConnected || e.code === 'google_not_connected') return 'Google is not connected (Website settings → Integrations).';
  if (e.code === 'timeout') return 'Gmail did not answer in time.';
  return String(e.message || e).slice(0, 200);
}

/** Render the receipt email for one application. */
async function draftReceipt({ lang, name, position }) {
  const L = lang === 'ar' ? 'ar' : 'en';
  const tpl = (await mail.loadTemplates())[`receipt_${L}`];
  const values = { name: name || '', position: position || (L === 'ar' ? 'الوظيفة' : 'the position') };
  return { lang: L, subject: mail.render(tpl.subject, values), body: mail.render(tpl.body, values) };
}

/**
 * Send the receipt email and record the outcome on the application. Never throws.
 *   app: { id, answers }  to: { name, email }  position: title in the form language
 *   opts.force: send even when the automatic receipt is switched off (manual "Send receipt now")
 *   opts.audit(action, target, context): activity log writer
 * Returns the record saved in answers.receipt_email: { status: sent | not_sent | off, at, reason?, from?, gmail_id?, subject? }
 */
async function sendReceipt({ app, to, lang, position, force = false, audit, sendImpl }) {
  let rec;
  try {
    const settings = await getSettings();
    if (!settings.receipt_email && !force) rec = { status: 'off', at: nowIso(), reason: 'Automatic receipt emails are switched off.' };
    else {
      const d = await draftReceipt({ lang, name: to.name, position });
      try {
        const sent = await withTimeout((sendImpl || google.sendGmail)({ to: to.email, toName: to.name, subject: d.subject, text: d.body, rtl: d.lang === 'ar' }), SEND_TIMEOUT_MS);
        rec = { status: 'sent', at: nowIso(), from: sent.from || null, gmail_id: sent.id || null, subject: d.subject, lang: d.lang };
      } catch (e) {
        rec = { status: 'not_sent', at: nowIso(), reason: reasonOf(e), lang: d.lang };
        console.error('receipt email not sent', app.id, rec.reason);
      }
    }
  } catch (e) {
    rec = { status: 'not_sent', at: nowIso(), reason: reasonOf(e) };
  }
  try {
    const answers = Object.assign({}, app.answers || {}, { receipt_email: rec });
    await db.update('applications', { id: `eq.${app.id}` }, { answers });
    app.answers = answers;
  } catch (e) { console.error('receipt record failed', app.id, e.message); }
  if (audit) {
    try {
      if (rec.status === 'sent') await audit('email.send', { type: 'application', id: app.id }, { kind: 'application_receipt', to: to.email, from: rec.from, subject: rec.subject, gmail_id: rec.gmail_id, automatic: !force });
      else await audit('email.not_sent', { type: 'application', id: app.id }, { kind: 'application_receipt', status: rec.status, reason: rec.reason });
    } catch (_) { /* audit never breaks the request */ }
  }
  return rec;
}

module.exports = { SETTINGS_KEY, DEFAULT_SETTINGS, getSettings, saveSettings, draftReceipt, sendReceipt, SEND_TIMEOUT_MS };
