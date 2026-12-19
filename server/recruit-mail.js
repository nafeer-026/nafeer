'use strict';
/**
 * Recruitment emails (interview, assessment, application receipt, rejection, acceptance / offer): default templates (English + Arabic), placeholder rendering and
 * time-zone-aware date formatting. Templates are editable in Website settings → Email templates and
 * stored in site_settings (_email_templates); empty fields fall back to these defaults.
 *
 * Placeholders: {name} {position} {date} {time} {duration} {meet_link} {type} {task} {deadline}
 */
const kv = require('./kv');

const KEY = '_email_templates';
const PLACEHOLDERS = ['name', 'position', 'date', 'time', 'duration', 'meet_link', 'type', 'task', 'deadline'];

const DEFAULTS = {
  interview_en: {
    subject: 'Interview invitation: {position} at NAFEER DIGITAL',
    body: `Dear {name},

Thank you for applying for the {position} position at NAFEER DIGITAL. We enjoyed reading your application and would like to invite you to an online interview.

Date: {date}
Time: {time}
Duration: {duration} minutes
Google Meet: {meet_link}

Please join a few minutes early from a quiet place with a stable internet connection. If this time does not suit you, simply reply to this email and we will find another slot.

We look forward to speaking with you.

Best regards,
NAFEER DIGITAL Recruitment Team
https://nafeerdigital.com`
  },
  interview_ar: {
    subject: 'دعوة لمقابلة: {position} في نفير الرقمي',
    body: `مرحباً {name}،

شكراً لتقديمك على وظيفة {position} في نفير الرقمي. سعدنا بالاطلاع على طلبك، ويسرّنا دعوتك إلى مقابلة عبر الإنترنت.

التاريخ: {date}
الوقت: {time}
المدة: {duration} دقيقة
رابط Google Meet: {meet_link}

نرجو الانضمام قبل الموعد ببضع دقائق من مكان هادئ واتصال إنترنت مستقر. إذا لم يناسبك هذا الموعد، يكفي أن ترد على هذه الرسالة وسنحدد موعداً آخر.

نتطلع إلى الحديث معك.

مع أطيب التحيات،
فريق التوظيف في نفير الرقمي
https://nafeerdigital.com/ar/`
  },
  assessment_en: {
    subject: 'Next stage: assessment for {position} at NAFEER DIGITAL',
    body: `Dear {name},

Thank you for your application for the {position} position at NAFEER DIGITAL. We are pleased to let you know that you have moved on to the next stage of our selection process: a short practical assessment.

Assessment type: {type}

Task:
{task}

Deadline: {deadline}

Please reply to this email with your work (a link or an attachment) before the deadline. If anything is unclear, just reply and ask.

We look forward to seeing your work.

Best regards,
NAFEER DIGITAL Recruitment Team
https://nafeerdigital.com`
  },
  assessment_ar: {
    subject: 'المرحلة التالية: تقييم عملي لوظيفة {position} في نفير الرقمي',
    body: `مرحباً {name}،

شكراً لتقديمك على وظيفة {position} في نفير الرقمي. يسعدنا إبلاغك بانتقالك إلى المرحلة التالية من عملية الاختيار: تقييم عملي قصير.

نوع التقييم: {type}

المهمة:
{task}

الموعد النهائي: {deadline}

نرجو الرد على هذه الرسالة بعملك (رابط أو ملف مرفق) قبل الموعد النهائي. وإذا كان هناك أي استفسار، يكفي أن ترد على هذه الرسالة.

نتطلع إلى الاطلاع على عملك.

مع أطيب التحيات،
فريق التوظيف في نفير الرقمي
https://nafeerdigital.com/ar/`
  },
  receipt_en: {
    subject: 'We received your application: {position} at NAFEER DIGITAL',
    body: `Dear {name},

Thank you for applying for the {position} position at NAFEER DIGITAL. This email confirms that we have received your application.

Our recruitment team reviews every application carefully. If you are shortlisted, we will contact you by email or WhatsApp about the next steps. There is no need to apply again.

If you have a question in the meantime, simply reply to this email.

Best regards,
NAFEER DIGITAL Recruitment Team
https://nafeerdigital.com`
  },
  receipt_ar: {
    subject: 'تم استلام طلبك: {position} في نفير الرقمي',
    body: `مرحباً {name}،

شكراً لتقديمك على وظيفة {position} في نفير الرقمي. نؤكد لك بهذه الرسالة أننا استلمنا طلبك.

يراجع فريق التوظيف كل طلب بعناية، وإذا تم اختيارك ضمن القائمة المختصرة فسنتواصل معك عبر البريد الإلكتروني أو واتساب بخصوص الخطوات التالية. لا حاجة إلى التقديم مرة أخرى.

إذا كان لديك أي استفسار، يكفي أن ترد على هذه الرسالة.

مع أطيب التحيات،
فريق التوظيف في نفير الرقمي
https://nafeerdigital.com/ar/`
  },
  rejection_en: {
    subject: 'Your application for {position} at NAFEER DIGITAL',
    body: `Dear {name},

Thank you for your interest in the {position} position at NAFEER DIGITAL and for the time you put into your application.

We received many strong applications, and after careful consideration we have decided not to move forward with your application at this time. This was not an easy decision, and it is not a judgement of your potential.

We would be glad to see you apply again for future opportunities, and we wish you every success in your studies and career.

Best regards,
NAFEER DIGITAL Recruitment Team
https://nafeerdigital.com`
  },
  rejection_ar: {
    subject: 'بخصوص طلبك لوظيفة {position} في نفير الرقمي',
    body: `مرحباً {name}،

شكراً لاهتمامك بوظيفة {position} في نفير الرقمي، وللوقت والجهد اللذين بذلتهما في طلبك.

لقد تلقينا عدداً كبيراً من الطلبات المميزة، وبعد دراسة متأنية قررنا عدم المضي قدماً في طلبك في الوقت الحالي. لم يكن هذا القرار سهلاً، وهو لا يقلل من قدراتك وإمكاناتك.

يسعدنا أن تتقدم مجدداً للفرص القادمة، ونتمنى لك كل التوفيق في دراستك ومسيرتك المهنية.

مع أطيب التحيات،
فريق التوظيف في نفير الرقمي
https://nafeerdigital.com/ar/`
  },
  acceptance_en: {
    subject: 'Congratulations! Your offer for {position} at NAFEER DIGITAL',
    body: `Dear {name},

Congratulations! We are delighted to offer you a place as {position} at NAFEER DIGITAL.

We were impressed by your application and we are excited to welcome you to the team. We will send you the start date, onboarding details and any documents to sign shortly.

Please reply to this email to confirm that you accept this offer. If you have any questions, just reply and ask.

Welcome aboard!

Best regards,
NAFEER DIGITAL Recruitment Team
https://nafeerdigital.com`
  },
  acceptance_ar: {
    subject: 'تهانينا! عرض انضمامك بوظيفة {position} في نفير الرقمي',
    body: `مرحباً {name}،

تهانينا! يسعدنا أن نقدم لك عرض الانضمام إلى نفير الرقمي بوظيفة {position}.

لقد أعجبنا طلبك كثيراً، ونتطلع إلى انضمامك إلى الفريق. سنرسل إليك قريباً موعد البدء وتفاصيل الانضمام وأي مستندات تحتاج إلى توقيع.

نرجو الرد على هذه الرسالة لتأكيد قبولك للعرض، وإذا كان لديك أي استفسار يكفي أن ترد عليها.

أهلاً بك في الفريق!

مع أطيب التحيات،
فريق التوظيف في نفير الرقمي
https://nafeerdigital.com/ar/`
  }
};
const TEMPLATE_KEYS = Object.keys(DEFAULTS);

