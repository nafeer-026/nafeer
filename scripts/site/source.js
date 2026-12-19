/**
 * Content source for the site generator.
 *
 *   loadLocal()          -> content from the files in scripts/site/ and the page copy in copy.js
 *   toDb(local)          -> rows for the CMS tables (entries, content_blocks, site_settings, categories)
 *   fromDb(rows, local)  -> the SAME shapes as loadLocal(), rebuilt from database rows
 *   loadFromDb(opts)     -> fetch published rows from Supabase and run fromDb
 *
 * Because fromDb(toDb(local)) reproduces loadLocal() exactly, an unchanged database produces
 * byte-identical HTML. scripts/admin/test.js checks this round trip.
 */
const path = require('path');

/* ---------------- page copy: where each key of C / CAREERS lives in content_blocks ---------------- */
// Shared (language-neutral) values are stored in data_en only.
const HOME_ORDER = ['hero', 'services', 'why', 'work', 'process', 'faq', 'insights', 'contact'];
const C_BLOCKS = [
  { page: 'home', block: 'seo', keys: ['homeTitle', 'homeDesc'], sort: -1 },
  { page: 'home', block: 'hero', keys: ['v5Label', 'v5Where', 'v5Title', 'v5Lead', 'v5Cta', 'v5Link', 'v5Note', 'v5Band'], sort: 0 },
  { page: 'home', block: 'services', keys: ['servicesEyebrow', 'servicesTitle', 'servicesIntro'], sort: 1, shared: { featured: ['website-design-development', 'seo', 'content-marketing', 'social-media-marketing', 'google-ads', 'b2b-lead-generation'] } },
  { page: 'home', block: 'why', keys: ['whyEyebrow', 'whyTitle', 'whyIntro', 'why'], sort: 2 },
  { page: 'home', block: 'work', keys: ['workEyebrow', 'workTitle', 'workIntro'], sort: 3 },
  { page: 'home', block: 'process', keys: ['processEyebrow', 'processTitle', 'process', 'processCta'], sort: 4 },
  { page: 'home', block: 'faq', keys: ['faqTitle', 'faqs'], sort: 5 },
  { page: 'home', block: 'insights', keys: ['blogEyebrow', 'blogTitle', 'blogIntro'], sort: 6, shared: { count: 3 } },
  { page: 'home', block: 'contact', keys: ['contactEyebrow', 'contactTitle', 'contactLead'], sort: 7 },
  { page: 'home', block: 'hero_classic', keys: ['heroEyebrow', 'heroTitle', 'heroLead', 'heroTrust', 'heroTags'], sort: 90, published: false, note: 'Earlier hero copy, kept for reference. Not shown on the site.' },
  { page: 'services_hub', block: 'seo', keys: ['servicesHubTitle', 'servicesHubDesc'], sort: -1 },
  { page: 'services_hub', block: 'intro', keys: ['servicesHubH1', 'servicesHubLead', 'servicesHubHelp', 'servicesHubHelpText'], sort: 0 },
  { page: 'service_template', block: 'labels', keys: ['svcWhat', 'svcProblems', 'svcDeliver', 'svcBenefits', 'svcProcess', 'svcExample', 'svcExampleLink', 'svcHeroCta', 'svcBandTitle', 'svcBandText'], sort: 0, fns: ['svcWhat', 'svcBandTitle'] },
  { page: 'blog_hub', block: 'seo', keys: ['blogHubTitle', 'blogHubDesc'], sort: -1 },
  { page: 'blog_hub', block: 'intro', keys: ['blogHubH1', 'blogHubLead', 'filterLabel', 'featured', 'exploreServices'], sort: 0 },
  { page: 'work_hub', block: 'seo', keys: ['workHubTitle', 'workHubDesc'], sort: -1 },
  { page: 'work_hub', block: 'intro', keys: ['workHubH1', 'workHubLead', 'workNoteTitle', 'workNote'], sort: 0 },
  { page: 'case_study', block: 'labels', keys: ['caseGoal', 'caseDelivered', 'caseServices', 'caseScreens', 'caseDesktop', 'caseMobile', 'caseNext', 'caseLiveNote'], sort: 0 },
  { page: 'contact', block: 'seo', keys: ['contactTitleMeta', 'contactDescMeta'], sort: -1 },
  { page: 'contact', block: 'intro', keys: ['contactH1', 'contactNextTitle', 'contactNext'], sort: 0 },
  { page: 'not_found', block: 'copy', keys: ['notFoundTitle', 'notFoundH1', 'notFoundText'], sort: 0 }
];
const CAREERS_BLOCKS = [
  { block: 'seo', keys: ['metaTitle', 'metaDesc'], sort: -1 },
  { block: 'hero', keys: ['nav', 'eyebrow', 'h1', 'lead', 'apply', 'askWa', 'waText'], sort: 0 },
  { block: 'facts', keys: ['facts'], sort: 1 },
  { block: 'positions', keys: ['posTitle', 'posLead', 'langTag', 'positions'], sort: 2 },
  { block: 'work', keys: ['doTitle', 'doLead', 'doList', 'whoTitle', 'whoLead', 'whoList'], sort: 3 },
  { block: 'journey', keys: ['journeyTitle', 'journey'], sort: 4 },
  { block: 'benefits', keys: ['getTitle', 'get'], sort: 5 },
  { block: 'samples', keys: ['samplesTitle', 'samplesLead', 'sampleCert', 'sampleLetter', 'sampleCertAlt', 'sampleLetterAlt', 'noteTitle', 'note'], sort: 6 },
  { block: 'faq', keys: ['faqs'], sort: 7 },
  { block: 'form', keys: ['formTitle', 'formIntro', 'f'], sort: 8, shared: { vacancy: 'digital-marketing-internship' } }
];
// About page: new, built only once its "intro" block is published in the admin.
const ABOUT_BLOCKS = ['intro', 'mission', 'vision', 'values', 'team'];

