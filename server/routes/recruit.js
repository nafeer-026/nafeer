'use strict';
/**
 * Interviews (Google Calendar event + Google Meet link + Gmail invitation) and practical assessments
 * (Gmail email with a task and deadline), sent from the application page, plus the editable email templates.
 *
 * Records live in site_settings (_recruitment) as { interviews: [...], assessments: [...] } (no migration needed).
 * Sending needs recruitment.interview (or the Super Admin) and access to the application. Every email that goes
 * out, every scheduled / cancelled interview and every template change is written to the activity log.
 *
 *   GET    /api/admin/recruitment/upcoming                 upcoming interviews (+ open assessments) the user may see
 *   GET    /api/admin/applications/:id/recruitment         interviews + assessments of one application, Google state
 *   POST   /api/admin/applications/:id/interviews/draft    auto-written invitation (subject + body) for the chosen slot
 *   POST   /api/admin/applications/:id/interviews          create the Meet event and (by default) send the edited email
 *   PATCH  /api/admin/interviews/:iid                      status scheduled | completed | no_show, notes
 *   POST   /api/admin/interviews/:iid/cancel               delete the calendar event, mark cancelled
 *   POST   /api/admin/applications/:id/assessments/draft   auto-written assessment email
 *   POST   /api/admin/applications/:id/assessments         send the edited assessment email
 *   PATCH  /api/admin/assessments/:aid                     status sent | submitted | passed | failed, notes
 *   POST   /api/admin/applications/:id/decision/draft      auto-written rejection or acceptance / offer email
 *   POST   /api/admin/applications/:id/decision            send it and (by default) set the status to Rejected / Hired
 *   POST   /api/admin/applications/:id/receipt             send the "We received your application" email now
 *   GET    /api/admin/email-templates                      templates (saved or default) + automatic email settings
 *   PUT    /api/admin/email-templates                      save templates (empty field = default)
 *   PUT    /api/admin/recruitment/settings                 { receipt_email: true|false }
 */
const crypto = require('crypto');
const { db } = require('../supabase');
const { fail, jsonBody } = require('../http');
const v = require('../validate');
const kv = require('../kv');
const google = require('../google');
const mail = require('../recruit-mail');
const stages = require('../stages');
const { loadVisible } = require('./applications');
const applicantMail = require('../applicant-mail');

const KEY = '_recruitment';
const SEND = ['recruitment.interview'];
const READ = ['recruitment.interview', 'applications.view', 'applications.view_assigned'];
const TEMPLATE_PERMS = ['recruitment.interview', 'settings.edit'];
const INTERVIEW_STATUSES = ['scheduled', 'completed', 'no_show', 'cancelled'];
const ASSESSMENT_STATUSES = ['sent', 'submitted', 'passed', 'failed', 'cancelled'];
const EMPTY = { interviews: [], assessments: [], emails: [] };
const DECISIONS = { rejection: { status: 'rejected', label: 'Rejection' }, acceptance: { status: 'hired', label: 'Acceptance / offer' } };

async function store() { try { return Object.assign({ interviews: [], assessments: [], emails: [] }, (await kv.get(KEY)).value || {}); } catch (_) { return { interviews: [], assessments: [], emails: [] }; } }
const nowIso = () => mail.isoUtc(new Date());
const who = ctx => ({ id: ctx.user.id, email: ctx.user.email, name: ctx.user.full_name || null });

/** Which application ids may this user see? null = all. */
async function visibleIds(ctx) {
  if (ctx.can('applications.view')) return null;
  if (!ctx.can('applications.view_assigned')) return [];
  const rows = await db.select('applications', { assigned_to: `eq.${ctx.user.id}`, select: 'id' });
  return rows.map(r => r.id);
}