const ASSESSMENT_TYPES = {
  video: { en: 'Video', ar: 'فيديو' },
  social_post: { en: 'Social media post', ar: 'منشور على وسائل التواصل الاجتماعي' },
  written: { en: 'Written task', ar: 'مهمة كتابية' },
  other: { en: 'Other', ar: 'أخرى' }
};

const TIMEZONES = {
  'Asia/Kuala_Lumpur': { en: 'Malaysia time', ar: 'بتوقيت ماليزيا' },
  'Asia/Singapore': { en: 'Singapore time', ar: 'بتوقيت سنغافورة' },
  'Asia/Jakarta': { en: 'Jakarta time', ar: 'بتوقيت جاكرتا' },
  'Asia/Riyadh': { en: 'Saudi Arabia time', ar: 'بتوقيت السعودية' },
  'Asia/Dubai': { en: 'UAE time', ar: 'بتوقيت الإمارات' },
  'Asia/Karachi': { en: 'Pakistan time', ar: 'بتوقيت باكستان' },
  'Asia/Kolkata': { en: 'India time', ar: 'بتوقيت الهند' },
  'Africa/Cairo': { en: 'Egypt time', ar: 'بتوقيت مصر' },
  'Africa/Khartoum': { en: 'Sudan time', ar: 'بتوقيت السودان' },
  'Europe/London': { en: 'UK time', ar: 'بتوقيت المملكة المتحدة' },
  UTC: { en: 'UTC', ar: 'بتوقيت UTC' }
};
const DEFAULT_TZ = 'Asia/Kuala_Lumpur';