const DEFAULT_SETTINGS = (T, WA, GSC) => ({
  site: { name_en: T.en.brand, name_ar: T.ar.brand, logo: '/assets/images/brand/nafeer-logo.webp', logo_width: 181, logo_height: 174, emblem: '/assets/images/brand/nafeer-emblem.webp', favicon: '/assets/images/favicon.ico', theme_color: '#32131B' },
  contact: { email: T.en.email, phone_display: T.en.phoneDisplay, whatsapp_number: WA, location_en: T.en.footerLocation, location_ar: T.ar.footerLocation, languages_en: T.en.footerLangs, languages_ar: T.ar.footerLangs },
  social: { links: [] },
  footer: { tagline_en: T.en.footerTagline, tagline_ar: T.ar.footerTagline, rights_en: T.en.rights, rights_ar: T.ar.rights, services: ['website-design-development', 'seo', 'content-marketing', 'social-media-marketing', 'google-ads', 'b2b-lead-generation'] },
  seo_defaults: { og_image_en: '/assets/images/brand/og-en.jpg', og_image_ar: '/assets/images/brand/og-ar.jpg', google_site_verification: GSC, author_name_en: T.en.authorName, author_name_ar: T.ar.authorName },
  announcement: { enabled: false, text_en: '', text_ar: '', link_en: '', link_ar: '' },
  languages: { enabled: ['en', 'ar'], default: 'en' },
  analytics: { vercel_web_analytics: false, ga4_measurement_id: '', clarity_project_id: '' }
});

const fnToTpl = (fn) => fn('{name}');
const tplToFn = (tpl) => name => String(tpl).split('{name}').join(name);

