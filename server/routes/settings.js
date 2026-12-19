'use strict';
/** Website settings (site_settings): validated per key. Defaults come from the local content files. */
const { db } = require('../supabase');
const { fail, jsonBody } = require('../http');
const v = require('../validate');

const PERMS = { seo_defaults: ['seo.edit', 'settings.edit'] };
const permsFor = key => PERMS[key] || ['settings.edit'];
const path_ = (x, f) => (x ? v.url(x, f) : '');

const SCHEMA = {
  site: b => ({ name_en: v.str(b.name_en, 'Site name (English)', { max: 80, required: true }), name_ar: v.str(b.name_ar, 'Site name (Arabic)', { max: 80, required: true }),
    logo: path_(b.logo, 'Logo'), logo_width: v.int(b.logo_width, 'Logo width', { min: 16, max: 2000 }) || 181, logo_height: v.int(b.logo_height, 'Logo height', { min: 16, max: 2000 }) || 174,
    emblem: path_(b.emblem, 'Header emblem'), favicon: path_(b.favicon, 'Favicon'), theme_color: /^#[0-9a-fA-F]{6}$/.test(b.theme_color || '') ? b.theme_color : '#32131B' }),
  contact: b => {
    const wa = String(b.whatsapp_number || '').replace(/\D/g, '');
    if (wa.length < 8 || wa.length > 15) fail(400, 'WhatsApp number must be the full international number, digits only (e.g. 601170066150).');
    return { email: v.email(b.email, 'Email'), phone_display: v.str(b.phone_display, 'Phone (display)', { max: 40, required: true }), whatsapp_number: wa,
      location_en: v.str(b.location_en, 'Location (English)', { max: 160 }), location_ar: v.str(b.location_ar, 'Location (Arabic)', { max: 160 }),
      languages_en: v.str(b.languages_en, 'Languages (English)', { max: 160 }), languages_ar: v.str(b.languages_ar, 'Languages (Arabic)', { max: 160 }) };
  },
  social: b => ({ links: (Array.isArray(b.links) ? b.links : []).slice(0, 12).map((x, i) => ({ label: v.str(x.label, `Social link ${i + 1} label`, { max: 40, required: true }), label_ar: v.str(x.label_ar, `Social link ${i + 1} Arabic label`, { max: 40 }) || undefined, url: (() => { const u = v.url(x.url, `Social link ${i + 1} URL`, true); if (!/^https:\/\//.test(u)) fail(400, 'Social links must start with https://'); return u; })() })) }),
  footer: b => ({ tagline_en: v.str(b.tagline_en, 'Footer text (English)', { max: 400 }), tagline_ar: v.str(b.tagline_ar, 'Footer text (Arabic)', { max: 400 }), rights_en: v.str(b.rights_en, 'Rights line (English)', { max: 120 }), rights_ar: v.str(b.rights_ar, 'Rights line (Arabic)', { max: 120 }),
    services: (Array.isArray(b.services) ? b.services : []).slice(0, 10).map(s => v.slug(s, 'Footer service')) }),
  seo_defaults: b => ({ og_image_en: path_(b.og_image_en, 'Default share image (English)'), og_image_ar: path_(b.og_image_ar, 'Default share image (Arabic)'),
    google_site_verification: v.str(b.google_site_verification, 'Google site verification', { max: 100 }), author_name_en: v.str(b.author_name_en, 'Author (English)', { max: 120 }), author_name_ar: v.str(b.author_name_ar, 'Author (Arabic)', { max: 120 }) }),
  announcement: b => ({ enabled: b.enabled === true, text_en: v.str(b.text_en, 'Announcement (English)', { max: 200 }), text_ar: v.str(b.text_ar, 'Announcement (Arabic)', { max: 200 }), link_en: path_(b.link_en, 'Announcement link (English)'), link_ar: path_(b.link_ar, 'Announcement link (Arabic)') }),
  languages: b => { const en = ['en', 'ar']; const list = (Array.isArray(b.enabled) ? b.enabled : en).filter(x => en.includes(x)); if (list.length !== 2) fail(400, 'The current site design publishes every page in both English and Arabic; both languages must stay enabled.'); return { enabled: list, default: b.default === 'ar' ? 'ar' : 'en' }; },
  analytics: b => {
    const id = v.str(b.ga4_measurement_id, 'GA4 measurement ID', { max: 20 }); if (id && !/^G-[A-Z0-9]{4,15}$/.test(id)) fail(400, 'GA4 measurement ID looks like G-XXXXXXX.');
    const cl = v.str(b.clarity_project_id, 'Clarity project ID', { max: 20 }); if (cl && !/^[a-z0-9]{6,20}$/i.test(cl)) fail(400, 'Clarity project ID is the short code in the Clarity setup snippet, e.g. zv9qxe5dwp.');
    return { vercel_web_analytics: b.vercel_web_analytics === true, ga4_measurement_id: id || '', clarity_project_id: cl || '' };
  }
};

module.exports = (api) => {
  api.get('/api/admin/settings', { auth: true, perm: ['settings.edit', 'seo.edit'] }, async (ctx) => {
    const source = require('../../scripts/site/source');
    const defaults = source.loadLocal().settings;
    const rows = await db.select('site_settings', { select: 'key,value,updated_at,updated_by' });
    const values = JSON.parse(JSON.stringify(defaults));
    const visible = rows.filter(r => r.key.charAt(0) !== '_'); // internal keys (caches, achievements) are not website settings
    for (const r of visible) values[r.key] = Object.assign({}, values[r.key] || {}, r.value || {});
    values.analytics = Object.assign({ clarity_project_id: '' }, values.analytics);
    const env = require('../config').analytics;
    const services = await db.select('entries', { kind: 'eq.service', select: 'slug,title_en,status', order: 'sort_order' });
    return { settings: values, env: { clarity_project_id: env.clarityProjectId || '' }, meta: Object.fromEntries(visible.map(r => [r.key, { updated_at: r.updated_at }])), services, can: Object.fromEntries(Object.keys(SCHEMA).map(k => [k, permsFor(k).some(p => ctx.can(p))])) };
  });

  api.put('/api/admin/settings/:key', { auth: true, perm: ['settings.edit', 'seo.edit'] }, async (ctx) => {
    const key = v.oneOf(ctx.params.key, 'setting', Object.keys(SCHEMA));
    if (!permsFor(key).some(p => ctx.can(p))) fail(403, 'You do not have permission to change this setting.');
    const body = await jsonBody(ctx.req);
    const value = SCHEMA[key](body.value && typeof body.value === 'object' ? body.value : {});
    await db.insert('site_settings', [{ key, value, updated_by: ctx.user.id, admin_edited: true }], { upsert: true, onConflict: 'key', returning: false });
    await ctx.audit('settings.update', { type: 'setting', id: key }, { fields: Object.keys(value) });
    return { ok: true, value };
  });
};