/* ---------- time zones ---------- */
function tzOffsetMs(ts, tz) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ts));
  const g = t => Number(parts.find(x => x.type === t).value);
  return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second')) - ts;
}
/** Wall-clock date ("2026-12-22") + time ("10:30") in tz -> Date (UTC instant). */
function zonedToUtc(date, time, tz) {
  const [y, m, d] = date.split('-').map(Number); const [hh, mm] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  let t = wall - tzOffsetMs(wall, tz);
  t = wall - tzOffsetMs(t, tz); // second pass settles DST edges
  return new Date(t);
}
/** Local "YYYY-MM-DDTHH:MM:SS" for the Calendar API (paired with timeZone). */
function localIso(date, time, addMinutes = 0) {
  const [y, m, d] = date.split('-').map(Number); const [hh, mm] = time.split(':').map(Number);
  const x = new Date(Date.UTC(y, m - 1, d, hh, mm + addMinutes));
  return `${ymd(x)}T${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}:00`;
}
/* Built from the UTC getters (not toISOString) so the output never depends on the runtime's Date patches. */
const pad = n => String(n).padStart(2, '0');
const ymd = x => `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`;
/** UTC instant -> "YYYY-MM-DDTHH:MM:SSZ". */
const isoUtc = x => `${ymd(x)}T${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}:${pad(x.getUTCSeconds())}Z`;
function gmtLabel(at, tz) {
  try { return (new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(at).find(p => p.type === 'timeZoneName') || {}).value || ''; }
  catch (_) { return ''; }
}
function formatDate(at, tz, lang) {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(at);
}
function formatTime(at, tz, lang) {
  const t = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(at);
  const label = (TIMEZONES[tz] || { en: tz, ar: tz })[lang === 'ar' ? 'ar' : 'en'];
  const gmt = gmtLabel(at, tz);
  return `${t} (${label}${gmt && tz !== 'UTC' ? ', ' + gmt : ''})`;
}

/* ---------- templates ---------- */
async function loadTemplates() {
  let saved = {};
  try { saved = (await kv.get(KEY)).value || {}; } catch (_) { saved = {}; }
  const out = {};
  for (const k of TEMPLATE_KEYS) {
    const s = saved[k] || {};
    out[k] = { subject: s.subject || DEFAULTS[k].subject, body: s.body || DEFAULTS[k].body, customised: Boolean(s.subject || s.body) };
  }
  return out;
}
function render(tpl, values) {
  return String(tpl).replace(/\{([a-z_]+)\}/g, (m, k) => (PLACEHOLDERS.includes(k) && values[k] !== undefined && values[k] !== null ? String(values[k]) : m));
}

module.exports = { ymd, isoUtc, KEY, DEFAULTS, TEMPLATE_KEYS, PLACEHOLDERS, ASSESSMENT_TYPES, TIMEZONES, DEFAULT_TZ, zonedToUtc, localIso, formatDate, formatTime, gmtLabel, loadTemplates, render, tzOffsetMs };