/* ---------------- local ---------------- */
function fresh(mod) { const p = require.resolve(mod); delete require.cache[p]; return require(p); }
function loadLocal() {
  const dir = __dirname;
  const T = fresh(path.join(dir, 'i18n'));
  const copy = fresh(path.join(dir, 'copy'));
  const services = fresh(path.join(dir, 'services'));
  const work = fresh(path.join(dir, 'work'));
  const articlesMeta = fresh(path.join(dir, 'articles_meta'));
  const articleText = { en: fresh(path.join(dir, 'articles_en')), ar: fresh(path.join(dir, 'articles_ar')) };
  const CAREERS = fresh(path.join(dir, 'careers'));
  const settings = DEFAULT_SETTINGS(T, copy.WA, copy.GSC);
  return {
    source: 'local', T, C: copy.C, services, work, articlesMeta, articleText, CAREERS, settings,
    WA: copy.WA, GSC: copy.GSC,
    home: { order: HOME_ORDER.slice(), featured: C_BLOCKS[2].shared.featured.slice(), latestCount: 3 },
    groups: ['search', 'web', 'content', 'growth', 'strategy'],
    careersVacancy: 'digital-marketing-internship',
    about: null, pageSeo: {}
  };
}

/* ---------------- local -> rows ---------------- */
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
const omit = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

function toDb(L) {
  const categories = [];
  L.groups.forEach((g, i) => categories.push({ kind: 'service', slug: g, name_en: L.T.en.groups[g], name_ar: L.T.ar.groups[g], sort_order: i }));
  Object.keys(L.T.en.categories).filter(k => k !== 'all').forEach((c, i) => categories.push({ kind: 'article', slug: c, name_en: L.T.en.categories[c], name_ar: L.T.ar.categories[c], sort_order: i }));

  const entries = [];
  L.services.forEach((s, i) => entries.push({
    kind: 'service', slug: s.slug, status: 'published', sort_order: i, legacy_source: 'scripts/site/services.js', _category: s.group,
    title_en: s.en.name, title_ar: s.ar.name, excerpt_en: s.en.short, excerpt_ar: s.ar.short,
    body_en: omit(s.en, ['name', 'short', 'metaTitle', 'metaDesc']), body_ar: omit(s.ar, ['name', 'short', 'metaTitle', 'metaDesc']),
    links: { icon: s.icon, group: s.group, work: s.work || null, articles: s.articles, related: s.related },
    seo: { en: { title: s.en.metaTitle, description: s.en.metaDesc }, ar: { title: s.ar.metaTitle, description: s.ar.metaDesc } }
  }));
  L.work.forEach((w, i) => entries.push({
    kind: 'project', slug: w.slug, status: 'published', sort_order: i, legacy_source: 'scripts/site/work.js',
    title_en: w.en.title, title_ar: w.ar.title, excerpt_en: w.en.summary, excerpt_ar: w.ar.summary,
    body_en: omit(w.en, ['title', 'summary']), body_ar: omit(w.ar, ['title', 'summary']),
    links: { client: w.client, domain: w.domain, liveUrl: w.liveUrl, services: w.services, legacy_images: true },
    seo: { en: {}, ar: {} }
  }));
  L.articlesMeta.forEach((a, i) => {
    const en = L.articleText.en[a.slug]; const ar = L.articleText.ar[a.slug];
    entries.push({
      kind: 'article', slug: a.slug, status: 'published', sort_order: i, featured: i === 0, legacy_source: 'scripts/site/articles_meta.js + articles_en.js + articles_ar.js', _category: a.cat,
      publish_at: `${a.published}T00:00:00Z`,
      title_en: en.title, title_ar: ar.title, excerpt_en: en.excerpt, excerpt_ar: ar.excerpt,
      body_en: Object.assign(omit(en, ['title', 'excerpt', 'metaTitle', 'metaDesc']), { alt: a.alt.en }),
      body_ar: Object.assign(omit(ar, ['title', 'excerpt', 'metaTitle', 'metaDesc']), { alt: a.alt.ar }),
      links: { cat: a.cat, services: a.services, published: a.published, modified: a.modified, legacy_image: true },
      seo: { en: { title: en.metaTitle, description: en.metaDesc }, ar: { title: ar.metaTitle, description: ar.metaDesc } }
    });
  });

  const blocks = [];
  for (const b of C_BLOCKS) {
    const data = l => { const d = {}; for (const k of b.keys) d[k] = (b.fns || []).includes(k) ? fnToTpl(L.C[l][k]) : L.C[l][k]; return d; };
    blocks.push({ page: b.page, block_key: b.block, sort_order: b.sort, published: b.published !== false, data_en: Object.assign(data('en'), b.shared || {}, b.note ? { _note: b.note } : {}), data_ar: data('ar'), legacy_source: 'scripts/site/copy.js' });
  }
  for (const b of CAREERS_BLOCKS) {
    blocks.push({ page: 'careers', block_key: b.block, sort_order: b.sort, published: true, data_en: Object.assign(pick(L.CAREERS.en, b.keys), b.shared || {}), data_ar: pick(L.CAREERS.ar, b.keys), legacy_source: 'scripts/site/careers.js' });
  }
  const whyEn = L.C.en; const whyAr = L.C.ar;
  const aboutSeed = {
    intro: [{ title: whyEn.whyTitle, text: whyEn.whyIntro, meta_title: 'About NAFEER DIGITAL | Bilingual Digital Marketing Agency', meta_description: 'About NAFEER DIGITAL: a bilingual digital marketing agency based in Malaysia, working in English and Arabic with businesses worldwide.' },
      { title: whyAr.whyTitle, text: whyAr.whyIntro, meta_title: 'من نحن | نفير الرقمي', meta_description: 'تعرّف على نفير الرقمي: وكالة تسويق رقمي ثنائية اللغة مقرها ماليزيا، تعمل بالعربية والإنجليزية مع الأنشطة التجارية حول العالم.' }],
    mission: [{ title: 'Our mission', text: '' }, { title: 'رسالتنا', text: '' }],
    vision: [{ title: 'Our vision', text: '' }, { title: 'رؤيتنا', text: '' }],
    values: [{ title: whyEn.whyEyebrow, items: whyEn.why.map(w => ({ title: w.t, text: w.d, icon: w.i })) }, { title: whyAr.whyEyebrow, items: whyAr.why.map(w => ({ title: w.t, text: w.d, icon: w.i })) }],
    team: [{ title: 'Our team', members: [] }, { title: 'فريقنا', members: [] }]
  };
  ABOUT_BLOCKS.forEach((k, i) => blocks.push({ page: 'about', block_key: k, sort_order: i, published: false, data_en: aboutSeed[k][0], data_ar: aboutSeed[k][1], legacy_source: 'new (seeded from home "why" copy)' }));

  const settings = Object.entries(L.settings).map(([key, value]) => ({ key, value }));
  return { categories, entries, blocks, settings };
}