/* ---------- input ---------- */
function slotFrom(body) {
  const date = v.date(body.date, 'Date', true);
  const time = v.str(body.time, 'Time', { required: true, max: 5 });
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) fail(400, 'Time must look like 14:30.', { field: 'time' });
  const tz = body.tz ? v.oneOf(body.tz, 'Time zone', Object.keys(mail.TIMEZONES)) : mail.DEFAULT_TZ;
  const duration = v.int(body.duration === undefined ? 30 : body.duration, 'Duration', { min: 10, max: 240, required: true });
  return { date, time, tz, duration };
}
const langOf = (body, row) => (body.lang ? v.oneOf(body.lang, 'Email language', ['en', 'ar']) : (row.lang === 'ar' ? 'ar' : 'en'));
function positionOf(row, lang) {
  const vac = row.vacancies || {};
  return (lang === 'ar' ? (vac.title_ar || row.position_label || vac.title_en) : (vac.title_en || row.position_label)) || (lang === 'ar' ? 'الوظيفة' : 'the position');
}
function applicantOf(row) {
  const ap = row.applicants || {};
  if (!ap.email) fail(400, 'This applicant has no email address.');
  return { name: ap.full_name || '', email: ap.email };
}

/* ---------- drafting ---------- */
function interviewValues(row, slot, lang) {
  const at = mail.zonedToUtc(slot.date, slot.time, slot.tz);
  return { at, values: { name: applicantOf(row).name, position: positionOf(row, lang), date: mail.formatDate(at, slot.tz, lang), time: mail.formatTime(at, slot.tz, lang), duration: String(slot.duration) } };
}
function assessmentFrom(body) {
  const type = v.oneOf(body.type, 'Assessment type', Object.keys(mail.ASSESSMENT_TYPES));
  const task = v.str(body.task, 'Task', { required: true, max: 4000 });
  const date = v.date(body.deadline_date, 'Deadline', true);
  const time = body.deadline_time ? v.str(body.deadline_time, 'Deadline time', { max: 5 }) : '23:59';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) fail(400, 'Deadline time must look like 23:59.', { field: 'deadline_time' });
  const tz = body.tz ? v.oneOf(body.tz, 'Time zone', Object.keys(mail.TIMEZONES)) : mail.DEFAULT_TZ;
  const typeOther = body.type === 'other' ? v.str(body.type_other, 'Assessment type', { max: 80 }) : null;
  return { type, typeOther, task, date, time, tz };
}
function assessmentValues(row, a, lang) {
  const at = mail.zonedToUtc(a.date, a.time, a.tz);
  const typeLabel = a.typeOther || mail.ASSESSMENT_TYPES[a.type][lang];
  return { at, values: { name: applicantOf(row).name, position: positionOf(row, lang), type: typeLabel, task: a.task, deadline: `${mail.formatDate(at, a.tz, lang)}, ${mail.formatTime(at, a.tz, lang)}` } };
}
function emailFrom(body) {
  return { subject: v.str(body.subject, 'Email subject', { required: true, max: 200 }), body: v.str(body.body, 'Email text', { required: true, max: 10000, trim: false }).trim() };
}

function sendError(e) {
  if (e instanceof google.GoogleNotConnected || e.code === 'google_not_connected') fail(409, e.message, { google: 'not_connected' });
  if (e.google) fail(502, 'Google refused the request: ' + String(e.message).slice(0, 200));
  throw e;
}

