#!/usr/bin/env node
/**
 * Make sure the two remote internship vacancies exist in Supabase (table vacancies), one per
 * position page (/careers/<slug>/). Insert-only and idempotent: an existing row is never changed,
 * so seats, status and texts edited in the admin are kept.
 *
 * Runs automatically during the production build (scripts/build_site.js) and can be run by hand:
 *   SUPABASE_URL=… SUPABASE_SERVICE_KEY=… node scripts/admin/ensure-vacancies.js
 *
 * The first time the rows are created, the old single "digital-marketing-internship" vacancy is
 * closed (unless someone edited it in the admin), because its form no longer exists on the site.
 */
'use strict';
const { POSITIONS } = require('../site/positions');
const OLD_SLUG = 'digital-marketing-internship';
const DEFAULT_SEATS = '4–5';

function rowsFromLocal() {
  const CAREERS = require('../site/careers');
  return POSITIONS.map((p, i) => {
    const en = CAREERS.en.positions[p.slug]; const ar = CAREERS.ar.positions[p.slug];
    return {
      slug: p.slug, title_en: p.en, title_ar: p.ar,
      summary_en: en.overview, summary_ar: ar.overview,
      responsibilities_en: en.responsibilities, responsibilities_ar: ar.responsibilities,
      requirements_en: en.requirements, requirements_ar: ar.requirements,
      employment_type: 'internship', work_mode: 'remote', location: 'Remote', status: 'published',
      published_at: new Date().toISOString(), sort_order: i + 1,
      positions: [{ key: p.slug, title_en: p.en, title_ar: p.ar }],
      legacy_source: 'scripts/site/careers.js'
    };
  });
}

async function ensureVacancies({ log = console.log } = {}) {
  const { db } = require('../../server/supabase');
  let seatsCol = true;
  try { await db.select('vacancies', { select: 'seats', limit: 1 }); } catch (_) { seatsCol = false; }
  const existing = await db.select('vacancies', { slug: `in.(${POSITIONS.map(p => p.slug).join(',')})`, select: 'slug' });
  const have = new Set(existing.map(r => r.slug));
  const missing = rowsFromLocal().filter(r => !have.has(r.slug)).map(r => Object.assign(r, seatsCol ? { seats: DEFAULT_SEATS } : { seo: { seats: DEFAULT_SEATS } }));
  if (missing.length) {
    await db.insert('vacancies', missing, { upsert: true, onConflict: 'slug', ignoreDuplicates: true, returning: false });
    const old = await db.select('vacancies', { slug: `eq.${OLD_SLUG}`, select: 'id,status,admin_edited' }, { single: true });
    if (old && old.status === 'published' && !old.admin_edited) await db.update('vacancies', { id: `eq.${old.id}` }, { status: 'closed' });
  }
  log(`Vacancies: ${missing.length ? 'created ' + missing.map(r => r.slug).join(', ') : 'both internship positions present'} (seats ${seatsCol ? 'column' : 'in seo.seats; apply migration 0005 to move them to a column'}).`);
  return { created: missing.map(r => r.slug), seatsColumn: seatsCol };
}

module.exports = { ensureVacancies, rowsFromLocal, DEFAULT_SEATS };
if (require.main === module) ensureVacancies().catch(e => { console.error('ensure-vacancies failed:', e.message); process.exit(1); });