/* ---------------- rows -> content ---------------- */
function isLive(e, now) {
  if (e.status === 'published') return true;
  if (e.status === 'scheduled' && e.publish_at && Date.parse(e.publish_at) <= now) return true;
  return false;
}
const asObj = x => (x && typeof x === 'object' ? x : {});
const seoExtras = seo => {
  const out = {};
  for (const l of ['en', 'ar']) {
    const s = asObj(asObj(seo)[l]);
    const x = {};
    for (const k of ['canonical', 'og_title', 'og_description', 'og_image', 'og_image_alt', 'noindex']) if (s[k] !== undefined && s[k] !== null && s[k] !== '' && s[k] !== false) x[k] = s[k];
    out[l] = x;
  }
  return out;
};
const hasExtras = x => x && (Object.keys(x.en || {}).length || Object.keys(x.ar || {}).length);

/**
 * rows = { entries, blocks, settings, categories, media }
 * local = loadLocal() (supplies UI strings T and the defaults for anything missing in the DB)
 */
function fromDb(rows, local, { now = Date.now() } = {}) {
  const L = local;
  const T = JSON.parse(JSON.stringify(L.T, (k, v) => v)); // functions dropped; restore below
  for (const l of ['en', 'ar']) for (const [k, val] of Object.entries(L.T[l])) if (typeof val === 'function') T[l][k] = val;
  const media = Object.fromEntries((rows.media || []).map(m => [m.id, m]));
  const mediaRef = id => {
    const m = id && media[id];
    if (!m) return null;
    return { src: m.url, w: m.width || 1200, h: m.height || 670, alt_en: m.alt_en || '', alt_ar: m.alt_ar || '' };
  };
  const cats = rows.categories || [];
  const catById = Object.fromEntries(cats.map(c => [c.id, c]));

  // settings (defaults from local, DB values override key by key)
  const settings = JSON.parse(JSON.stringify(L.settings));
  for (const s of (rows.settings || []).filter(x => String(x.key).charAt(0) !== '_')) settings[s.key] = Object.assign({}, settings[s.key] || {}, asObj(s.value));
  const st = settings;
  for (const [l, sfx] of [['en', '_en'], ['ar', '_ar']]) {
    T[l].brand = st.site['name' + sfx] || T[l].brand;
    T[l].email = st.contact.email || T[l].email;
    T[l].phoneDisplay = st.contact.phone_display || T[l].phoneDisplay;
    T[l].footerLocation = st.contact['location' + sfx] || T[l].footerLocation;
    T[l].footerLangs = st.contact['languages' + sfx] || T[l].footerLangs;
    T[l].footerTagline = st.footer['tagline' + sfx] || T[l].footerTagline;
    T[l].rights = st.footer['rights' + sfx] || T[l].rights;
    T[l].authorName = st.seo_defaults['author_name' + sfx] || T[l].authorName;
  }
  // categories -> names
  const svcCats = cats.filter(c => c.kind === 'service').sort((a, b) => a.sort_order - b.sort_order);
  const artCats = cats.filter(c => c.kind === 'article').sort((a, b) => a.sort_order - b.sort_order);
  if (svcCats.length) for (const c of svcCats) { T.en.groups[c.slug] = c.name_en; T.ar.groups[c.slug] = c.name_ar || c.name_en; }
  if (artCats.length) for (const c of artCats) { T.en.categories[c.slug] = c.name_en; T.ar.categories[c.slug] = c.name_ar || c.name_en; }
  const groups = svcCats.length ? svcCats.map(c => c.slug) : L.groups.slice();

  const live = (rows.entries || []).filter(e => isLive(e, now) || e._preview);
  const byKind = k => live.filter(e => e.kind === k).sort((a, b) => (a.sort_order - b.sort_order) || String(a.slug).localeCompare(String(b.slug)));

  // services
  let services = byKind('service').map(e => {
    const links = asObj(e.links); const seo = asObj(e.seo);
    const cat = e.category_id && catById[e.category_id];
    const s = {
      slug: e.slug, icon: links.icon || 'spark', group: cat ? cat.slug : links.group, work: links.work || undefined,
      articles: links.articles || [], related: links.related || [],
      en: Object.assign({ name: e.title_en, short: e.excerpt_en, metaTitle: asObj(seo.en).title || e.title_en, metaDesc: asObj(seo.en).description || e.excerpt_en }, asObj(e.body_en)),
      ar: Object.assign({ name: e.title_ar || e.title_en, short: e.excerpt_ar || e.excerpt_en, metaTitle: asObj(seo.ar).title || e.title_ar, metaDesc: asObj(seo.ar).description || e.excerpt_ar }, asObj(e.body_ar))
    };
    if (!s.work) delete s.work;
    const img = mediaRef(e.image_id); if (img) s.image = img;
    const x = seoExtras(seo); if (hasExtras(x)) s.seo = x;
    return s;
  });
  // projects
  let work = byKind('project').map(e => {
    const links = asObj(e.links); const seo = asObj(e.seo);
    const w = {
      slug: e.slug, client: links.client || e.title_en, domain: links.domain || '', liveUrl: links.liveUrl || '', services: links.services || [],
      en: Object.assign({ title: e.title_en, summary: e.excerpt_en }, asObj(e.body_en)),
      ar: Object.assign({ title: e.title_ar || e.title_en, summary: e.excerpt_ar || e.excerpt_en }, asObj(e.body_ar))
    };
    // key order matches work.js (title, seoTitle?, category, ...) — irrelevant to output but keeps objects comparable
    if (!links.legacy_images) {
      const im = asObj(links.images);
      w.images = { hero: mediaRef(im.hero || e.image_id), desktop: mediaRef(im.desktop || im.hero || e.image_id), mobile: mediaRef(im.mobile) };
    }
    if (asObj(seo.en).title || asObj(seo.ar).title || asObj(seo.en).description || asObj(seo.ar).description) w.seoMeta = { en: { title: asObj(seo.en).title, description: asObj(seo.en).description }, ar: { title: asObj(seo.ar).title, description: asObj(seo.ar).description } };
    const x = seoExtras(seo); if (hasExtras(x)) w.seo = x;
    return w;
  });
  // articles (featured first, then order)
  const arts = byKind('article');
  const featuredIdx = arts.findIndex(a => a.featured);
  if (featuredIdx > 0) arts.unshift(arts.splice(featuredIdx, 1)[0]);
  const articleText = { en: {}, ar: {} };
  let articlesMeta = arts.map(e => {
    const links = asObj(e.links); const seo = asObj(e.seo);
    const cat = e.category_id && catById[e.category_id];
    const be = Object.assign({}, asObj(e.body_en)); const ba = Object.assign({}, asObj(e.body_ar));
    const alt = { en: be.alt || '', ar: ba.alt || '' }; delete be.alt; delete ba.alt;
    const day = iso => (iso ? String(iso).slice(0, 10) : null);
    const published = links.published || day(e.publish_at) || day(e.created_at);
    const a = { slug: e.slug, cat: cat ? cat.slug : links.cat, services: links.services || [], alt, published, modified: links.modified || published };
    const img = mediaRef(e.image_id);
    if (img) { a.image = img; if (!alt.en) alt.en = img.alt_en; if (!alt.ar) alt.ar = img.alt_ar; }
    else if (!links.legacy_image) a.image = { src: st.seo_defaults.og_image_en, w: 1200, h: 630, fallback: true };
    const x = seoExtras(seo); if (hasExtras(x)) a.seo = x;
    articleText.en[e.slug] = Object.assign({ title: e.title_en, metaTitle: asObj(seo.en).title || e.title_en, metaDesc: asObj(seo.en).description || e.excerpt_en, excerpt: e.excerpt_en }, be);
    articleText.ar[e.slug] = Object.assign({ title: e.title_ar || e.title_en, metaTitle: asObj(seo.ar).title || e.title_ar, metaDesc: asObj(seo.ar).description || e.excerpt_ar, excerpt: e.excerpt_ar }, ba);
    return a;
  });

  // drop references to entries that are not live
  const sv = new Set(services.map(s => s.slug)); const wk = new Set(work.map(w => w.slug)); const ar = new Set(articlesMeta.map(a => a.slug));
  services.forEach(s => { s.articles = s.articles.filter(x => ar.has(x)); s.related = s.related.filter(x => sv.has(x)); if (s.work && !wk.has(s.work)) delete s.work; });
  work.forEach(w => { w.services = w.services.filter(x => sv.has(x)); });
  articlesMeta.forEach(a => { a.services = a.services.filter(x => sv.has(x)); });

  // page copy
  const blocks = rows.blocks || [];
  const blk = (page, key) => blocks.find(b => b.page === page && b.block_key === key);
  const C = { en: {}, ar: {} };
  for (const b of C_BLOCKS) {
    const row = blk(b.page, b.block);
    for (const l of ['en', 'ar']) {
      for (const k of b.keys) {
        let val = row ? asObj(row['data_' + l])[k] : undefined;
        if (val === undefined) val = L.C[l][k];
        if ((b.fns || []).includes(k)) val = typeof val === 'function' ? val : tplToFn(val);
        C[l][k] = val;
      }
    }
  }
  // Careers copy (landing + the two position pages) is maintained in scripts/site/careers.js.
  // The old careers content_blocks described the earlier single-form page, so they are not applied;
  // live seats and open/closed status come from the vacancies table (Admin -> Vacancies).
  const CAREERS = L.CAREERS;
  const formRow = blk('careers', 'form');
  const careersVacancy = (formRow && asObj(formRow.data_en).vacancy) || L.careersVacancy;

  // home: section order + publish state; featured services; latest count
  const homeRows = HOME_ORDER.map(k => blk('home', k) || { block_key: k, sort_order: HOME_ORDER.indexOf(k), published: true });
  const order = homeRows.filter(r => r.published !== false || r.block_key === 'hero').sort((a, b) => a.sort_order - b.sort_order).map(r => r.block_key);
  const svcRow = blk('home', 'services');
  const featured = ((svcRow && asObj(svcRow.data_en).featured) || L.home.featured).filter(x => sv.has(x));
  const insRow = blk('home', 'insights');
  const latestCount = Number((insRow && asObj(insRow.data_en).count) || 3);
  st.footer.services = (st.footer.services || []).filter(x => sv.has(x));

  // page-level SEO extras live in each page's "seo" block (data_en / data_ar: canonical, og_*, noindex)
  const pageSeo = {};
  for (const page of ['home', 'services_hub', 'blog_hub', 'work_hub', 'contact', 'careers', 'about']) {
    const row = blk(page, 'seo') || (page === 'about' ? blk('about', 'intro') : null);
    if (!row) continue;
    const x = seoExtras({ en: row.data_en, ar: row.data_ar });
    if (hasExtras(x)) pageSeo[page] = x;
  }

  // about page (only when its intro block is published)
  let about = null;
  const intro = blk('about', 'intro');
  if (intro && intro.published) {
    about = { en: {}, ar: {} };
    for (const k of ABOUT_BLOCKS) { const r = blk('about', k); if (r && r.published) { about.en[k] = asObj(r.data_en); about.ar[k] = asObj(r.data_ar); } }
  }

  return {
    source: 'db', T, C, services, work, articlesMeta, articleText, CAREERS, settings: st,
    WA: st.contact.whatsapp_number || L.WA, GSC: st.seo_defaults.google_site_verification || L.GSC,
    home: { order, featured, latestCount }, groups, careersVacancy, about, pageSeo
  };
}