module.exports = (api) => {
  /* ---------- reading ---------- */
  api.get('/api/admin/recruitment/upcoming', { auth: true, perm: READ }, async (ctx) => {
    const s = await store();
    const ids = await visibleIds(ctx);
    const ok = x => ids === null || ids.includes(x.application_id);
    const since = Date.now() - 2 * 3600 * 1000; // keep interviews that started in the last two hours
    const interviews = s.interviews.filter(x => ok(x) && x.status === 'scheduled' && Date.parse(x.start_utc) >= since).sort((a, b) => Date.parse(a.start_utc) - Date.parse(b.start_utc)).slice(0, 30);
    const assessments = s.assessments.filter(x => ok(x) && x.status === 'sent').sort((a, b) => Date.parse(a.deadline_utc) - Date.parse(b.deadline_utc)).slice(0, 30);
    return { interviews, assessments, can_send: ctx.can('recruitment.interview') };
  });

  api.get('/api/admin/applications/:id/recruitment', { auth: true, perm: READ }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const s = await store();
    const g = await google.connectionStatus().catch(() => ({ connected: false }));
    return {
      interviews: s.interviews.filter(x => x.application_id === row.id).sort((a, b) => Date.parse(b.start_utc) - Date.parse(a.start_utc)),
      assessments: s.assessments.filter(x => x.application_id === row.id).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
      emails: (s.emails || []).filter(x => x.application_id === row.id).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
      receipt: (row.answers && row.answers.receipt_email) || null,
      google: { connected: Boolean(g.connected), email: g.email || null, needs_reconnect: Boolean(g.needs_reconnect), configured: Boolean(g.configured) },
      can_send: ctx.can('recruitment.interview'), lang: row.lang === 'ar' ? 'ar' : 'en',
      timezones: Object.entries(mail.TIMEZONES).map(([id, l]) => ({ id, label: l.en })), default_tz: mail.DEFAULT_TZ,
      assessment_types: Object.entries(mail.ASSESSMENT_TYPES).map(([id, l]) => ({ id, label: l.en }))
    };
  });

  /* ---------- interviews ---------- */
  api.post('/api/admin/applications/:id/interviews/draft', { auth: true, perm: SEND }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const body = await jsonBody(ctx.req);
    const slot = slotFrom(body); const lang = langOf(body, row);
    const tpl = (await mail.loadTemplates())[`interview_${lang}`];
    const { values } = interviewValues(row, slot, lang);
    // {meet_link} stays as written: the real link exists only once the event is created on Send.
    return { lang, subject: mail.render(tpl.subject, values), body: mail.render(tpl.body, values), to: applicantOf(row), note: 'The Google Meet link replaces {meet_link} when you press Send.' };
  });

  api.post('/api/admin/applications/:id/interviews', { auth: true, perm: SEND }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const body = await jsonBody(ctx.req);
    const slot = slotFrom(body); const lang = langOf(body, row);
    const notify = body.send_email !== false;
    const to = applicantOf(row);
    const { at, values } = interviewValues(row, slot, lang);
    if (at.getTime() < Date.now() - 5 * 60000) fail(400, 'That time is in the past. Pick a future date and time.', { field: 'date' });
    const email = notify ? emailFrom(body) : null;
    if (email && !/\{meet_link\}/.test(email.body)) fail(400, 'Keep {meet_link} in the email text so the applicant receives the Google Meet link.', { field: 'body' });
    const position = positionOf(row, 'en');
    let ev;
    try {
      ev = await google.createMeetEvent({
        summary: `Interview: ${to.name || to.email} (${position})`,
        description: `NAFEER DIGITAL interview for ${position}.\nApplicant: ${to.name} <${to.email}>\nAdmin: https://nafeerdigital.com/admin/applications/?id=${row.id}`,
        startLocal: mail.localIso(slot.date, slot.time), endLocal: mail.localIso(slot.date, slot.time, slot.duration), timeZone: slot.tz, attendee: to
      });
    } catch (e) { sendError(e); }
    if (!ev.meet_link) { await google.deleteEvent(ev.id).catch(() => {}); fail(502, 'Google created the calendar event without a Meet link. Please try again.'); }
    let sent = null;
    if (email) {
      const text = mail.render(email.body, Object.assign({}, values, { meet_link: ev.meet_link }));
      const subject = mail.render(email.subject, Object.assign({}, values, { meet_link: ev.meet_link }));
      try { sent = await google.sendGmail({ to: to.email, toName: to.name, subject, text, rtl: lang === 'ar' }); }
      catch (e) { await google.deleteEvent(ev.id).catch(() => {}); sendError(e); }
      sent = Object.assign(sent, { subject, body: text, sent_at: nowIso() });
    }
    const rec = {
      id: crypto.randomUUID(), application_id: row.id, applicant: to, position, lang,
      date: slot.date, time: slot.time, tz: slot.tz, duration: slot.duration, start_utc: mail.isoUtc(at),
      event_id: ev.id, meet_link: ev.meet_link, calendar_link: ev.html_link, status: 'scheduled', notes: '',
      email: sent, created_by: who(ctx), created_at: nowIso(), updated_at: nowIso()
    };
    await kv.update(KEY, cur => { cur.interviews = (cur.interviews || []).concat(rec); return cur; }, { empty: EMPTY });
    const st = await stages.setStatus(row, 'interview', ctx.user.id).catch(e => { console.error('interview status', e.message); return null; });
    await ctx.audit('interview.schedule', { type: 'application', id: row.id }, { interview: rec.id, start_utc: rec.start_utc, tz: slot.tz, duration: slot.duration, meet: true, email_sent: Boolean(sent), to: sent ? to.email : null, from: sent ? sent.from : null });
    if (sent) await ctx.audit('email.send', { type: 'application', id: row.id }, { kind: 'interview_invitation', to: to.email, from: sent.from, subject: sent.subject, gmail_id: sent.id });
    if (st && st.changed) await ctx.audit('application.status', { type: 'application', id: row.id }, { from: st.from, to: st.to, via: 'interview' });
    return { ok: true, interview: rec };
  });

  api.patch('/api/admin/interviews/:iid', { auth: true, perm: SEND }, async (ctx) => {
    const iid = v.uuid(ctx.params.iid, 'interview');
    const body = await jsonBody(ctx.req);
    const status = body.status !== undefined ? v.oneOf(body.status, 'Status', ['scheduled', 'completed', 'no_show']) : undefined;
    const notes = body.notes !== undefined ? v.str(body.notes, 'Notes', { max: 4000 }) || '' : undefined;
    if (status === undefined && notes === undefined) fail(400, 'Nothing to change.');
    const s = await store();
    const cur = s.interviews.find(x => x.id === iid);
    if (!cur) fail(404, 'Interview not found.');
    await loadVisible(ctx, cur.application_id);
    if (cur.status === 'cancelled') fail(409, 'This interview was cancelled.');
    let updated;
    await kv.update(KEY, c => {
      const it = (c.interviews || []).find(x => x.id === iid); if (!it) fail(404, 'Interview not found.');
      if (status !== undefined) it.status = status; if (notes !== undefined) it.notes = notes;
      it.updated_at = nowIso(); it.updated_by = who(ctx); updated = it; return c;
    }, { empty: EMPTY });
    await ctx.audit('interview.update', { type: 'application', id: cur.application_id }, { interview: iid, status: status || undefined, notes_changed: notes !== undefined });
    return { ok: true, interview: updated };
  });

  api.post('/api/admin/interviews/:iid/cancel', { auth: true, perm: SEND }, async (ctx) => {
    const iid = v.uuid(ctx.params.iid, 'interview');
    const s = await store();
    const cur = s.interviews.find(x => x.id === iid);
    if (!cur) fail(404, 'Interview not found.');
    await loadVisible(ctx, cur.application_id);
    if (cur.status === 'cancelled') return { ok: true, interview: cur };
    let eventRemoved = false;
    if (cur.event_id) {
      try { eventRemoved = await google.deleteEvent(cur.event_id); }
      catch (e) { if (!(e instanceof google.GoogleNotConnected)) sendError(e); }
    }
    let updated;
    await kv.update(KEY, c => { const it = (c.interviews || []).find(x => x.id === iid); if (it) { it.status = 'cancelled'; it.cancelled_at = nowIso(); it.updated_at = nowIso(); it.updated_by = who(ctx); updated = it; } return c; }, { empty: EMPTY });
    await ctx.audit('interview.cancel', { type: 'application', id: cur.application_id }, { interview: iid, calendar_event_deleted: eventRemoved });
    return { ok: true, interview: updated, calendar_event_deleted: eventRemoved };
  });

  /* ---------- assessments ---------- */
  api.post('/api/admin/applications/:id/assessments/draft', { auth: true, perm: SEND }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const body = await jsonBody(ctx.req);
    const a = assessmentFrom(body); const lang = langOf(body, row);
    const tpl = (await mail.loadTemplates())[`assessment_${lang}`];
    const { values } = assessmentValues(row, a, lang);
    return { lang, subject: mail.render(tpl.subject, values), body: mail.render(tpl.body, values), to: applicantOf(row) };
  });

  api.post('/api/admin/applications/:id/assessments', { auth: true, perm: SEND }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const body = await jsonBody(ctx.req);
    const a = assessmentFrom(body); const lang = langOf(body, row);
    const email = emailFrom(body);
    const to = applicantOf(row);
    const { at, values } = assessmentValues(row, a, lang);
    if (at.getTime() < Date.now()) fail(400, 'The deadline is in the past.', { field: 'deadline_date' });
    let sent;
    try { sent = await google.sendGmail({ to: to.email, toName: to.name, subject: mail.render(email.subject, values), text: mail.render(email.body, values), rtl: lang === 'ar' }); }
    catch (e) { sendError(e); }
    const rec = {
      id: crypto.randomUUID(), application_id: row.id, applicant: to, position: positionOf(row, 'en'), lang,
      type: a.type, type_label: a.typeOther || mail.ASSESSMENT_TYPES[a.type].en, task: a.task, deadline_date: a.date, deadline_time: a.time, tz: a.tz, deadline_utc: mail.isoUtc(at),
      status: 'sent', notes: '', email: Object.assign(sent, { subject: mail.render(email.subject, values), body: mail.render(email.body, values), sent_at: nowIso() }),
      created_by: who(ctx), created_at: nowIso(), updated_at: nowIso()
    };
    await kv.update(KEY, cur => { cur.assessments = (cur.assessments || []).concat(rec); return cur; }, { empty: EMPTY });
    const st = await stages.setStatus(row, 'assessment', ctx.user.id).catch(e => { console.error('assessment status', e.message); return null; });
    await ctx.audit('email.send', { type: 'application', id: row.id }, { kind: 'assessment', to: to.email, from: sent.from, subject: rec.email.subject, gmail_id: sent.id, assessment: rec.id, deadline_utc: rec.deadline_utc });
    if (st && st.changed) await ctx.audit('application.status', { type: 'application', id: row.id }, { from: st.from, to: st.to, via: 'assessment' });
    return { ok: true, assessment: rec };
  });

  api.patch('/api/admin/assessments/:aid', { auth: true, perm: SEND }, async (ctx) => {
    const aid = v.uuid(ctx.params.aid, 'assessment');
    const body = await jsonBody(ctx.req);
    const status = body.status !== undefined ? v.oneOf(body.status, 'Status', ASSESSMENT_STATUSES) : undefined;
    const notes = body.notes !== undefined ? v.str(body.notes, 'Notes', { max: 4000 }) || '' : undefined;
    if (status === undefined && notes === undefined) fail(400, 'Nothing to change.');
    const s = await store();
    const cur = s.assessments.find(x => x.id === aid);
    if (!cur) fail(404, 'Assessment not found.');
    await loadVisible(ctx, cur.application_id);
    let updated;
    await kv.update(KEY, c => {
      const it = (c.assessments || []).find(x => x.id === aid); if (!it) fail(404, 'Assessment not found.');
      if (status !== undefined) it.status = status; if (notes !== undefined) it.notes = notes;
      it.updated_at = nowIso(); it.updated_by = who(ctx); updated = it; return c;
    }, { empty: EMPTY });
    await ctx.audit('assessment.update', { type: 'application', id: cur.application_id }, { assessment: aid, status: status || undefined, notes_changed: notes !== undefined });
    return { ok: true, assessment: updated };
  });

  /* ---------- rejection / acceptance (offer) ---------- */
  const decisionKind = body => v.oneOf(body.kind, 'Email type', Object.keys(DECISIONS));
  function decisionValues(row, lang) { return { name: applicantOf(row).name, position: positionOf(row, lang) }; }

  api.post('/api/admin/applications/:id/decision/draft', { auth: true, perm: SEND }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const body = await jsonBody(ctx.req);
    const kind = decisionKind(body); const lang = langOf(body, row);
    const tpl = (await mail.loadTemplates())[`${kind}_${lang}`];
    const values = decisionValues(row, lang);
    return { kind, lang, subject: mail.render(tpl.subject, values), body: mail.render(tpl.body, values), to: applicantOf(row), status_after: DECISIONS[kind].status };
  });

  api.post('/api/admin/applications/:id/decision', { auth: true, perm: SEND }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const body = await jsonBody(ctx.req);
    const kind = decisionKind(body); const lang = langOf(body, row);
    const email = emailFrom(body);
    const to = applicantOf(row);
    const setStatus = body.set_status !== false;
    const values = decisionValues(row, lang);
    const subject = mail.render(email.subject, values); const text = mail.render(email.body, values);
    let sent;
    try { sent = await google.sendGmail({ to: to.email, toName: to.name, subject, text, rtl: lang === 'ar' }); }
    catch (e) { sendError(e); }
    const rec = { id: crypto.randomUUID(), application_id: row.id, kind, applicant: to, position: positionOf(row, 'en'), lang,
      email: Object.assign(sent, { subject, body: text, sent_at: nowIso() }), created_by: who(ctx), created_at: nowIso() };
    await kv.update(KEY, cur => { cur.emails = (cur.emails || []).concat(rec); return cur; }, { empty: EMPTY });
    let st = null;
    if (setStatus) st = await stages.setStatus(row, DECISIONS[kind].status, ctx.user.id).catch(e => { console.error('decision status', e.message); return null; });
    await ctx.audit('email.send', { type: 'application', id: row.id }, { kind, to: to.email, from: sent.from, subject, gmail_id: sent.id });
    if (st && st.changed) await ctx.audit('application.status', { type: 'application', id: row.id }, { from: st.from, to: st.to, via: kind });
    return { ok: true, email: rec, status: st ? st.to : null };
  });

  api.post('/api/admin/applications/:id/receipt', { auth: true, perm: SEND }, async (ctx) => {
    const row = await loadVisible(ctx, ctx.params.id);
    const lang = row.lang === 'ar' ? 'ar' : 'en';
    const to = applicantOf(row);
    const rec = await applicantMail.sendReceipt({ app: { id: row.id, answers: row.answers }, to, lang, position: positionOf(row, lang), force: true, audit: ctx.audit });
    if (rec.status !== 'sent') fail(/Google is not connected/.test(rec.reason || '') ? 409 : 502, 'The receipt email was not sent: ' + rec.reason, { google: /Google is not connected/.test(rec.reason || '') ? 'not_connected' : undefined });
    return { ok: true, receipt: rec };
  });

  api.put('/api/admin/recruitment/settings', { auth: true, perm: TEMPLATE_PERMS }, async (ctx) => {
    const body = await jsonBody(ctx.req);
    const on = v.bool(body.receipt_email, 'Automatic receipt email');
    if (on === undefined) fail(400, 'Nothing to change.');
    const before = await applicantMail.getSettings();
    const settings = await applicantMail.saveSettings({ receipt_email: on });
    if (before.receipt_email !== on) await ctx.audit('settings.update', { type: 'setting', id: 'recruitment_emails' }, { receipt_email: on });
    return { ok: true, settings };
  });

  /* ---------- templates ---------- */
  api.get('/api/admin/email-templates', { auth: true, perm: TEMPLATE_PERMS }, async () => ({
    templates: await mail.loadTemplates(), defaults: mail.DEFAULTS, placeholders: mail.PLACEHOLDERS, settings: await applicantMail.getSettings()
  }));

  api.put('/api/admin/email-templates', { auth: true, perm: TEMPLATE_PERMS }, async (ctx) => {
    const body = await jsonBody(ctx.req);
    const t = body.templates;
    if (!t || typeof t !== 'object') fail(400, 'Templates are missing.');
    const clean = {};
    for (const k of mail.TEMPLATE_KEYS) {
      const x = t[k] || {};
      const subject = v.str(x.subject, 'Subject', { max: 200 }) || '';
      const text = v.str(x.body, 'Email text', { max: 10000 }) || '';
      // the default is used when a field is empty or unchanged
      clean[k] = { subject: subject === mail.DEFAULTS[k].subject ? '' : subject, body: text === mail.DEFAULTS[k].body ? '' : text };
      if (k.startsWith('interview') && text && !/\{meet_link\}/.test(text)) fail(400, `The ${k.endsWith('ar') ? 'Arabic' : 'English'} interview email must contain {meet_link}.`, { field: k });
    }
    await kv.put(mail.KEY, clean);
    await ctx.audit('settings.update', { type: 'setting', id: 'email_templates' }, { customised: Object.keys(clean).filter(k => clean[k].subject || clean[k].body) });
    return { ok: true, templates: await mail.loadTemplates() };
  });
};
module.exports.KEY = KEY;
module.exports.visibleIds = visibleIds;
