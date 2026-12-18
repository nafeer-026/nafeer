'use strict';
/** Public endpoints used by the website (no session). */
const crypto = require('crypto');
const { db, storage } = require('../supabase');
const { fail, multipartBody, ipHash } = require('../http');
const v = require('../validate');
const { limit } = require('../ratelimit');
const { sniff } = require('../files');

const MAX_TOTAL = Math.floor(4.4 * 1024 * 1024); // Vercel request body limit is 4.5 MB
const DOC_TYPES = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
const IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const FILES = {
  cv: { types: DOC_TYPES, max: 3 * 1024 * 1024, required: true },
  letter: { types: DOC_TYPES, max: 3 * 1024 * 1024, required: false },
  photo: { types: IMG_TYPES, max: 2 * 1024 * 1024, required: false }
};
const MSG = {
  en: {
    closed: 'Applications for this position are closed.', notFound: 'This position is not open.',
    consent: 'Please agree to the privacy notice to send your application.', cv: 'Please attach your CV (PDF or Word, up to 3 MB).',
    type: f => `The ${f} file type is not allowed.`, size: f => `The ${f} file is too large.`, ok: 'Thank you! Your application was received. We will contact shortlisted candidates.',
    many: 'Too many applications from this connection. Please try again later.'
  },
  ar: {
    closed: 'انتهى التقديم على هذه الوظيفة.', notFound: 'هذه الوظيفة غير متاحة.',
    consent: 'يرجى الموافقة على إشعار الخصوصية لإرسال طلبك.', cv: 'يرجى إرفاق سيرتك الذاتية (PDF أو Word حتى 3 ميغابايت).',
    type: () => 'نوع الملف المرفق غير مسموح.', size: () => 'حجم الملف المرفق كبير جداً.', ok: 'شكراً لك! استلمنا طلبك، وسنتواصل مع المرشحين المختارين.',
    many: 'طلبات كثيرة من هذا الاتصال. يرجى المحاولة لاحقاً.'
  }
};
const LABEL = { cv: 'CV', letter: 'motivation letter', photo: 'photo' };

function isOpen(vac) {
  if (!vac || vac.status !== 'published') return false;
  if (vac.deadline) {
    // deadline is inclusive, end of day Malaysia time (UTC+8)
    const end = Date.parse(vac.deadline + 'T23:59:59+08:00');
    if (Date.now() > end) return false;
  }
  return true;
}
const publicVacancy = x => ({
  slug: x.slug, title_en: x.title_en, title_ar: x.title_ar, summary_en: x.summary_en, summary_ar: x.summary_ar,
  responsibilities_en: x.responsibilities_en, responsibilities_ar: x.responsibilities_ar, requirements_en: x.requirements_en, requirements_ar: x.requirements_ar,
  employment_type: x.employment_type, work_mode: x.work_mode, location: x.location, deadline: x.deadline, positions: x.positions, open: isOpen(x)
});

module.exports = (api) => {
  api.get('/api/vacancies', {}, async ({ res }) => {
    const rows = await db.select('vacancies', { status: 'eq.published', select: '*', order: 'sort_order,created_at' });
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
    return { vacancies: rows.filter(isOpen).map(publicVacancy) };
  });

  api.post('/api/apply', {}, async (ctx) => {
    const { req } = ctx;
    const { fields, files } = await multipartBody(req, MAX_TOTAL);
    const f = k => (fields[k] && fields[k][0]) || '';
    const lang = f('lang') === 'ar' ? 'ar' : 'en';
    const M = MSG[lang];

    // Honeypot: real people never see or fill this field. Pretend success, store nothing.
    if (f('company_website') || f('website')) {
      await ctx.audit('application.spam_blocked', { type: 'application' }, { reason: 'honeypot' });
      return { ok: true, message: M.ok };
    }
    await limit('apply_ip', ipHash(req), 5, 3600, M.many);

    const slug = v.slug(f('vacancy'), 'Vacancy');
    const vac = await db.select('vacancies', { slug: `eq.${slug}`, select: '*' }, { single: true });
    if (!vac || vac.status === 'draft' || vac.status === 'archived') fail(404, M.notFound);
    if (!isOpen(vac)) fail(410, M.closed);

    if (f('consent') !== 'yes') fail(400, M.consent, { field: 'consent' });
    const name = v.str(f('name'), 'Full name', { min: 2, max: 120, required: true });
    const email = v.email(f('email'));
    const phone = v.str(f('phone'), 'Phone', { max: 40 });
    if (phone && !/^[+\d][\d\s()\-.]{5,39}$/.test(phone)) fail(400, 'Phone number is not valid.', { field: 'phone' });
    const country = v.str(f('country'), 'Country', { max: 80 });
    const motivation = v.str(f('why'), 'Motivation', { min: 20, max: 5000, required: true });
    const link = f('link') ? v.url(f('link'), 'Link') : null;
    if (link && !/^https?:\/\//.test(link)) fail(400, 'Link must start with https://', { field: 'link' });
    const positions = (fields.positions || []).slice(0, 12).map(p => v.str(p, 'Position', { max: 80, required: true }));
    if (!positions.length) fail(400, lang === 'ar' ? 'يرجى اختيار وظيفة واحدة على الأقل.' : 'Please choose at least one position.', { field: 'positions' });
    const languages = (fields.langs || []).slice(0, 3).map(p => v.str(p, 'Language', { max: 40 }));

    await limit('apply_email', email + ':' + vac.id, 3, 86400, M.many);

    // Files: validated by magic bytes and size, stored in the PRIVATE bucket only
    const id = crypto.randomUUID();
    const stored = {};
    for (const [key, rule] of Object.entries(FILES)) {
      const file = files[key];
      if (!file) { if (rule.required) fail(400, M.cv, { field: key }); continue; }
      if (file.data.length > rule.max) fail(413, M.size(LABEL[key]), { field: key });
      const t = sniff(file.data);
      if (!t || !rule.types.includes(t.mime)) fail(400, M.type(LABEL[key]), { field: key });
      stored[key] = { data: file.data, mime: t.mime, path: `applications/${id}/${key}-${crypto.randomBytes(6).toString('hex')}.${t.ext}` };
    }
    for (const k of Object.keys(files)) if (!FILES[k]) fail(400, 'Unexpected file.');

    const uploaded = [];
    try {
      for (const s of Object.values(stored)) { await storage.upload('applicant-docs', s.path, s.data, s.mime); uploaded.push(s.path); }
      const [applicant] = await db.insert('applicants', [{ full_name: name, email, phone, country }]);
      await db.insert('applications', [{
        id, applicant_id: applicant.id, vacancy_id: vac.id, position_label: positions.join(', '), positions, languages,
        motivation, links: link ? { portfolio: link } : {}, cv_path: stored.cv && stored.cv.path, letter_path: stored.letter ? stored.letter.path : null,
        photo_path: stored.photo ? stored.photo.path : null, consent_at: new Date().toISOString(), source_ip_hash: ipHash(req), lang, status: 'new'
      }], { returning: false });
      await db.insert('application_status_history', [{ application_id: id, from_status: null, to_status: 'new' }], { returning: false });
    } catch (e) {
      if (uploaded.length) await storage.remove('applicant-docs', uploaded).catch(() => {});
      throw e;
    }
    await ctx.audit('application.submitted', { type: 'application', id }, { vacancy: vac.slug, files: Object.keys(stored) });
    return { __status: 201, body: { ok: true, message: M.ok } };
  });
};

module.exports.isOpen = isOpen;