/* ---------------- Supabase ---------------- */
async function fetchRows({ includeAll = false } = {}) {
  const { db, storage } = require('../../server/supabase');
  const entryFilter = includeAll ? {} : { status: 'in.(published,scheduled)' };
  const [entries, blocks, settings, categories, media] = await Promise.all([
    db.select('entries', Object.assign({ select: '*', order: 'kind,sort_order,slug', limit: 5000 }, entryFilter)),
    db.select('content_blocks', { select: '*', order: 'page,sort_order', limit: 2000 }),
    db.select('site_settings', { select: '*' }),
    db.select('categories', { select: '*', order: 'kind,sort_order' }),
    db.select('media', { select: 'id,bucket,path,mime_type,width,height,alt_en,alt_ar,version', limit: 5000 })
  ]);
  media.forEach(m => { m.url = storage.publicUrl(m.bucket, m.path) + (m.version > 1 ? `?v=${m.version}` : ''); });
  return { entries, blocks, settings, categories, media };
}
async function loadFromDb(opts = {}) {
  const rows = await fetchRows(opts);
  if (opts.mutate) opts.mutate(rows);
  if (!rows.entries.length && !rows.blocks.length) throw new Error('The CMS tables are empty. Run scripts/admin/import-content.js first (or unset SUPABASE_URL to build from local files).');
  return fromDb(rows, loadLocal(), opts);
}

module.exports = { loadLocal, toDb, fromDb, loadFromDb, fetchRows, isLive, C_BLOCKS, CAREERS_BLOCKS, ABOUT_BLOCKS, HOME_ORDER, DEFAULT_SETTINGS };
