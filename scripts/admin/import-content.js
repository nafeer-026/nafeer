#!/usr/bin/env node
/**
 * Import the website content (scripts/site/*.js + page copy) into the Supabase CMS tables, and seed the
 * internship vacancy. Idempotent and safe to re-run:
 *   - missing rows are inserted;
 *   - rows that were never edited in the admin (admin_edited = false) are re-synced from the files;
 *   - rows edited in the admin are NEVER overwritten.
 * Usage: SUPABASE_URL=... SUPABASE_SERVICE_KEY=... node scripts/admin/import-content.js [--dry-run]
 */
const path = require('path');
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'x'.repeat(32);
const { db } = require(path.join(__dirname, '../../server/supabase'));
const source = require(path.join(__dirname, '../site/source'));

const DRY = process.argv.includes('--dry-run');
const stable = o => JSON.stringify(o, Object.keys(o || {}).sort());
const deepStable = o => JSON.stringify(sortKeys(o));
function sortKeys(o) { if (Array.isArray(o)) return o.map(sortKeys); if (o && typeof o === 'object') return Object.fromEntries(Object.keys(o).sort().map(k => [k, sortKeys(o[k])])); return o; }

async function main() {
  if (!process.env.SUPABASE_URL) throw new Error('SUPABASE_URL is not set');
  const L = source.loadLocal();
  const rows = source.toDb(L);
  const counts = { categories: { inserted: 0, kept: 0 }, entries: { inserted: 0, resynced: 0, unchanged: 0, skipped_edited: 0 }, blocks: { inserted: 0, resynced: 0, unchanged: 0, skipped_edited: 0 }, settings: { inserted: 0, resynced: 0, unchanged: 0, skipped_edited: 0 }, vacancy: 'unchanged' };

  // categories
  const existingCats = await db.select('categories', { select: '*' });
  for (const c of rows.categories) {
    if (existingCats.find(x => x.kind === c.kind && x.slug === c.slug)) { counts.categories.kept++; continue; }
    counts.categories.inserted++;
    if (!DRY) existingCats.push((await db.insert('categories', [c]))[0]);
  }
  const catId = (kind, slug) => { const c = existingCats.find(x => x.kind === kind && x.slug === slug); return c ? c.id : null; };

  // entries
  const existing = await db.select('entries', { select: 'id,kind,slug,admin_edited,title_en,title_ar,excerpt_en,excerpt_ar,body_en,body_ar,links,seo,status,sort_order,featured,category_id,publish_at,legacy_source', limit: 5000 });
  for (const e of rows.entries) {
    const row = Object.assign({}, e, { category_id: e._category ? catId(e.kind === 'service' ? 'service' : 'article', e._category) : null });
    delete row._category;
    const cur = existing.find(x => x.kind === row.kind && x.slug === row.slug);
    if (!cur) { counts.entries.inserted++; if (!DRY) await db.insert('entries', [row], { returning: false }); continue; }
    if (cur.admin_edited) { counts.entries.skipped_edited++; continue; }
    const fields = ['title_en', 'title_ar', 'excerpt_en', 'excerpt_ar', 'body_en', 'body_ar', 'links', 'seo', 'status', 'sort_order', 'featured', 'category_id', 'legacy_source'];
    const same = fields.every(f => deepStable(cur[f] === undefined ? null : cur[f]) === deepStable(row[f] === undefined ? (f === 'featured' ? false : null) : row[f]));
    if (same) { counts.entries.unchanged++; continue; }
    counts.entries.resynced++;
    if (!DRY) { const patch = {}; fields.forEach(f => { patch[f] = row[f] === undefined ? (f === 'featured' ? false : null) : row[f]; }); if (row.publish_at) patch.publish_at = row.publish_at; await db.update('entries', { id: `eq.${cur.id}` }, patch); }
  }

  // page sections
  const blocks = await db.select('content_blocks', { select: 'id,page,block_key,admin_edited,data_en,data_ar,published,sort_order', limit: 2000 });
  for (const b of rows.blocks) {
    const cur = blocks.find(x => x.page === b.page && x.block_key === b.block_key);
    if (!cur) { counts.blocks.inserted++; if (!DRY) await db.insert('content_blocks', [b], { returning: false }); continue; }
    if (cur.admin_edited) { counts.blocks.skipped_edited++; continue; }
    if (deepStable(cur.data_en) === deepStable(b.data_en) && deepStable(cur.data_ar) === deepStable(b.data_ar) && cur.sort_order === b.sort_order && cur.published === b.published) { counts.blocks.unchanged++; continue; }
    counts.blocks.resynced++;
    if (!DRY) await db.update('content_blocks', { id: `eq.${cur.id}` }, { data_en: b.data_en, data_ar: b.data_ar, sort_order: b.sort_order, published: b.published, legacy_source: b.legacy_source });
  }

  // settings
  const settings = await db.select('site_settings', { select: 'key,value,admin_edited' });
  for (const s of rows.settings) {
    const cur = settings.find(x => x.key === s.key);
    if (!cur) { counts.settings.inserted++; if (!DRY) await db.insert('site_settings', [s], { returning: false }); continue; }
    if (cur.admin_edited) { counts.settings.skipped_edited++; continue; }
    if (deepStable(cur.value) === deepStable(s.value)) { counts.settings.unchanged++; continue; }
    counts.settings.resynced++;
    if (!DRY) await db.update('site_settings', { key: `eq.${s.key}` }, { value: s.value });
  }

  // internship vacancy (the 7 positions on the careers page)
  const slug = L.careersVacancy;
  const vac = await db.select('vacancies', { slug: `eq.${slug}`, select: 'id,admin_edited' }, { single: true });
  const en = L.CAREERS.en; const ar = L.CAREERS.ar;
  const vrow = {
    slug, title_en: 'Digital Marketing Internship (3 months)', title_ar: 'تدريب في التسويق الرقمي (3 أشهر)',
    summary_en: en.lead, summary_ar: ar.lead, responsibilities_en: en.doList, responsibilities_ar: ar.doList, requirements_en: en.whoList, requirements_ar: ar.whoList,
    employment_type: 'internship', work_mode: 'remote', location: 'Remote', status: 'published', published_at: new Date().toISOString(), sort_order: 0,
    positions: en.positions.map((p, i) => ({ key: p.t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), title_en: p.t, title_ar: ar.positions[i] ? ar.positions[i].t : null })),
    legacy_source: 'scripts/site/careers.js'
  };
  if (!vac) { counts.vacancy = 'inserted'; if (!DRY) await db.insert('vacancies', [vrow], { returning: false }); }
  else if (vac.admin_edited) counts.vacancy = 'skipped (edited in admin)';
  else { counts.vacancy = 'kept'; }

  // the two remote internship positions (one vacancy per position page; insert-only)
  if (!DRY) await require('./ensure-vacancies').ensureVacancies();
  console.log(JSON.stringify({ dryRun: DRY, ...counts }, null, 2));
}
main().catch(e => { console.error('Import failed:', e.message); process.exit(1); });
