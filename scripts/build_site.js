#!/usr/bin/env node
/**
 * NAFEER DIGITAL static site generator.
 * Builds every public page (EN + AR), sitemap.xml and robots.txt.
 *
 * Content source:
 *   - SUPABASE_URL (+ SUPABASE_SERVICE_KEY) set  -> published content from the CMS (Supabase)
 *   - otherwise, or with --local                  -> the files in scripts/site/
 * Unchanged CMS content produces byte-identical HTML to the local files.
 * Run: node scripts/build_site.js [--local]
 */
const fs = require('fs');
const path = require('path');
const source = require('./site/source');
const { icon, whatsapp } = require('./site/icons');
const { POSITIONS } = require('./site/positions');
const { LEGAL, EFFECTIVE: LEGAL_DATE } = require('./site/legal');
const { FOUNDER, LINKEDIN, SAME_AS, INDEXNOW_KEY, ABOUT } = require('./site/about');
const { serviceFaqs, serviceAnswer, ANSWER_LABEL } = require('./site/aeo');

const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://nafeerdigital.com';
const VERSION = '5.12.0'; // 5.12.0: About page redesign (split hero with brand image, story + facts panel, numbered services, belief band, founder card, accordion FAQ); 5.11.1: About page uses the owner's text; 5.11.0: About page, home About strip, author byline link (SEO/GEO/AEO); 5.10.0: enquiry forms also save the lead to the admin (POST /api/lead) before WhatsApp/email; 5.9.2: Privacy/Terms footer links (5.9.1: closed-vacancy notice style; 5.9.0: Microsoft Clarity loader in site.js)
const CAREERS_JS_VERSION = '2.1.0'; // careers: seats + position application forms (assets/js/careers.js)
const BUILD_DATE = '2026-12-15';
const LANGS = ['en', 'ar'];

// Content (assigned by setContent before every build)
let T, services, work, articlesMeta, articleText, CAREERS, C, WA, GSC, CONTENT, ST;
let sitemap = [];
let NOINDEX = new Set();
let OUT = null; // when set, write() collects files here instead of writing to disk
function setContent(c) {
  CONTENT = c; T = c.T; services = c.services; work = c.work; articlesMeta = c.articlesMeta; articleText = c.articleText;
  CAREERS = c.CAREERS; C = c.C; WA = c.WA; GSC = c.GSC; ST = c.settings;
  sitemap = []; NOINDEX = new Set();
}
/** SEO overrides (canonical, OG, noindex) from the CMS for one page in one language. */
function withSeo(p, x) {
  if (!x) return p;
  if (x.canonical) p.canonicalUrl = x.canonical;
  if (x.og_title) p.ogTitle = x.og_title;
  if (x.og_description) p.ogDescription = x.og_description;
  if (x.og_image) p.ogImageMeta = x.og_image.startsWith('/') ? BASE + x.og_image : x.og_image;
  if (x.og_image_alt) p.ogImageAlt = x.og_image_alt;
  if (x.noindex) { p.noindex = true; NOINDEX.add(p.path); }
  return p;
}
const pageSeo = (page, l) => (CONTENT.pageSeo && CONTENT.pageSeo[page] ? CONTENT.pageSeo[page][l] : null);

/* ---------------- helpers ---------------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const strip = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const waLink = text => `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;
const other = l => (l === 'en' ? 'ar' : 'en');
const svc = slug => services.find(s => s.slug === slug);
const proj = slug => work.find(w => w.slug === slug);
const art = slug => articlesMeta.find(a => a.slug === slug);

const url = {
  home: l => (l === 'en' ? '/' : '/ar/'),
  services: l => `/${l}/services/`,
  service: (l, s) => `/${l}/services/${s}/`,
  blog: l => `/${l}/blog/`,
  article: (l, s) => `/${l}/blog/${s}/`,
  work: l => `/${l}/work/`,
  project: (l, s) => `/${l}/work/${s}/`,
  contact: l => `/${l}/contact/`,
  careers: l => `/${l}/careers/`,
  position: (l, s) => `/${l}/careers/${s}/`,
  privacy: l => `/${l}/privacy/`,
  terms: l => `/${l}/terms/`,
  about: l => `/${l}/about/`
};
const abs = p => BASE + p;

function fmtDate(iso, l) {
  const d = new Date(iso + 'T00:00:00Z');
  return new Intl.DateTimeFormat(l === 'ar' ? 'ar' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
}
function num(n, l) { return l === 'ar' ? new Intl.NumberFormat('ar').format(n) : String(n); }
function readMinutes(html, l) {
  const words = strip(html).split(/\s+/).filter(Boolean).length;
  return Math.max(3, Math.round(words / (l === 'ar' ? 170 : 220)));
}
function resolveTokens(html, l) {
  return html
    .replace(/\{\{s:([a-z0-9-]+)\}\}/g, (_, s) => { if (!svc(s)) return badToken('service', s, url.services(l)); return url.service(l, s); })
    .replace(/\{\{a:([a-z0-9-]+)\}\}/g, (_, s) => { if (!art(s)) return badToken('article', s, url.blog(l)); return url.article(l, s); })
    .replace(/\{\{w:([a-z0-9-]+)\}\}/g, (_, s) => { if (!proj(s)) return badToken('work', s, url.work(l)); return url.project(l, s); })
    .replace(/\{\{contact\}\}/g, url.contact(l));
}
// A link token to an entry that is missing/unpublished: local files must be correct (throw); CMS content falls back to the hub page.
function badToken(kind, slug, hub) {
  if (CONTENT.source === 'local') throw new Error(`bad ${kind} token ${slug}`);
  console.warn(`warning: link to unpublished ${kind} "${slug}" replaced with ${hub}`);
  return hub;
}
function write(rel, html) {
  if (OUT) { OUT[rel] = html.replace(/\n\s*\n\s*\n/g, '\n\n'); return; }
  const file = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html.replace(/\n\s*\n\s*\n/g, '\n\n'), 'utf8');
}
const arrow = (cls = 'icon icon-arrow') => icon('arrow', cls);

/* ---------------- images ---------------- */
function picture({ src, src640, alt, w, h, eager = false, cls = '', sizes = '100vw' }) {
  const loading = eager ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"';
  const srcset = src640 ? `srcset="${src640} 640w, ${src} ${w}w" sizes="${sizes}"` : '';
  return `<img class="${cls}" src="${src}" ${srcset} alt="${esc(alt)}" width="${w}" height="${h}" ${loading}>`;
}
const blogImg = slug => {
  const a = art(slug);
  if (a && a.image) return { src: a.image.src, w: a.image.w, h: a.image.h };
  return { src: `/assets/images/blog/${slug}.webp`, src640: `/assets/images/blog/${slug}-640.webp`, w: 1200, h: 670 };
};
const blogShare = slug => { const a = art(slug); if (a && a.image) return a.image.src.startsWith('/') ? BASE + a.image.src : a.image.src; return `${BASE}/assets/images/blog/${slug}.jpg`; };

/** Project images: legacy screenshots by slug, or media-library images chosen in the CMS. */
function workImg(w, kind) {
  if (w.images) {
    const m = w.images[kind] || (kind !== 'mobile' ? w.images.hero : null);
    if (m) return { src: m.src, w: m.w, h: m.h };
    if (kind === 'mobile') return { src: null };
    const og = ST.seo_defaults.og_image_en; return { src: og, w: 1200, h: 630 };
  }
  return { src: `/assets/images/work/${w.slug}-${kind}.webp` };
}
const absUrl = u => (u && u.startsWith('/') ? BASE + u : u);

/* ---------------- schema ---------------- */
function orgSchema() {
  const social = ((ST.social && ST.social.links) || []).map(x => x && x.url).filter(u => /^https?:\/\//.test(u || ''));
  const sameAs = [...new Set([...SAME_AS, ...social])];
  return {
    '@type': ['Organization', 'ProfessionalService'],
    '@id': `${BASE}/#organization`,
    name: 'NAFEER DIGITAL',
    legalName: 'NAFEER DIGITAL',
    alternateName: [...new Set(['Nafeer Digital', ST.site.name_ar].filter(Boolean))],
    url: `${BASE}/`,
    logo: { '@type': 'ImageObject', '@id': `${BASE}/#logo`, url: `${BASE}/assets/images/brand/nafeer-logo.png`, width: 362, height: 347, caption: 'NAFEER DIGITAL' },
    image: { '@id': `${BASE}/#logo` },
    description: 'NAFEER DIGITAL is a digital marketing and technology agency based in Malaysia, serving businesses worldwide in English and Arabic: website design, SEO, content, social media, email, paid campaigns, B2B lead generation, strategy and analytics.',
    email: ST.contact.email,
    telephone: ST.contact.phone_display,
    address: { '@type': 'PostalAddress', addressCountry: 'MY' },
    foundingLocation: { '@type': 'Place', name: 'Malaysia', address: { '@type': 'PostalAddress', addressCountry: 'MY' } },
    areaServed: 'Worldwide',
    knowsLanguage: ['en', 'ar'],
    founder: { '@id': `${BASE}/#founder` },
    ...(sameAs.length ? { sameAs } : {}),
    contactPoint: [{ '@type': 'ContactPoint', contactType: 'sales', telephone: ST.contact.phone_display, email: ST.contact.email, url: `https://wa.me/${WA}`, availableLanguage: ['English', 'Arabic'] }]
  };
}
/** The founder as a Person (FOUNDER in scripts/site/about.js). */
function personSchema() {
  return {
    '@type': 'Person', '@id': `${BASE}/#founder`, name: FOUNDER.name, alternateName: FOUNDER.nameAr, jobTitle: FOUNDER.jobTitle, description: FOUNDER.description,
    url: abs(url.about('en')), worksFor: { '@id': `${BASE}/#organization` }, knowsLanguage: ['en', 'ar']
  };
}
const authorRef = () => ({ '@type': 'Person', '@id': `${BASE}/#founder`, name: FOUNDER.name, url: abs(url.about('en')) });
function websiteSchema() {
  return { '@type': 'WebSite', '@id': `${BASE}/#website`, url: `${BASE}/`, name: ST.site.name_en, alternateName: ST.site.name_ar, inLanguage: ['en', 'ar'], publisher: { '@id': `${BASE}/#organization` } };
}
function breadcrumbSchema(items, pageUrl) {
  return {
    '@type': 'BreadcrumbList', '@id': `${pageUrl}#breadcrumb`,
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(it.href) }))
  };
}
function faqSchema(faqs, pageUrl) {
  return { '@type': 'FAQPage', '@id': `${pageUrl}#faq`, mainEntity: faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
}

/* ---------------- layout ---------------- */
function head(p) {
  const t = T[p.l];
  const canonical = p.canonicalUrl || abs(p.path);
  const alt = p.altPath ? abs(p.altPath) : null;
  const enUrl = p.l === 'en' ? canonical : alt;
  const arUrl = p.l === 'ar' ? canonical : alt;
  const defOg = ST.seo_defaults['og_image_' + p.l] || `/assets/images/brand/og-${p.l}.jpg`;
  const ogImg = p.ogImageMeta || p.ogImage || (defOg.startsWith('/') ? BASE + defOg : defOg);
  const ogDesc = p.ogDescription || p.description;
  const an = ST.analytics || {};
  const graph = [orgSchema(), personSchema(), websiteSchema(), {
    '@type': p.webPageType || 'WebPage', '@id': `${canonical}#webpage`, url: canonical, name: p.title, description: p.description,
    inLanguage: p.l, isPartOf: { '@id': `${BASE}/#website` }, about: { '@id': `${BASE}/#organization` },
    ...(p.crumbs ? { breadcrumb: { '@id': `${canonical}#breadcrumb` } } : {}),
    ...(p.ogImage ? { primaryImageOfPage: { '@type': 'ImageObject', url: p.ogImage } } : {})
  }];
  if (p.crumbs) graph.push(breadcrumbSchema(p.crumbs, canonical));
  if (p.schema) graph.push(...p.schema);
  const fontPreload = p.l === 'ar' ? '/assets/fonts/cairo-arabic.woff2' : '/assets/fonts/jakarta-latin.woff2';
  const robots = p.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1';
  return `<!DOCTYPE html>
<html lang="${p.l}" dir="${t.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta name="robots" content="${robots}">
${p.gsc ? `<meta name="google-site-verification" content="${GSC}">\n` : ''}<link rel="canonical" href="${canonical}">
${enUrl && arUrl ? `<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="ar" href="${arUrl}">
<link rel="alternate" hreflang="x-default" href="${enUrl}">` : ''}
<meta property="og:type" content="${p.ogType || 'website'}">
<meta property="og:site_name" content="${esc(ST.site.name_en)}">
<meta property="og:locale" content="${t.locale}">
<meta property="og:locale:alternate" content="${t.altLocale}">
<meta property="og:url" content="${canonical}">
<meta property="og:title" content="${esc(p.ogTitle || p.title)}">
<meta property="og:description" content="${esc(ogDesc)}">
<meta property="og:image" content="${ogImg}">
<meta property="og:image:alt" content="${esc(p.ogImageAlt || t.brand)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.ogTitle || p.title)}">
<meta name="twitter:description" content="${esc(ogDesc)}">
<meta name="twitter:image" content="${ogImg}">
${p.article ? `<meta property="article:published_time" content="${p.article.published}">
<meta property="article:modified_time" content="${p.article.modified}">
<meta property="article:section" content="${esc(p.article.section)}">` : ''}
<meta name="theme-color" content="${esc(ST.site.theme_color || '#32131B')}">
<link rel="icon" href="${esc(ST.site.favicon || '/assets/images/favicon.ico')}" sizes="any">
<link rel="icon" type="image/png" sizes="48x48" href="/assets/images/favicon-48x48.png">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/images/favicon-192x192.png">
<link rel="apple-touch-icon" sizes="180x180" href="/assets/images/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="${fontPreload}" as="font" type="font/woff2" crossorigin>
${p.preloadImage ? `<link rel="preload" as="image" href="${p.preloadImage.src}"${p.preloadImage.srcset ? ` imagesrcset="${p.preloadImage.srcset}" imagesizes="${p.preloadImage.sizes}"` : ''} fetchpriority="high">` : ''}
<link rel="stylesheet" href="/assets/css/site.css?v=${VERSION}">
<script src="/assets/js/site.js?v=${VERSION}" defer></script>${p.extraScript ? `\n<script src="${p.extraScript}" defer></script>` : ''}${an.vercel_web_analytics ? '\n<script src="/_vercel/insights/script.js" defer></script>' : ''}
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
</head>`;
}

/** Microsoft Clarity project ID: Website settings → Tracking, else CLARITY_PROJECT_ID at build time, else none. Public pages only (admin shells never load site.js). */
function clarityId() {
  const id = String((ST.analytics || {}).clarity_project_id || process.env.CLARITY_PROJECT_ID || '').trim();
  return /^[a-z0-9]{6,20}$/i.test(id) ? id : '';
}

function header(p) {
  const t = T[p.l];
  const n = t.nav;
  const homeHref = url.home(p.l);
  const links = [
    { href: url.services(p.l), label: n.services, key: 'services' },
    { href: url.work(p.l), label: n.work, key: 'work' },
    { href: `${homeHref}#process`, label: n.process, key: 'process' },
    { href: url.blog(p.l), label: n.blog, key: 'blog' },
    { href: url.careers(p.l), label: CAREERS[p.l].nav, key: 'careers' },
    { href: url.contact(p.l), label: n.contact, key: 'contact' }
  ];
  const navItems = links.map(x => `<li><a href="${x.href}"${p.section === x.key ? ' aria-current="page"' : ''}>${x.label}</a></li>`).join('');
  const switcher = p.altPath
    ? `<a class="lang-switch" href="${p.altPath}" hreflang="${other(p.l)}" lang="${other(p.l)}" aria-label="${esc(t.otherLangLabel)}">${icon('lang')}<span>${t.otherLangName}</span></a>`
    : '';
  const an = ST.analytics || {}; const ann = ST.announcement || {};
  const clarity = clarityId();
  const annText = ann.enabled ? ann['text_' + p.l] : ''; const annLink = ann.enabled ? ann['link_' + p.l] : '';
  const annBar = annText ? `\n<div class="announce-bar" role="note"><div class="container">${annLink ? `<a href="${esc(annLink)}">${esc(annText)}</a>` : esc(annText)}</div></div>` : '';
  return `<body class="page-${p.bodyClass || 'default'}"${an.ga4_measurement_id ? ` data-ga4="${esc(an.ga4_measurement_id)}"` : ''}${clarity ? ` data-clarity="${esc(clarity)}"` : ''}>
<a class="skip-link" href="#main">${t.skip}</a>${annBar}
<header class="site-header" data-header>
  <div class="container header-inner">
    <a class="brand" href="${homeHref}" aria-label="${esc(t.brand)} — ${esc(t.home)}">
      <img class="brand-mark" src="${esc(ST.site.emblem || '/assets/images/brand/nafeer-emblem.webp')}" alt="" width="44" height="44">
      <span class="brand-word"><span class="brand-name">${t.brandShort}</span><span class="brand-sub">${t.brandSub}</span></span>
    </a>
    <nav class="site-nav" id="site-nav" aria-label="${esc(t.mainNav)}" data-nav>
      <ul class="nav-list">${navItems}</ul>
      <div class="nav-actions">
        ${switcher}
        <a class="btn btn-primary btn-sm" href="${waLink(p.wa || t.waDefault)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${t.waShort}</span></a>
      </div>
    </nav>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav" data-nav-toggle data-label-open="${esc(t.menuOpen)}" data-label-close="${esc(t.menuClose)}" aria-label="${esc(t.menuOpen)}">
      <span class="nav-toggle-bars" aria-hidden="true"><span></span><span></span><span></span></span>
    </button>
  </div>
</header>`;
}

function ctaBand(p, opts = {}) {
  const t = T[p.l];
  return `<section class="cta-band" aria-labelledby="cta-band-title">
  <div class="container cta-band-inner reveal">
    <div class="cta-band-copy">
      <h2 id="cta-band-title">${esc(opts.title || t.ctaBandTitle)}</h2>
      <p>${esc(opts.text || t.ctaBandText)}</p>
    </div>
    <div class="cta-band-actions">
      <a class="btn btn-primary btn-lg" href="${waLink(p.wa || t.waDefault)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${t.waLong}</span></a>
      <a class="btn btn-ghost-light btn-lg" href="${url.contact(p.l)}${opts.serviceSlug ? `?service=${opts.serviceSlug}` : ''}">${t.enquire}</a>
    </div>
  </div>
</section>`;
}

function footer(p) {
  const t = T[p.l];
  const topServices = ST.footer.services;
  const svcLinks = topServices.map(s => `<li><a href="${url.service(p.l, s)}">${esc(svc(s)[p.l].name)}</a></li>`).join('') + `<li><a href="${url.services(p.l)}">${t.allServices}</a></li>`;
  const company = [
    [url.about(p.l), ABOUT[p.l].nav], [url.work(p.l), t.nav.work], [url.blog(p.l), t.nav.blog], [`${url.home(p.l)}#why`, t.nav.about], [`${url.home(p.l)}#process`, t.nav.process], [url.careers(p.l), CAREERS[p.l].nav], [url.contact(p.l), t.nav.contact]
  ].map(([h, x]) => `<li><a href="${h}">${x}</a></li>`).join('');
  return `${p.noBand ? '' : ctaBand(p, p.band || {})}
<footer class="site-footer">
  <div class="container footer-grid">
    <div class="footer-brand">
      <a href="${url.home(p.l)}" class="footer-logo" aria-label="${esc(t.brand)}">
        <img src="${esc(ST.site.logo || '/assets/images/brand/nafeer-logo.webp')}" alt="${p.l === 'ar' ? `شعار ${esc(ST.site.name_ar)}` : `${esc(ST.site.name_en)} logo`}" width="${ST.site.logo_width || 181}" height="${ST.site.logo_height || 174}" loading="lazy" decoding="async">
      </a>
      <p>${esc(t.footerTagline)}</p>${socialLinks(p.l)}
    </div>
    <div class="footer-col"><h2>${t.footerServices}</h2><ul>${svcLinks}</ul></div>
    <div class="footer-col"><h2>${t.footerCompany}</h2><ul>${company}</ul></div>
    <div class="footer-col footer-contact">
      <h2>${t.footerContact}</h2>
      <ul>
        <li><a href="${waLink(t.waDefault)}" target="_blank" rel="noopener" data-wa>${whatsapp('icon icon-sm')}<span dir="ltr">${t.phoneDisplay}</span></a></li>
        <li><a href="mailto:${t.email}">${icon('mail', 'icon icon-sm')}<span>${t.email}</span></a></li>
        <li>${icon('globe', 'icon icon-sm')}<span>${t.footerLocation}</span></li>
        <li>${icon('lang', 'icon icon-sm')}<span>${t.footerLangs}</span></li>
      </ul>
    </div>
  </div>
  <div class="container footer-bottom">
    <p>© ${num(2026, p.l)} ${t.brand}. ${t.rights}</p>
    <nav class="footer-legal" aria-label="${p.l === 'ar' ? 'روابط قانونية' : 'Legal'}"><a href="${url.privacy(p.l)}"${p.section === 'privacy' ? ' aria-current="page"' : ''}>${LEGAL.privacy[p.l].nav}</a><span aria-hidden="true">·</span><a href="${url.terms(p.l)}"${p.section === 'terms' ? ' aria-current="page"' : ''}>${LEGAL.terms[p.l].nav}</a></nav>
    ${p.altPath ? `<a class="lang-switch lang-switch-footer" href="${p.altPath}" hreflang="${other(p.l)}" lang="${other(p.l)}">${icon('lang')}<span>${t.otherLangName}</span></a>` : ''}
  </div>
</footer>
<a class="wa-float" href="${waLink(p.wa || t.waDefault)}" target="_blank" rel="noopener" aria-label="${esc(t.waFloat)}" data-wa>${whatsapp()}</a>
</body>
</html>
`;
}

function socialLinks(l) {
  const links = ((ST.social && ST.social.links) || []).filter(x => x && x.url && x.label);
  if (!links.length) return '';
  return `\n      <ul class="footer-social" aria-label="${l === 'ar' ? 'حساباتنا' : 'Social media'}">${links.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x['label_' + l] || x.label)}</a></li>`).join('')}</ul>`;
}

function crumbsHtml(p) {
  const t = T[p.l];
  return `<nav class="breadcrumbs" aria-label="${t.breadcrumb}"><ol>${p.crumbs.map((c, i) => i === p.crumbs.length - 1
    ? `<li><span aria-current="page">${esc(c.name)}</span></li>`
    : `<li><a href="${c.href}">${esc(c.name)}</a></li>`).join('')}</ol></nav>`;
}

function faqHtml(faqs, l, id = 'faq', title) {
  const t = T[l];
  return `<section class="section section-faq" id="${id}" aria-labelledby="${id}-title">
  <div class="container narrow">
    <div class="section-head reveal"><p class="eyebrow">${t.faqTitle}</p><h2 id="${id}-title">${esc(title || t.faqTitle)}</h2></div>
    <div class="faq-list">${faqs.map((f, i) => `<details class="faq-item reveal"${i === 0 ? ' open' : ''}><summary><h3>${esc(f.q)}</h3><span class="faq-icon" aria-hidden="true">${icon('plus')}</span></summary><div class="faq-answer"><p>${esc(f.a)}</p></div></details>`).join('')}</div>
  </div>
</section>`;
}

function page(p, main) {
  if (p.seoX) withSeo(p, p.seoX);
  return `${head(p)}\n${header(p)}\n<main id="main" tabindex="-1">\n${main}\n</main>\n${footer(p)}`;
}

/* ---------------- shared components ---------------- */
function serviceCard(s, l, { compact = false } = {}) {
  const d = s[l];
  return `<article class="card service-card reveal">
  <span class="card-icon">${icon(s.icon)}</span>
  <h3><a class="stretched" href="${url.service(l, s.slug)}">${esc(d.name)}</a></h3>
  ${compact ? '' : `<p>${esc(d.short)}</p>`}
  <span class="card-link" aria-hidden="true">${T[l].viewService}${arrow()}</span>
</article>`;
}

function articleCard(a, l, { featured = false, eager = false } = {}) {
  const d = articleText[l][a.slug];
  const t = T[l];
  const img = blogImg(a.slug);
  return `<article class="card article-card${featured ? ' article-card-featured' : ''} reveal" data-cat="${a.cat}">
  <div class="article-card-media">${picture({ ...img, alt: a.alt[l], eager, sizes: featured ? '(min-width: 960px) 60vw, 100vw' : '(min-width: 960px) 33vw, (min-width: 640px) 50vw, 100vw' })}</div>
  <div class="article-card-body">
    <p class="tag">${esc(t.categories[a.cat])}</p>
    <h3><a class="stretched" href="${url.article(l, a.slug)}">${esc(d.title)}</a></h3>
    <p>${esc(d.excerpt)}</p>
    <p class="meta"><time datetime="${a.modified}">${t.updatedOn} ${fmtDate(a.modified, l)}</time><span aria-hidden="true">·</span><span>${t.minRead(num(readMinutes(d.body, l), l))}</span></p>
  </div>
</article>`;
}

function workCard(w, l, { eager = false } = {}) {
  const d = w[l];
  const t = T[l];
  return `<article class="card work-card reveal">
  <div class="work-card-media">
    ${picture({ src: workImg(w, 'hero').src, alt: d.alt, w: workImg(w, 'hero').w || 900, h: workImg(w, 'hero').h || (w.slug === 'tako-healthcare' ? 400 : w.slug === 'tako-internship' ? 422 : 425), eager, cls: 'work-shot', sizes: '(min-width: 960px) 33vw, 100vw' })}
    ${workImg(w, 'mobile').src ? `<img class="work-phone" src="${workImg(w, 'mobile').src}" alt="${esc(d.altMobile)}" width="${workImg(w, 'mobile').w || 390}" height="${workImg(w, 'mobile').h || 780}" loading="lazy" decoding="async">` : ''}
  </div>
  <div class="work-card-body">
    <p class="tag">${esc(d.category)}</p>
    <h3><a class="stretched" href="${url.project(l, w.slug)}"><span class="client" dir="ltr">${esc(w.client)}</span><span class="work-title">${esc(d.title)}</span></a></h3>
    <p>${esc(d.summary)}</p>
    <ul class="chips" aria-label="${l === 'ar' ? 'الخدمات' : 'Services'}">${w.services.map(s => `<li>${esc(svc(s)[l].name)}</li>`).join('')}</ul>
    <div class="work-card-links">
      <span class="card-link" aria-hidden="true">${t.viewCase}${arrow()}</span>
      <a class="text-link raise" href="${w.liveUrl}" target="_blank" rel="noopener">${t.visitLive}${icon('external', 'icon icon-sm')}<span class="visually-hidden"> (${w.domain})</span></a>
    </div>
  </div>
</article>`;
}

function enquiryForm(l, { id = 'enquiry', heading = 'h2' } = {}) {
  const f = T[l].form;
  const opts = services.map(s => `<option value="${esc(s[l].name)}" data-slug="${s.slug}">${esc(s[l].name)}</option>`).join('');
  const msgs = { errName: f.errName, errEmail: f.errEmail, errMessage: f.errMessage, errSummary: f.errSummary, okWa: f.okWa, okEmail: f.okEmail, lineName: f.lineName, lineEmail: f.lineEmail, linePhone: f.linePhone, lineCompany: f.lineCompany, lineService: f.lineService, lineMessage: f.lineMessage, hello: f.hello, subject: f.subject };
  const req = `<span class="req" aria-hidden="true">*</span><span class="visually-hidden"> (${f.required})</span>`;
  return `<div class="form-card" id="${id}">
  <${heading} class="form-title">${f.title}</${heading}>
  <p class="form-intro">${f.intro}</p>
  <noscript><p class="form-status is-error">${f.noscript}</p></noscript>
  <form class="enquiry-form" novalidate data-enquiry data-lead-api="/api/lead/" data-form-id="${id}" data-lang="${l}" data-wa-number="${WA}" data-email="${esc(T[l].email)}" data-msgs="${esc(JSON.stringify(msgs))}">
    <div class="form-status" role="alert" aria-live="assertive" data-form-status hidden></div>
    <div class="hp-field" aria-hidden="true"><label for="${id}-website">${l === 'ar' ? 'اترك هذا الحقل فارغاً' : 'Leave this field empty'}</label><input id="${id}-website" name="website" type="text" tabindex="-1" autocomplete="off"></div>
    <div class="field-row">
      <div class="field"><label for="${id}-name">${f.name}${req}</label><input id="${id}-name" name="name" type="text" autocomplete="name" required aria-describedby="${id}-name-err"><p class="field-error" id="${id}-name-err" data-error-for="name"></p></div>
      <div class="field"><label for="${id}-email">${f.email}${req}</label><input id="${id}-email" name="email" type="email" autocomplete="email" inputmode="email" dir="ltr" required aria-describedby="${id}-email-err"><p class="field-error" id="${id}-email-err" data-error-for="email"></p></div>
    </div>
    <div class="field-row">
      <div class="field"><label for="${id}-phone">${f.phone}</label><input id="${id}-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" dir="ltr"></div>
      <div class="field"><label for="${id}-company">${f.company}</label><input id="${id}-company" name="company" type="text" autocomplete="organization"></div>
    </div>
    <div class="field"><label for="${id}-service">${f.service}</label><select id="${id}-service" name="service"><option value="">${f.serviceNone}</option>${opts}</select></div>
    <div class="field"><label for="${id}-message">${f.message}${req}</label><textarea id="${id}-message" name="message" rows="5" required aria-describedby="${id}-message-hint ${id}-message-err"></textarea><p class="field-hint" id="${id}-message-hint">${f.messageHint}</p><p class="field-error" id="${id}-message-err" data-error-for="message"></p></div>
    <fieldset class="field method"><legend>${f.method}</legend>
      <label class="radio"><input type="radio" name="method" value="whatsapp" checked><span>${whatsapp('icon icon-sm')}${f.viaWa}</span></label>
      <label class="radio"><input type="radio" name="method" value="email"><span>${icon('mail', 'icon icon-sm')}${f.viaEmail}</span></label>
    </fieldset>
    <button class="btn btn-primary btn-lg btn-block" type="submit">${f.submit}${arrow()}</button>
    <p class="form-note">${icon('shield', 'icon icon-sm')}${f.privacy}</p>
  </form>
</div>`;
}

function contactDirect(l) {
  const t = T[l];
  return `<ul class="contact-direct">
  <li><a href="${waLink(t.waDefault)}" target="_blank" rel="noopener" data-wa><span class="contact-icon wa">${whatsapp()}</span><span><strong>${l === 'ar' ? 'واتساب' : 'WhatsApp'}</strong><span dir="ltr">${t.phoneDisplay}</span></span></a></li>
  <li><a href="mailto:${t.email}"><span class="contact-icon">${icon('mail')}</span><span><strong>${l === 'ar' ? 'البريد الإلكتروني' : 'Email'}</strong><span>${t.email}</span></span></a></li>
  <li><div><span class="contact-icon">${icon('globe')}</span><span><strong>${l === 'ar' ? 'الموقع' : 'Location'}</strong><span>${t.footerLocation}</span></span></div></li>
</ul>`;
}

/* ---------------- HOME ---------------- */
function buildHome(l) {
  const t = T[l]; const c = C[l];
  const order = CONTENT.home.order;
  const p = { l, path: url.home(l), altPath: url.home(other(l)), title: c.homeTitle, description: c.homeDesc, bodyClass: 'home', gsc: l === 'en',
    schema: order.includes('faq') ? [faqSchema(c.faqs, abs(url.home(l)))] : [], seoX: pageSeo('home', l) };
  const featured = CONTENT.home.featured.map(svc);
  const latest = articlesMeta.slice(0, CONTENT.home.latestCount);
  const sections = {
    hero: () => `<section class="hero hero-ed" aria-labelledby="hero-title">
  <div class="container">
    <div class="he-meta"><span>${esc(c.v5Label)}</span><span>${esc(c.v5Where)}</span></div>
    <h1 id="hero-title"><span class="he-line"><span>${esc(c.v5Title[0])}</span></span><span class="he-line he-accent"><span>${esc(c.v5Title[1])}</span></span></h1>
    <div class="he-grid">
      <div class="he-copy">
        <p class="he-lead">${esc(c.v5Lead)}</p>
        <div class="he-actions">
          <a class="he-btn" href="${waLink(t.waDefault)}" target="_blank" rel="noopener" data-wa>${esc(c.v5Cta)}</a>
          <a class="he-link" href="${url.services(l)}">${esc(c.v5Link)}</a>
        </div>
        <p class="he-note">${esc(c.v5Note)}</p>
      </div>
      <ol class="he-index">${c.v5Band.map((x, i) => `<li><small>0${i + 1}</small><strong>${esc(x[0])}</strong><span>${esc(x[1])}</span></li>`).join('')}</ol>
    </div>
  </div>
</section>`,
    services: () => `<section class="section section-services" id="services" aria-labelledby="services-title">
  <div class="container">
    <div class="section-head split reveal">
      <div><p class="eyebrow">${c.servicesEyebrow}</p><h2 id="services-title">${esc(c.servicesTitle)}</h2></div>
      <p class="section-intro">${esc(c.servicesIntro)}</p>
    </div>
    <div class="grid grid-3">${featured.map(s => serviceCard(s, l)).join('')}</div>
    <div class="section-foot reveal"><a class="btn btn-outline" href="${url.services(l)}">${t.allServices} (${num(services.length, l)})${arrow()}</a></div>
  </div>
</section>`,
    why: () => `<section class="section section-why" id="why" aria-labelledby="why-title">
  <div class="container why-grid">
    <div class="why-head reveal">
      <p class="eyebrow">${c.whyEyebrow}</p>
      <h2 id="why-title">${esc(c.whyTitle)}</h2>
      <p>${esc(c.whyIntro)}</p>
      <a class="btn btn-primary" href="${waLink(t.waDefault)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${t.waShort}</span></a>
    </div>
    <div class="why-list">${c.why.map((w, i) => `<article class="why-item reveal"><span class="why-num">${num(String(i + 1).padStart(2, '0'), l)}</span><span class="card-icon">${icon(w.i)}</span><h3>${esc(w.t)}</h3><p>${esc(w.d)}</p></article>`).join('')}</div>
  </div>
</section>`,
    work: () => `<section class="section section-work" id="work" aria-labelledby="work-title">
  <div class="container">
    <div class="section-head split reveal">
      <div><p class="eyebrow">${c.workEyebrow}</p><h2 id="work-title">${esc(c.workTitle)}</h2></div>
      <p class="section-intro">${esc(c.workIntro)}</p>
    </div>
    <div class="grid grid-3 work-grid">${work.map(w => workCard(w, l)).join('')}</div>
    <div class="section-foot reveal"><a class="btn btn-outline" href="${url.work(l)}">${t.allWork}${arrow()}</a></div>
  </div>
</section>`,
    process: () => `<section class="section section-process" id="process" aria-labelledby="process-title">
  <div class="container">
    <div class="section-head center reveal"><p class="eyebrow eyebrow-light">${c.processEyebrow}</p><h2 id="process-title">${esc(c.processTitle)}</h2></div>
    <ol class="process-list">${c.process.map((s, i) => `<li class="process-step reveal"><span class="step-num">${num(i + 1, l)}</span><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p></li>`).join('')}</ol>
    <div class="section-foot center reveal"><a class="btn btn-primary btn-lg" href="${waLink(t.waDefault)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${c.processCta}</span></a></div>
  </div>
</section>`,
    faq: () => `${faqHtml(c.faqs, l, 'faq', c.faqTitle)}`,
    insights: () => `<section class="section section-blog" id="insights" aria-labelledby="insights-title">
  <div class="container">
    <div class="section-head split reveal">
      <div><p class="eyebrow">${c.blogEyebrow}</p><h2 id="insights-title">${esc(c.blogTitle)}</h2></div>
      <p class="section-intro">${esc(c.blogIntro)}</p>
    </div>
    <div class="grid grid-3">${latest.map(a => articleCard(a, l)).join('')}</div>
    <div class="section-foot reveal"><a class="btn btn-outline" href="${url.blog(l)}">${t.allArticles}${arrow()}</a></div>
  </div>
</section>`,
    contact: () => `<section class="section section-contact" id="contact" aria-labelledby="contact-title">
  <div class="container contact-grid">
    <div class="contact-copy reveal">
      <p class="eyebrow">${c.contactEyebrow}</p>
      <h2 id="contact-title">${esc(c.contactTitle)}</h2>
      <p>${esc(c.contactLead)}</p>
      ${contactDirect(l)}
    </div>
    <div class="reveal">${enquiryForm(l, { id: 'home-enquiry', heading: 'h3' })}</div>
  </div>
</section>`
  };
  const a = ABOUT[l];
  const strip = `<section class="section about-strip" aria-labelledby="about-strip-title">
  <div class="container about-strip-inner reveal">
    <h2 class="eyebrow" id="about-strip-title">${esc(a.stripEyebrow)}</h2>
    <p class="about-strip-text">${esc(a.strip)}</p>
    <a class="he-link" href="${url.about(l)}">${esc(a.stripLink)}</a>
  </div>
</section>`;
  const main = '\n' + order.map(k => sections[k]() + (k === 'hero' ? '\n\n' + strip : '')).join('\n\n');
  return page({ ...p, noBand: true }, main);
}

/* ---------------- SERVICES ---------------- */
function buildServicesHub(l) {
  const t = T[l]; const c = C[l];
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: t.services, href: url.services(l) }];
  const groups = CONTENT.groups.filter(g => services.some(s => s.group === g));
  const itemList = { '@type': 'ItemList', '@id': `${abs(url.services(l))}#list`, itemListElement: services.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(url.service(l, s.slug)), name: s[l].name })) };
  const p = { l, path: url.services(l), altPath: url.services(other(l)), title: c.servicesHubTitle, description: c.servicesHubDesc, crumbs, section: 'services', bodyClass: 'services', schema: [itemList], webPageType: 'CollectionPage', seoX: pageSeo('services_hub', l) };
  const main = `
<section class="page-hero">
  <div class="container">
    ${crumbsHtml(p)}
    <p class="eyebrow eyebrow-light">${t.services}</p>
    <h1>${esc(c.servicesHubH1)}</h1>
    <p class="page-lead">${esc(c.servicesHubLead)}</p>
    <div class="hero-actions"><a class="btn btn-primary btn-lg" href="${waLink(t.waDefault)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${t.waLong}</span></a></div>
  </div>
</section>
${groups.map(g => `<section class="section service-group" aria-labelledby="group-${g}">
  <div class="container">
    <div class="section-head reveal"><h2 id="group-${g}">${esc(t.groups[g])}</h2></div>
    <div class="grid grid-3">${services.filter(s => s.group === g).map(s => serviceCard(s, l)).join('')}</div>
  </div>
</section>`).join('')}
<section class="section">
  <div class="container"><div class="help-card reveal"><span class="card-icon">${icon('compass')}</span><div><h2>${esc(c.servicesHubHelp)}</h2><p>${esc(c.servicesHubHelpText)}</p></div><a class="btn btn-primary" href="${waLink(t.waDefault)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${t.waShort}</span></a></div></div>
</section>`;
  sitemap.push({ en: url.services('en'), ar: url.services('ar'), l });
  return page(p, main);
}

function buildService(s, l) {
  const t = T[l]; const c = C[l]; const d = s[l];
  const pageUrl = abs(url.service(l, s.slug));
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: t.services, href: url.services(l) }, { name: d.name, href: url.service(l, s.slug) }];
  const wa = t.waService(d.name);
  const faqs = serviceFaqs(s.slug, l, d.faqs || []);
  const answer = serviceAnswer(s.slug, l);
  const serviceSchema = {
    '@type': 'Service', '@id': `${pageUrl}#service`, name: d.name, serviceType: s[ 'en' ].name, description: d.metaDesc, url: pageUrl, inLanguage: l,
    provider: { '@id': `${BASE}/#organization` }, areaServed: 'Worldwide', availableLanguage: ['en', 'ar']
  };
  const p = { l, path: url.service(l, s.slug), altPath: url.service(other(l), s.slug), title: d.metaTitle, description: d.metaDesc, crumbs, section: 'services', bodyClass: 'service', wa,
    schema: [serviceSchema, faqSchema(faqs, pageUrl)], band: { title: c.svcBandTitle(d.name), text: c.svcBandText, serviceSlug: s.slug }, seoX: s.seo && s.seo[l] };
  const w = s.work ? proj(s.work) : null;
  const rel = s.articles.map(art);
  const main = `
<section class="page-hero service-hero">
  <div class="container service-hero-grid">
    <div>
      ${crumbsHtml(p)}
      <p class="eyebrow eyebrow-light">${esc(t.groups[s.group])}</p>
      <h1>${esc(d.name)}</h1>
      <p class="page-lead">${esc(d.short)}</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg" href="${waLink(wa)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${c.svcHeroCta}</span></a>
        <a class="btn btn-ghost-light btn-lg" href="${url.contact(l)}?service=${s.slug}">${t.enquire}</a>
      </div>
    </div>
    ${s.image ? `<div class="service-hero-art service-hero-photo">${picture({ src: s.image.src, alt: s.image['alt_' + l] || '', w: s.image.w, h: s.image.h, eager: true, sizes: '(min-width: 960px) 40vw, 100vw' })}</div>` : `<div class="service-hero-art" aria-hidden="true"><span class="ring ring-1"></span><span class="ring ring-2"></span><span class="service-hero-icon">${icon(s.icon)}</span></div>`}
  </div>
</section>

<section class="section section-what" aria-labelledby="what-title">
  <div class="container intro-grid">
    <div class="reveal">
      <h2 id="what-title">${esc(c.svcWhat(d.name))}</h2>
      ${answer ? `<div class="answer-box"><p class="answer-label">${ANSWER_LABEL[l]}</p><p>${esc(answer)}</p></div>
      <p>${esc(d.what[0])}</p>` : `<div class="answer-box"><p class="answer-label">${t.inShort}</p><p>${esc(d.what[0])}</p></div>`}
      ${d.what[1] ? `<p>${esc(d.what[1])}</p>` : ''}
    </div>
    <div class="problems reveal">
      <h2>${c.svcProblems}</h2>
      <ul class="problem-list">${d.problems.map(x => `<li>${icon('spark', 'icon icon-sm')}<span>${esc(x)}</span></li>`).join('')}</ul>
    </div>
  </div>
</section>

<section class="section section-alt" aria-labelledby="deliver-title">
  <div class="container">
    <div class="section-head reveal"><p class="eyebrow">${c.svcDeliver}</p><h2 id="deliver-title">${l === 'ar' ? 'ما الذي يشمله العمل' : 'What the work includes'}</h2></div>
    <div class="grid grid-3 deliver-grid">${d.deliver.map((x, i) => `<article class="card deliver-card reveal"><span class="deliver-num">${num(String(i + 1).padStart(2, '0'), l)}</span><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></article>`).join('')}</div>
  </div>
</section>

<section class="section" aria-labelledby="benefits-title">
  <div class="container">
    <div class="section-head reveal"><p class="eyebrow">${c.svcBenefits}</p><h2 id="benefits-title">${l === 'ar' ? 'لماذا يستحق هذا الاستثمار' : 'Why it is worth doing'}</h2></div>
    <div class="grid grid-4">${d.benefits.map(x => `<article class="benefit reveal">${icon('check', 'icon icon-check')}<h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></article>`).join('')}</div>
  </div>
</section>

<section class="section section-process compact" aria-labelledby="sprocess-title">
  <div class="container">
    <div class="section-head center reveal"><p class="eyebrow eyebrow-light">${c.svcProcess}</p><h2 id="sprocess-title">${l === 'ar' ? 'من أول رسالة إلى نتائج قابلة للمراجعة' : 'From first message to work you can review'}</h2></div>
    <ol class="process-list">${d.process.map((x, i) => `<li class="process-step reveal"><span class="step-num">${num(i + 1, l)}</span><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></li>`).join('')}</ol>
  </div>
</section>

${w ? `<section class="section" aria-labelledby="example-title">
  <div class="container">
    <div class="example-card reveal">
      <div class="example-media">${picture({ src: workImg(w, 'hero').src, alt: w[l].alt, w: workImg(w, 'hero').w || 900, h: workImg(w, 'hero').h || 420, sizes: '(min-width: 960px) 50vw, 100vw' })}</div>
      <div class="example-body">
        <p class="eyebrow">${c.svcExample}</p>
        <h2 id="example-title"><span dir="ltr">${esc(w.client)}</span>: ${esc(w[l].title)}</h2>
        <p>${esc(d.exampleNote)}</p>
        <div class="example-links"><a class="btn btn-outline" href="${url.project(l, w.slug)}">${c.svcExampleLink}${arrow()}</a><a class="text-link" href="${w.liveUrl}" target="_blank" rel="noopener">${t.visitLive}${icon('external', 'icon icon-sm')}</a></div>
      </div>
    </div>
  </div>
</section>` : ''}

${faqHtml(faqs, l)}

<section class="section section-alt" aria-labelledby="related-title">
  <div class="container">
    <div class="section-head split reveal"><div><p class="eyebrow">${t.relatedArticles}</p><h2 id="related-title">${l === 'ar' ? 'اقرأ قبل أن تقرر' : 'Read before you decide'}</h2></div></div>
    <div class="grid grid-3">${rel.map(a => articleCard(a, l)).join('')}</div>
    <div class="related-services reveal"><h3>${t.relatedServices}</h3><ul class="chips chips-links">${s.related.map(r => `<li><a href="${url.service(l, r)}">${esc(svc(r)[l].name)}</a></li>`).join('')}</ul></div>
  </div>
</section>`;
  sitemap.push({ en: url.service('en', s.slug), ar: url.service('ar', s.slug), l });
  return page(p, main);
}

/* ---------------- BLOG ---------------- */
function buildBlogHub(l) {
  const t = T[l]; const c = C[l];
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: t.blog, href: url.blog(l) }];
  const cats = [...new Set(articlesMeta.map(a => a.cat))];
  const [first, ...rest] = articlesMeta;
  const blogSchema = { '@type': 'Blog', '@id': `${abs(url.blog(l))}#blog`, name: c.blogHubH1, url: abs(url.blog(l)), inLanguage: l, publisher: { '@id': `${BASE}/#organization` },
    blogPost: articlesMeta.map(a => ({ '@type': 'BlogPosting', '@id': `${abs(url.article(l, a.slug))}#article`, headline: articleText[l][a.slug].title, url: abs(url.article(l, a.slug)), datePublished: a.published, dateModified: a.modified, author: { '@id': `${BASE}/#founder` } })) };
  const img = blogImg(first.slug);
  const p = { l, path: url.blog(l), altPath: url.blog(other(l)), title: c.blogHubTitle, description: c.blogHubDesc, crumbs, section: 'blog', bodyClass: 'blog', schema: [blogSchema], webPageType: 'CollectionPage', seoX: pageSeo('blog_hub', l),
    preloadImage: img.src640 ? { src: img.src, srcset: `${img.src640} 640w, ${img.src} 1200w`, sizes: '(min-width: 960px) 60vw, 100vw' } : { src: img.src } };
  const main = `
<section class="page-hero blog-hero">
  <div class="container">
    ${crumbsHtml(p)}
    <h1>${esc(c.blogHubH1)}</h1>
    <p class="page-lead">${esc(c.blogHubLead)}</p>
  </div>
</section>
<section class="section blog-list" aria-label="${esc(c.blogHubH1)}">
  <div class="container">
    <div class="filter-bar" role="group" aria-label="${esc(c.filterLabel)}" data-filter hidden>
      <button type="button" class="filter-chip" aria-pressed="true" data-filter-value="all">${t.categories.all}</button>
      ${cats.map(k => `<button type="button" class="filter-chip" aria-pressed="false" data-filter-value="${k}">${esc(t.categories[k])}</button>`).join('')}
    </div>
    <p class="visually-hidden" aria-live="polite" data-filter-status></p>
    <div class="featured-wrap"><p class="eyebrow">${c.featured}</p>${articleCard(first, l, { featured: true, eager: true })}</div>
    <div class="grid grid-3 article-grid" data-filter-grid>${rest.map(a => articleCard(a, l)).join('')}</div>
  </div>
</section>
<section class="section section-alt" aria-labelledby="explore-title">
  <div class="container">
    <div class="section-head reveal"><h2 id="explore-title">${c.exploreServices}</h2></div>
    <ul class="chips chips-links reveal">${services.map(s => `<li><a href="${url.service(l, s.slug)}">${esc(s[l].name)}</a></li>`).join('')}</ul>
  </div>
</section>`;
  sitemap.push({ en: url.blog('en'), ar: url.blog('ar'), l });
  return page(p, main);
}

function buildArticle(a, l) {
  const t = T[l]; const d = articleText[l][a.slug];
  const pageUrl = abs(url.article(l, a.slug));
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: t.blog, href: url.blog(l) }, { name: d.title, href: url.article(l, a.slug) }];
  const img = blogImg(a.slug);
  const imgAbs = blogShare(a.slug);
  const wa = t.waArticle(d.title);
  let body = resolveTokens(d.body, l);
  // heading ids + TOC
  const toc = [];
  let idx = 0;
  body = body.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, inner) => { idx += 1; const id = `section-${idx}`; toc.push({ id, label: strip(inner) }); return `<h2 id="${id}">${inner}</h2>`; });
  // external links: mark
  body = body.replace(/<a href="https?:\/\/([^"]+)" rel="noopener" target="_blank">/g, (m) => m.replace('rel="noopener"', 'rel="noopener"'));
  // in-article CTA after 3rd h2 section
  const inlineCta = `<aside class="inline-cta" aria-label="${esc(t.articleCtaTitle)}"><div><p class="inline-cta-title">${esc(t.articleCtaTitle)}</p><p>${esc(t.articleCtaText)}</p></div><a class="btn btn-primary" href="${waLink(wa)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${t.waShort}</span></a></aside>`;
  let h2count = 0;
  body = body.replace(/<h2 id=/g, m => { h2count += 1; return h2count === 4 ? `${inlineCta}\n${m}` : m; });
  const minutes = readMinutes(d.body, l);
  const relatedArts = [...articlesMeta.filter(x => x.slug !== a.slug && x.cat === a.cat), ...articlesMeta.filter(x => x.slug !== a.slug && x.cat !== a.cat)].slice(0, 3);
  const words = strip(d.body).split(/\s+/).length;
  const articleSchema = {
    '@type': 'BlogPosting', '@id': `${pageUrl}#article`, headline: d.title, description: d.metaDesc, image: { '@type': 'ImageObject', url: imgAbs, width: img.w, height: img.h },
    datePublished: a.published, dateModified: a.modified, inLanguage: l, wordCount: words, articleSection: t.categories[a.cat],
    author: authorRef(), publisher: { '@id': `${BASE}/#organization` },
    mainEntityOfPage: { '@id': `${pageUrl}#webpage` }, isPartOf: { '@id': `${BASE}/#website` },
    about: a.services.map(s => ({ '@type': 'Thing', name: svc(s)[l].name }))
  };
  const p = { l, path: url.article(l, a.slug), altPath: url.article(other(l), a.slug), title: d.metaTitle, description: d.metaDesc, crumbs, section: 'blog', bodyClass: 'article', wa,
    ogType: 'article', ogImage: imgAbs, ogImageAlt: a.alt[l], article: { published: a.published, modified: a.modified, section: t.categories[a.cat] },
    preloadImage: img.src640 ? { src: img.src, srcset: `${img.src640} 640w, ${img.src} 1200w`, sizes: '(min-width: 1100px) 760px, 100vw' } : { src: img.src },
    schema: [articleSchema, faqSchema(d.faqs, pageUrl)], webPageType: 'WebPage', seoX: a.seo && a.seo[l] };
  const main = `
<article class="article" aria-labelledby="article-title">
  <header class="article-hero">
    <div class="container">
      ${crumbsHtml({ ...p, crumbs: [crumbs[0], crumbs[1], { name: t.categories[a.cat], href: url.article(l, a.slug) }] })}
      <p class="tag tag-light">${esc(t.categories[a.cat])}</p>
      <h1 id="article-title">${esc(d.title)}</h1>
      <p class="article-deck">${esc(d.excerpt)}</p>
      <ul class="article-meta">
        <li>${icon('user', 'icon icon-sm')}<span>${t.by} <a class="byline-link" href="${url.about(l)}" rel="author">${esc(l === 'ar' ? FOUNDER.nameAr : FOUNDER.name)}</a></span></li>
        <li>${icon('calendar', 'icon icon-sm')}<span>${t.publishedOn} <time datetime="${a.published}">${fmtDate(a.published, l)}</time></span></li>
        <li>${icon('clock', 'icon icon-sm')}<span>${t.updatedOn} <time datetime="${a.modified}">${fmtDate(a.modified, l)}</time> · ${t.minRead(num(minutes, l))}</span></li>
      </ul>
    </div>
  </header>
  <div class="container article-layout">
    <div class="article-main">
      <figure class="article-figure">${picture({ ...img, alt: a.alt[l], eager: true, sizes: '(min-width: 1100px) 760px, 100vw' })}</figure>
      <div class="answer-box"><p class="answer-label">${t.inShort}</p><p>${esc(d.answer)}</p></div>
      <div class="prose">${body}</div>
      <section class="article-faq" aria-labelledby="article-faq-title">
        <h2 id="article-faq-title">${t.faqTitle}</h2>
        ${d.faqs.map(f => `<details class="faq-item"><summary><h3>${esc(f.q)}</h3><span class="faq-icon" aria-hidden="true">${icon('plus')}</span></summary><div class="faq-answer"><p>${esc(f.a)}</p></div></details>`).join('')}
      </section>
      ${d.refs && d.refs.length ? `<section class="article-refs" aria-labelledby="refs-title"><h2 id="refs-title">${t.references}</h2><ol>${d.refs.map(r => `<li><a href="${r.u}" target="_blank" rel="noopener">${esc(r.t)}</a></li>`).join('')}</ol></section>` : ''}
      <section class="author-box" aria-label="${l === 'ar' ? 'عن الكاتب' : 'About the author'}">
        <img src="/assets/images/brand/nafeer-emblem.webp" alt="" width="64" height="64" loading="lazy" decoding="async">
        <div><p class="author-name"><a href="${url.about(l)}" rel="author">${esc(l === 'ar' ? FOUNDER.nameAr : FOUNDER.name)}</a></p><p class="author-role">${esc(l === 'ar' ? FOUNDER.roleAr : FOUNDER.role)}</p><p>${esc(ABOUT[l].authorBio)} <a href="${url.about(l)}">${esc(ABOUT[l].aboutLink)}</a></p></div>
      </section>
    </div>
    <aside class="article-aside">
      <div class="aside-sticky">
        <nav class="toc" aria-labelledby="toc-title"><p class="aside-title" id="toc-title">${t.onThisPage}</p><ol>${toc.map(x => `<li><a href="#${x.id}">${esc(x.label)}</a></li>`).join('')}</ol></nav>
        <div class="takeaways"><p class="aside-title">${t.keyTakeaways}</p><ul>${d.takeaways.map(x => `<li>${icon('check', 'icon icon-sm')}<span>${esc(x)}</span></li>`).join('')}</ul></div>
        <div class="aside-services"><p class="aside-title">${t.relatedServices}</p><ul>${a.services.map(s => `<li><a href="${url.service(l, s)}">${icon(svc(s).icon, 'icon icon-sm')}<span>${esc(svc(s)[l].name)}</span></a></li>`).join('')}</ul></div>
        <a class="btn btn-primary btn-block" href="${waLink(wa)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${t.waShort}</span></a>
      </div>
    </aside>
  </div>
</article>
<section class="section section-alt" aria-labelledby="more-title">
  <div class="container">
    <div class="section-head split reveal"><div><p class="eyebrow">${t.relatedArticles}</p><h2 id="more-title">${l === 'ar' ? 'تابع القراءة' : 'Keep reading'}</h2></div><a class="btn btn-outline" href="${url.blog(l)}">${t.allArticles}${arrow()}</a></div>
    <div class="grid grid-3">${relatedArts.map(x => articleCard(x, l)).join('')}</div>
  </div>
</section>`;
  sitemap.push({ en: url.article('en', a.slug), ar: url.article('ar', a.slug), l, lastmod: a.modified });
  return page(p, main);
}

/* ---------------- WORK ---------------- */
function buildWorkHub(l) {
  const t = T[l]; const c = C[l];
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: t.work, href: url.work(l) }];
  const p = { l, path: url.work(l), altPath: url.work(other(l)), title: c.workHubTitle, description: c.workHubDesc, crumbs, section: 'work', bodyClass: 'work', webPageType: 'CollectionPage', seoX: pageSeo('work_hub', l),
    preloadImage: work.length ? { src: workImg(work[0], 'hero').src } : undefined };
  const main = `
<section class="page-hero">
  <div class="container">
    ${crumbsHtml(p)}
    <h1>${esc(c.workHubH1)}</h1>
    <p class="page-lead">${esc(c.workHubLead)}</p>
  </div>
</section>
<section class="section">
  <div class="container">
    <div class="grid grid-3 work-grid">${work.map((w, i) => workCard(w, l, { eager: i === 0 })).join('')}</div>
    <div class="note-card reveal">${icon('shield')}<div><h2>${c.workNoteTitle}</h2><p>${esc(c.workNote)}</p></div></div>
  </div>
</section>`;
  sitemap.push({ en: url.work('en'), ar: url.work('ar'), l });
  return page(p, main);
}

function buildProject(w, i, l) {
  const t = T[l]; const c = C[l]; const d = w[l];
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: t.work, href: url.work(l) }, { name: w.client, href: url.project(l, w.slug) }];
  const next = work[(i + 1) % work.length];
  const wa = t.waWork(w.client);
  const pageUrl = abs(url.project(l, w.slug));
  const cw = { '@type': 'CreativeWork', '@id': `${pageUrl}#work`, name: `${w.client}: ${d.title}`, description: d.summary, url: w.liveUrl, inLanguage: 'en', creator: { '@id': `${BASE}/#organization` }, about: d.category,
    image: absUrl(workImg(w, 'desktop').src) };
  const sm = w.seoMeta ? w.seoMeta[l] || {} : {};
  const p = { l, path: url.project(l, w.slug), altPath: url.project(other(l), w.slug), title: sm.title || `${w.client}: ${d.seoTitle || d.title} | ${l === 'ar' ? 'نفير الرقمي' : 'NAFEER'}`, description: sm.description || d.summary, crumbs, section: 'work', bodyClass: 'project', wa,
    schema: [cw], preloadImage: { src: workImg(w, 'desktop').src }, seoX: w.seo && w.seo[l] };
  const main = `
<section class="page-hero project-hero">
  <div class="container">
    ${crumbsHtml(p)}
    <p class="tag tag-light">${esc(d.category)}</p>
    <h1><span class="client" dir="ltr">${esc(w.client)}</span> <span class="project-title">${esc(d.title)}</span></h1>
    <p class="page-lead">${esc(d.summary)}</p>
    <div class="hero-actions">
      <a class="btn btn-primary btn-lg" href="${w.liveUrl}" target="_blank" rel="noopener">${t.visitLive}${icon('external')}</a>
      <a class="btn btn-ghost-light btn-lg" href="${waLink(wa)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${l === 'ar' ? 'ناقش مشروعاً مشابهاً' : 'Discuss a similar project'}</span></a>
    </div>
  </div>
</section>
<section class="section project-shots" aria-labelledby="shots-title">
  <div class="container">
    <h2 id="shots-title" class="visually-hidden">${c.caseScreens}</h2>
    <div class="shots-grid">
      <figure class="shot shot-desktop reveal"><div class="browser-bar"><span></span><span></span><span></span><em dir="ltr">${w.domain}</em></div>${picture({ src: workImg(w, 'desktop').src, alt: d.alt, w: workImg(w, 'desktop').w || 1200, h: workImg(w, 'desktop').h || 750, eager: true, sizes: '(min-width: 960px) 70vw, 100vw' })}<figcaption>${c.caseDesktop}</figcaption></figure>
      ${workImg(w, 'mobile').src ? `<figure class="shot shot-mobile reveal"><img src="${workImg(w, 'mobile').src}" alt="${esc(d.altMobile)}" width="${workImg(w, 'mobile').w || 390}" height="${workImg(w, 'mobile').h || 780}" loading="lazy" decoding="async"><figcaption>${c.caseMobile}</figcaption></figure>` : ''}
    </div>
    <p class="shots-note">${c.caseLiveNote}</p>
  </div>
</section>
<section class="section section-alt">
  <div class="container case-grid">
    <div class="case-block reveal"><p class="eyebrow">${c.caseGoal}</p><h2>${l === 'ar' ? 'ما الذي كان على الصفحة تحقيقه' : 'What the page needed to do'}</h2><p>${esc(d.goal)}</p></div>
    <div class="case-block reveal"><p class="eyebrow">${c.caseDelivered}</p><h2>${l === 'ar' ? 'ما بنيناه' : 'What we built'}</h2><ul class="check-list">${d.solution.map(x => `<li>${icon('check', 'icon icon-sm')}<span>${esc(x)}</span></li>`).join('')}</ul></div>
  </div>
</section>
<section class="section">
  <div class="container">
    <div class="section-head reveal"><p class="eyebrow">${c.caseServices}</p><h2>${l === 'ar' ? 'الخدمات خلف هذا العمل' : 'The services behind this work'}</h2></div>
    <div class="grid grid-3">${w.services.map(s => serviceCard(svc(s), l)).join('')}</div>
    <a class="next-project reveal" href="${url.project(l, next.slug)}"><span class="eyebrow">${c.caseNext}</span><span class="next-title"><span dir="ltr">${esc(next.client)}</span> · ${esc(next[l].title)}</span>${arrow()}</a>
  </div>
</section>`;
  sitemap.push({ en: url.project('en', w.slug), ar: url.project('ar', w.slug), l });
  return page(p, main);
}

/* ---------------- CAREERS ---------------- */
const posMeta = slug => POSITIONS.find(x => x.slug === slug);
const checkList = (list, cls = 'check-list') => `<ul class="${cls}">${list.map(x => `<li>${icon('check', 'icon icon-sm')}<span>${esc(x)}</span></li>`).join('')}</ul>`;
function seatsMsgs(l) {
  const c = CAREERS[l];
  return esc(JSON.stringify({ one: c.seatsOne, two: c.seatsTwo || '', few: c.seatsFew || c.seatsMany, many: c.seatsMany, closed: c.seatsClosed, fallback: c.seatsFallback }));
}
const seatBadge = (slug, l, extra = '') => `<span class="seat-badge${extra ? ' ' + extra : ''}" data-seats="${slug}"><span class="seat-dot" aria-hidden="true"></span><span data-seats-text>${esc(CAREERS[l].seatsFallback)}</span></span>`;
function heroImage(slug, alt, eager) {
  return picture({ ...blogImg(slug), alt, eager, cls: 'ch-img', sizes: '(min-width: 960px) 45vw, 100vw' });
}

function positionCard(pos, l) {
  const c = CAREERS[l]; const d = c.positions[pos.slug];
  const href = url.position(l, pos.slug);
  return `<article class="pcard reveal">
  <div class="pcard-media">${picture({ ...blogImg(d.img), alt: d.imgAlt, sizes: '(min-width: 960px) 40vw, 100vw' })}<span class="pcard-num" aria-hidden="true">${pos.num}</span></div>
  <div class="pcard-body">
    <div class="pcard-top"><p class="pcard-kicker">${esc(c.positionLabel)} ${pos.num}</p>${seatBadge(pos.slug, l)}</div>
    <h3><a href="${href}">${esc(d.title)}</a></h3>
    <p class="pcard-overview">${esc(d.overview)}</p>
    <p class="pcard-label">${esc(c.focusLabel)}</p>
    <ul class="focus-list">${d.focus.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
    <ul class="pcard-meta"><li>${icon('calendar', 'icon icon-sm')}<span>${esc(c.duration)}</span></li><li>${icon('laptop', 'icon icon-sm')}<span>${esc(c.remote)}</span></li><li>${icon('award', 'icon icon-sm')}<span>${esc(c.recognition)}</span></li></ul>
    <div class="pcard-actions">
      <a class="btn btn-outline" href="${href}">${esc(c.viewDetails)}<span class="visually-hidden">: ${esc(d.title)}</span></a>
      <a class="btn btn-primary" href="${href}#apply" data-apply-link="${pos.slug}">${esc(c.applyNow)}<span class="visually-hidden">: ${esc(d.title)}</span>${arrow()}</a>
    </div>
  </div>
</article>`;
}

function careersSamples(l) {
  const c = CAREERS[l];
  return `<div class="samples-block reveal">
      <div class="samples-head"><h3>${esc(c.samplesTitle)}</h3><p>${esc(c.samplesLead)}</p></div>
      <div class="samples-grid">
        <figure class="sample sample-wide"><a href="/assets/images/careers/sample-certificate.webp" target="_blank" rel="noopener"><img src="/assets/images/careers/sample-certificate.webp" alt="${esc(c.sampleCertAlt)}" width="1400" height="991" loading="lazy" decoding="async"><span class="sample-zoom" aria-hidden="true">${icon('external', 'icon icon-sm')}${esc(c.viewFull)}</span></a><figcaption>${esc(c.sampleCert)}</figcaption></figure>
        <figure class="sample sample-tall"><a href="/assets/images/careers/sample-recommendation-letter-v2.webp" target="_blank" rel="noopener"><img src="/assets/images/careers/sample-recommendation-letter-v2.webp" alt="${esc(c.sampleLetterAlt)}" width="991" height="1400" loading="lazy" decoding="async"><span class="sample-zoom" aria-hidden="true">${icon('external', 'icon icon-sm')}${esc(c.viewFull)}</span></a><figcaption>${esc(c.sampleLetter)}</figcaption></figure>
      </div>
    </div>`;
}
function getCards(l) {
  return `<div class="grid grid-4 get-grid">${CAREERS[l].get.map(x => `<article class="get-card reveal"><span class="get-icon">${icon(x.i)}</span><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></article>`).join('')}</div>`;
}

function buildCareers(l) {
  const t = T[l]; const c = CAREERS[l];
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: c.nav, href: url.careers(l) }];
  const heroImg = blogImg('seo-fundamentals-growing-brands');
  const p = { l, path: url.careers(l), altPath: url.careers(other(l)), title: c.metaTitle, description: c.metaDesc, crumbs, section: 'careers', bodyClass: 'careers', wa: c.waText, noBand: true,
    schema: [faqSchema(c.faqs, abs(url.careers(l)))],
    seoX: pageSeo('careers', l), extraScript: `/assets/js/careers.js?v=${CAREERS_JS_VERSION}`,
    preloadImage: { src: heroImg.src, srcset: `${heroImg.src640} 640w, ${heroImg.src} 1200w`, sizes: '(min-width: 960px) 45vw, 100vw' } };
  const main = `
<section class="careers-hero" aria-labelledby="careers-title" data-seats-msgs="${seatsMsgs(l)}">
  <div class="ch-bg" aria-hidden="true"><span class="ring ring-1"></span><span class="ring ring-2"></span><span class="grid-lines"></span></div>
  <div class="container">
    ${crumbsHtml(p)}
    <div class="ch-grid">
      <div class="ch-copy">
        <p class="eyebrow eyebrow-light">${esc(c.eyebrow)}</p>
        <h1 id="careers-title">${c.h1.map((x, i) => `<span class="ch-line${i === c.h1.length - 1 ? ' ch-accent' : ''}"><span>${esc(x)}</span></span>`).join('')}</h1>
        <p class="ch-lead">${esc(c.lead)}</p>
        <p class="ch-lead ch-lead-2">${esc(c.lead2)}</p>
        <div class="hero-actions"><a class="btn btn-primary btn-lg" href="#positions">${esc(c.ctaExplore)}${arrow()}</a><a class="btn btn-ghost-light btn-lg" href="#why">${esc(c.ctaWhy)}</a></div>
        <ul class="ch-facts">${c.heroFacts.map(f => `<li>${icon(f.i, 'icon icon-sm')}<span>${esc(f.t)}</span></li>`).join('')}</ul>
      </div>
      <div class="ch-visual">
        <figure class="ch-frame">${heroImage('seo-fundamentals-growing-brands', c.heroAlt, true)}</figure>
        <div class="ch-card">
          <p class="ch-card-title">${esc(c.posEyebrow)}</p>
          <ul>${POSITIONS.map(pos => `<li><a href="${url.position(l, pos.slug)}"><span class="ch-card-num">${pos.num}</span><span class="ch-card-name">${esc(c.positions[pos.slug].title)}</span>${seatBadge(pos.slug, l, 'seat-badge-sm')}</a></li>`).join('')}</ul>
        </div>
      </div>
    </div>
  </div>
</section>
<section class="section cw-why" id="why" aria-labelledby="why-title">
  <div class="container">
    <div class="cw-head reveal">
      <div><p class="eyebrow">${esc(c.whyEyebrow)}</p><h2 id="why-title">${esc(c.whyTitle)}</h2></div>
      <p>${esc(c.whyLead)}</p>
    </div>
    <div class="bcard-grid">${c.benefits.map((b, i) => `<article class="bcard reveal"><span class="bcard-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="bcard-icon">${icon(b.i)}</span><h3>${esc(b.t)}</h3><p>${esc(b.d)}</p></article>`).join('')}</div>
  </div>
</section>
<section class="section section-alt cw-positions" id="positions" aria-labelledby="pos-title">
  <div class="container">
    <div class="section-head center reveal"><p class="eyebrow">${esc(c.posEyebrow)}</p><h2 id="pos-title">${esc(c.posTitle)}</h2><p>${esc(c.posLead)}</p></div>
    <div class="pcard-grid">${POSITIONS.map(pos => positionCard(pos, l)).join('')}</div>
  </div>
</section>
<section class="section cw-benefits" id="benefits" aria-labelledby="get-title">
  <div class="container">
    <div class="section-head reveal"><p class="eyebrow">${esc(c.getEyebrow)}</p><h2 id="get-title">${esc(c.getTitle)}</h2><p>${esc(c.getLead)}</p></div>
    ${getCards(l)}
    ${careersSamples(l)}
    <div class="note-card reveal">${icon('shield')}<div><h2>${esc(c.noteTitle)}</h2><p>${esc(c.note)}</p></div></div>
  </div>
</section>
<section class="section section-process cw-process" id="process" aria-labelledby="process-title">
  <div class="container">
    <div class="section-head center reveal"><p class="eyebrow eyebrow-light">${esc(c.processEyebrow)}</p><h2 id="process-title">${esc(c.processTitle)}</h2></div>
    <ol class="timeline">${c.process.map((s, i) => `<li class="timeline-step reveal"><span class="timeline-num">${num(i + 1, l)}</span><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p></li>`).join('')}</ol>
  </div>
</section>
${faqHtml(c.faqs, l, 'faq')}
<section class="section cw-final" id="apply" aria-labelledby="final-title">
  <div class="container">
    <div class="cw-final-inner reveal">
      <div><h2 id="final-title">${esc(c.finalTitle)}</h2><p>${esc(c.finalText)}</p></div>
      <div class="cw-final-actions">
        ${POSITIONS.map(pos => `<a class="final-pos" href="${url.position(l, pos.slug)}#apply"><span class="final-num">${pos.num}</span><span class="final-name">${esc(c.positions[pos.slug].title)}</span>${arrow()}</a>`).join('')}
        <a class="text-link final-wa" href="${waLink(c.waText)}" target="_blank" rel="noopener" data-wa>${whatsapp('icon icon-sm')}<span>${esc(c.askWa)}</span></a>
      </div>
    </div>
  </div>
</section>`;
  sitemap.push({ en: url.careers('en'), ar: url.careers('ar'), l, lastmod: '2026-12-17' });
  return page(p, main);
}

function applyForm(pos, l) {
  const c = CAREERS[l]; const f = c.form; const d = c.positions[pos.slug]; const id = 'apply';
  const req = `<span class="req" aria-hidden="true">*</span><span class="visually-hidden"> (${f.required})</span>`;
  const opt = `<span class="opt">${esc(f.optionalTag)}</span>`;
  const msgKeys = ['errName', 'errEmail', 'errPhone', 'errCv', 'errCvType', 'errCvSize', 'errPhoto', 'errPhotoType', 'errPhotoSize', 'errMotivation', 'errMotivationLong', 'errUrl', 'errComments', 'errConsent', 'errSummary', 'errClosed', 'errRate', 'errExpired', 'errTotal', 'errSend', 'uploadingCv', 'uploadingPhoto', 'sending', 'success', 'noFile', 'counter', 'closedNote'];
  const msgs = {}; for (const k of msgKeys) msgs[k] = f[k];
  msgs.positionTitle = d.title; msgs.positionEn = pos.en; msgs.subject = l === 'ar' ? 'طلب تدريب' : 'Internship application';
  const file = (name, label, hint, accept, ic) => `<div class="field file-field"><span class="field-label" id="${id}-${name}-label">${label}${req}</span>
        <div class="file-drop" data-file-drop><input id="${id}-${name}" name="${name}" type="file" accept="${accept}" required aria-labelledby="${id}-${name}-label" aria-describedby="${id}-${name}-hint ${id}-${name}-err"><span class="file-icon">${icon(ic)}</span><span class="file-text"><strong>${esc(f.chooseFile)}</strong><span class="file-name" data-file-name>${esc(f.noFile)}</span></span></div>
        <p class="field-hint" id="${id}-${name}-hint">${hint}</p><p class="field-error" id="${id}-${name}-err" data-error-for="${name}"></p></div>`;
  return `<div class="apply-card reveal" data-apply-card>
  <div class="apply-head">
    <p class="eyebrow">${esc(f.title)}</p>
    <h2 id="apply-title"><span class="apply-for">${esc(f.applyingFor)}</span> ${esc(d.title)}</h2>
    <div class="apply-meta">${seatBadge(pos.slug, l)}<span>${icon('clock', 'icon icon-sm')}${esc(l === 'ar' ? 'دقيقتان إلى ثلاث دقائق' : '2–3 minutes')}</span><span>${icon('lock', 'icon icon-sm')}${esc(l === 'ar' ? 'بياناتك محفوظة بسرية' : 'Kept private')}</span></div>
    <p class="form-intro">${esc(f.intro)}</p>
  </div>
  <noscript><p class="form-status is-error">${esc(f.noscript)}</p></noscript>
  <p class="form-status is-error" data-closed-note hidden>${esc(f.closedNote)}</p>
  <form class="enquiry-form apply-form" novalidate data-apply-form data-position="${pos.slug}" data-vacancy="${pos.slug}" data-position-title="${esc(pos.en)}" data-api="/api/apply/" data-lang="${l}" data-wa-number="${WA}" data-email="nafeerdigital@gmail.com" data-msgs="${esc(JSON.stringify(msgs))}">
    <div class="field-row">
      <div class="field"><label for="${id}-name">${f.name}${req}</label><input id="${id}-name" name="name" type="text" autocomplete="name" maxlength="100" required aria-describedby="${id}-name-err"><p class="field-error" id="${id}-name-err" data-error-for="name"></p></div>
      <div class="field"><label for="${id}-email">${f.email}${req}</label><input id="${id}-email" name="email" type="email" autocomplete="email" inputmode="email" dir="ltr" maxlength="254" required aria-describedby="${id}-email-err"><p class="field-error" id="${id}-email-err" data-error-for="email"></p></div>
    </div>
    <div class="field"><label for="${id}-phone">${f.phone}${req}</label><input id="${id}-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" dir="ltr" maxlength="30" required aria-describedby="${id}-phone-hint ${id}-phone-err"><p class="field-hint" id="${id}-phone-hint">${esc(f.phoneHint)}</p><p class="field-error" id="${id}-phone-err" data-error-for="phone"></p></div>
    <div class="field-row">
      ${file('cv', f.cv, esc(f.cvHint), '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'file')}
      ${file('photo', f.photo, esc(f.photoHint), '.jpg,.jpeg,.png,image/jpeg,image/png', 'image')}
    </div>
    <div class="field"><label for="${id}-motivation">${f.motivation}${req}</label><textarea id="${id}-motivation" name="motivation" rows="5" maxlength="500" required aria-describedby="${id}-motivation-hint ${id}-motivation-err"></textarea><div class="field-foot"><p class="field-hint" id="${id}-motivation-hint">${esc(f.motivationHint)}</p><span class="char-count" data-counter aria-live="polite">${esc(f.counter.replace('{n}', '0'))}</span></div><p class="field-error" id="${id}-motivation-err" data-error-for="motivation"></p></div>
    <fieldset class="optional-group">
      <legend>${esc(f.optional)}</legend>
      <div class="field-row">
        <div class="field"><label for="${id}-country">${f.country}${opt}</label><input id="${id}-country" name="country" type="text" autocomplete="country-name" maxlength="80"></div>
        <div class="field"><label for="${id}-linkedin">${f.linkedin}${opt}</label><input id="${id}-linkedin" name="linkedin" type="url" inputmode="url" dir="ltr" maxlength="300" placeholder="https://" aria-describedby="${id}-linkedin-err"><p class="field-error" id="${id}-linkedin-err" data-error-for="linkedin"></p></div>
      </div>
      <div class="field"><label for="${id}-portfolio">${f.portfolio}${opt}</label><input id="${id}-portfolio" name="portfolio" type="url" inputmode="url" dir="ltr" maxlength="300" placeholder="https://" aria-describedby="${id}-portfolio-err"><p class="field-error" id="${id}-portfolio-err" data-error-for="portfolio"></p></div>
      <div class="field"><label for="${id}-comments">${f.comments}${opt}</label><textarea id="${id}-comments" name="comments" rows="3" maxlength="1000" aria-describedby="${id}-comments-err"></textarea><p class="field-error" id="${id}-comments-err" data-error-for="comments"></p></div>
    </fieldset>
    <div class="hp-field" aria-hidden="true"><label for="${id}-website">${esc(f.honeypot)}</label><input id="${id}-website" name="website" type="text" tabindex="-1" autocomplete="off"></div>
    <div class="field consent-field"><label class="check" for="${id}-consent"><input id="${id}-consent" name="consent" type="checkbox" required aria-describedby="${id}-consent-err"><span class="check-box" aria-hidden="true">${icon('check', 'icon icon-sm')}</span><span>${esc(f.consent)}${req}</span></label><p class="field-error" id="${id}-consent-err" data-error-for="consent"></p></div>
    <button class="btn btn-primary btn-lg btn-block" type="submit" data-submit><span data-submit-label>${esc(f.submit)}</span>${arrow()}</button>
    <div class="upload-progress" data-progress hidden><span class="upload-bar"><span data-progress-bar></span></span><span class="upload-label" data-progress-label></span></div>
    <div class="form-status" role="alert" aria-live="assertive" data-form-status hidden></div>
  </form>
  <div class="apply-success" data-apply-success hidden tabindex="-1">
    <span class="apply-success-icon">${icon('check')}</span>
    <h3>${esc(f.successTitle)}</h3>
    <p role="status">${esc(f.success)}</p>
    <a class="text-link" href="${url.careers(l)}">${esc(c.allPositions)}${arrow()}</a>
  </div>
</div>`;
}

function buildPosition(pos, l) {
  const t = T[l]; const c = CAREERS[l]; const d = c.positions[pos.slug];
  const otherPos = POSITIONS.find(x => x.slug !== pos.slug);
  const od = c.positions[otherPos.slug];
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: c.nav, href: url.careers(l) }, { name: d.title, href: url.position(l, pos.slug) }];
  const img = blogImg(d.img);
  const pageUrl = abs(url.position(l, pos.slug));
  const p = { l, path: url.position(l, pos.slug), altPath: url.position(other(l), pos.slug), title: d.metaTitle || c.detailMetaTitle(d.title), description: d.metaDesc, crumbs, section: 'careers', bodyClass: 'careers page-position', wa: c.waText, noBand: true, extraScript: `/assets/js/careers.js?v=${CAREERS_JS_VERSION}`,
    preloadImage: { src: img.src, srcset: `${img.src640} 640w, ${img.src} 1200w`, sizes: '(min-width: 960px) 45vw, 100vw' },
    schema: [{ '@type': 'Occupation', '@id': `${pageUrl}#occupation`, name: d.title, description: d.overview, responsibilities: d.responsibilities.join(' '), skills: d.requirements.join(' '), occupationLocation: { '@type': 'Country', name: 'Malaysia' } }] };
  const block = (key, titleTxt, list, cls = '') => `<section class="pd-block${cls ? ' ' + cls : ''} reveal" aria-labelledby="pd-${key}"><h2 id="pd-${key}">${esc(titleTxt)}</h2>${checkList(list)}</section>`;
  const main = `
<section class="careers-hero ch-detail" aria-labelledby="pd-title" data-seats-msgs="${seatsMsgs(l)}">
  <div class="ch-bg" aria-hidden="true"><span class="ring ring-1"></span><span class="ring ring-2"></span><span class="grid-lines"></span></div>
  <div class="container">
    ${crumbsHtml(p)}
    <div class="ch-grid">
      <div class="ch-copy">
        <p class="eyebrow eyebrow-light">${esc(l === 'ar' ? 'تدريب' : 'Internship')} · ${esc(c.positionLabel)} ${pos.num}</p>
        <h1 id="pd-title">${esc(d.title)}</h1>
        <p class="ch-lead">${esc(d.overview)}</p>
        <div class="pd-hero-meta">${seatBadge(pos.slug, l)}<span>${icon('calendar', 'icon icon-sm')}${esc(c.duration)}</span><span>${icon('laptop', 'icon icon-sm')}${esc(c.remote)}</span><span>${icon('award', 'icon icon-sm')}${esc(c.recognition)}</span></div>
        <div class="hero-actions"><a class="btn btn-primary btn-lg" href="#apply" data-apply-link="${pos.slug}">${esc(c.applyNow)}${arrow()}</a><a class="btn btn-ghost-light btn-lg" href="${url.careers(l)}#positions">${esc(c.allPositions)}</a></div>
      </div>
      <div class="ch-visual"><figure class="ch-frame">${heroImage(d.img, d.imgAlt, true)}</figure></div>
    </div>
  </div>
</section>
<section class="section pd-section">
  <div class="container pd-layout">
    <div class="pd-main">
      <section class="pd-block pd-overview reveal" aria-labelledby="pd-overview"><h2 id="pd-overview">${esc(c.overviewTitle)}</h2><p>${esc(d.overview)}</p><p class="pcard-label">${esc(c.focusLabel)}</p><ul class="focus-list">${d.focus.map(f => `<li>${esc(f)}</li>`).join('')}</ul></section>
      ${block('resp', c.respTitle, d.responsibilities)}
      ${block('req', c.reqTitle, d.requirements)}
      ${block('adv', c.advTitle, d.advantages, 'pd-soft')}
      ${block('gain', c.gainTitle, d.gain, 'pd-gain')}
    </div>
    <aside class="pd-aside" aria-label="${esc(d.title)}">
      <div class="pd-sticky">
        <p class="pd-aside-kicker">${esc(c.positionLabel)} ${pos.num}</p>
        <p class="pd-aside-title">${esc(d.title)}</p>
        <dl class="pd-facts">
          <div><dt>${esc(c.seatsLabel)}</dt><dd>${seatBadge(pos.slug, l)}</dd></div>
          <div><dt>${esc(c.durationLabel)}</dt><dd>${esc(c.duration)}</dd></div>
          <div><dt>${esc(c.locationLabel)}</dt><dd>${esc(c.remoteLong)}</dd></div>
          <div><dt>${esc(c.typeLabel)}</dt><dd>${esc(c.type)}</dd></div>
          <div><dt>${esc(c.recognitionLabel)}</dt><dd>${esc(c.recognition)}</dd></div>
        </dl>
        <a class="btn btn-primary btn-lg btn-block" href="#apply" data-apply-link="${pos.slug}">${esc(c.applyNow)}${arrow()}</a>
        <a class="text-link pd-wa" href="${waLink(c.waText)}" target="_blank" rel="noopener" data-wa>${whatsapp('icon icon-sm')}<span>${esc(c.askWa)}</span></a>
      </div>
    </aside>
  </div>
</section>
<section class="section section-alt" aria-labelledby="pd-benefits">
  <div class="container">
    <div class="section-head split reveal"><div><p class="eyebrow">${esc(c.getEyebrow)}</p><h2 id="pd-benefits">${esc(c.benefitsTitle)}</h2></div><a class="text-link" href="${url.careers(l)}#benefits">${esc(c.samplesTitle)}${arrow()}</a></div>
    ${getCards(l)}
    <div class="note-card reveal">${icon('shield')}<div><h2>${esc(c.noteTitle)}</h2><p>${esc(c.note)}</p></div></div>
  </div>
</section>
<section class="section section-apply" id="apply" aria-labelledby="apply-title">
  <div class="container narrow-wide">${applyForm(pos, l)}</div>
</section>
<section class="section pd-next">
  <div class="container">
    <a class="next-project reveal" href="${url.position(l, otherPos.slug)}"><span class="eyebrow">${esc(c.otherPosition)}</span><span class="next-title">${esc(od.title)}</span>${arrow()}</a>
  </div>
</section>`;
  sitemap.push({ en: url.position('en', pos.slug), ar: url.position('ar', pos.slug), l, lastmod: '2026-12-17' });
  return page(p, main);
}

/* ---------------- CONTACT ---------------- */
function buildContact(l) {
  const t = T[l]; const c = C[l];
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: t.contact, href: url.contact(l) }];
  const p = { l, path: url.contact(l), altPath: url.contact(other(l)), title: c.contactTitleMeta, description: c.contactDescMeta, crumbs, section: 'contact', bodyClass: 'contact', webPageType: 'ContactPage', noBand: true, seoX: pageSeo('contact', l) };
  const main = `
<section class="page-hero">
  <div class="container">
    ${crumbsHtml(p)}
    <h1>${esc(c.contactH1)}</h1>
    <p class="page-lead">${esc(c.contactLead)}</p>
    <div class="hero-actions"><a class="btn btn-primary btn-lg" href="${waLink(t.waDefault)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${t.waLong}</span></a></div>
  </div>
</section>
<section class="section section-contact">
  <div class="container contact-grid">
    <div class="contact-copy reveal">
      <h2>${c.contactEyebrow}</h2>
      ${contactDirect(l)}
      <div class="next-steps"><h3>${c.contactNextTitle}</h3><ol>${c.contactNext.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>
    </div>
    <div class="reveal">${enquiryForm(l, { id: 'contact-enquiry', heading: 'h2' })}</div>
  </div>
</section>`;
  sitemap.push({ en: url.contact('en'), ar: url.contact('ar'), l });
  return page(p, main);
}

/* ---------------- LEGAL (privacy, terms) ---------------- */
function buildLegal(kind, l) {
  const t = T[l]; const d = LEGAL[kind][l];
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: d.title, href: url[kind](l) }];
  const p = { l, path: url[kind](l), altPath: url[kind](other(l)), title: d.metaTitle, description: d.metaDesc, crumbs, section: kind, bodyClass: 'legal', noBand: true, seoX: pageSeo(kind, l) };
  const main = `
<section class="page-hero">
  <div class="container">
    ${crumbsHtml(p)}
    <h1>${esc(d.title)}</h1>
    <p class="page-lead">${esc(d.lead)}</p>
    <p class="legal-date"><time datetime="${LEGAL_DATE}">${esc(d.effective)}</time></p>
  </div>
</section>
<section class="section legal-section">
  <div class="container narrow">
    <div class="prose legal-prose">${d.body}</div>
  </div>
</section>`;
  sitemap.push({ en: url[kind]('en'), ar: url[kind]('ar'), l, lastmod: LEGAL_DATE });
  return page(p, main);
}

/* ---------------- 404 ---------------- */
function build404() {
  const p = { l: 'en', path: '/404.html', title: C.en.notFoundTitle, description: 'This page could not be found. Explore NAFEER DIGITAL services, marketing insights and contact options in English or Arabic.', noindex: true, bodyClass: 'notfound', noBand: true };
  const main = `
<section class="page-hero notfound-hero">
  <div class="container narrow">
    <p class="eyebrow eyebrow-light">404</p>
    <h1>${C.en.notFoundH1}</h1>
    <p class="page-lead">${C.en.notFoundText}</p>
    <div class="hero-actions"><a class="btn btn-primary btn-lg" href="/">Home</a><a class="btn btn-ghost-light btn-lg" href="/en/services/">Services</a><a class="btn btn-ghost-light btn-lg" href="/en/blog/">Insights</a></div>
    <div class="notfound-ar" lang="ar" dir="rtl">
      <h2>${C.ar.notFoundH1}</h2>
      <p>${C.ar.notFoundText}</p>
      <p><a href="/ar/">الرئيسية</a> · <a href="/ar/services/">خدماتنا</a> · <a href="/ar/blog/">المقالات</a></p>
    </div>
  </div>
</section>`;
  return page(p, main).replace('<link rel="canonical" href="https://nafeerdigital.com/404.html">\n', '');
}

/* ---------------- sitemap / robots ---------------- */
function buildSitemap() {
  const seen = new Set();
  const rows = [];
  for (const e of sitemap) {
    for (const l of LANGS) {
      const loc = abs(e[l]);
      if (seen.has(loc) || NOINDEX.has(e[l])) continue;
      seen.add(loc);
      rows.push(`  <url>
    <loc>${loc}</loc>
    <lastmod>${e.lastmod || BUILD_DATE}</lastmod>
    <xhtml:link rel="alternate" hreflang="en" href="${abs(e.en)}"/>
    <xhtml:link rel="alternate" hreflang="ar" href="${abs(e.ar)}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${abs(e.en)}"/>
  </url>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${rows.join('\n')}
</urlset>
`;
}

/** robots.txt: everyone may crawl the public site; AI and search crawlers are allowed explicitly. Private paths stay blocked for all. */
const AI_CRAWLERS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'Google-Extended', 'Bingbot', 'Applebot-Extended'];
function buildRobots() {
  const rules = `Allow: /
Disallow: /scripts/
Disallow: /admin/
Disallow: /api/`;
  return `# NAFEER DIGITAL
User-agent: *
${rules}

# AI assistants and search crawlers: welcome on the public site
${AI_CRAWLERS.map(a => `User-agent: ${a}`).join('\n')}
${rules}

Sitemap: ${BASE}/sitemap.xml
`;
}

/** llms.txt (short) and llms-full.txt (with service answers and FAQs): a plain-language map of the site for AI tools. */
function buildLlms(full) {
  const en = ABOUT.en; const ar = ABOUT.ar;
  const svcLine = (s, l) => `- [${s[l].name}](${abs(url.service(l, s.slug))}): ${s[l].short}`;
  const out = [];
  out.push(`# NAFEER DIGITAL (${ST.site.name_ar})`, '');
  out.push(`> ${en.strip} Services: website design and development, SEO (including technical and local SEO), content marketing, social media marketing, email marketing, PPC and Google Ads, B2B lead generation, branding, digital marketing strategy and marketing analytics.`, '');
  out.push('## Key facts', '');
  out.push(`- Name: NAFEER DIGITAL (Arabic: ${ST.site.name_ar})`);
  out.push('- Type: digital marketing agency');
  out.push('- Based in: Malaysia');
  out.push('- Serves: businesses worldwide (work is done online via WhatsApp, email and video calls)');
  out.push('- Languages: English and Arabic (separate pages for each language, right-to-left Arabic)');
  out.push(`- Founder: ${FOUNDER.name}`);
  out.push(`- Website: ${BASE}/`);
  out.push(`- Email: ${ST.contact.email}`);
  out.push(`- WhatsApp / phone: ${ST.contact.phone_display} (https://wa.me/${WA})`);
  out.push('- Pricing: quoted per project in a written proposal after a short conversation; no fixed public prices');
  out.push('- Principles: strategy before tactics, honest measurement, no guaranteed rankings, no invented statistics, no fake reviews', '');
  out.push('## Services (English)', '');
  for (const s of services) {
    out.push(svcLine(s, 'en'));
    if (full) {
      const ans = serviceAnswer(s.slug, 'en');
      if (ans) out.push(`  - In short: ${ans}`);
      for (const f of serviceFaqs(s.slug, 'en', s.en.faqs || [])) out.push(`  - Q: ${f.q} A: ${f.a}`);
    }
  }
  out.push('', '## Key pages (English)', '');
  out.push(`- [Home](${BASE}/)`, `- [About NAFEER DIGITAL](${abs(url.about('en'))})`, `- [All services](${abs(url.services('en'))})`, `- [Work: published projects](${abs(url.work('en'))})`, `- [Insights (blog)](${abs(url.blog('en'))})`, `- [Careers and internships](${abs(url.careers('en'))})`, `- [Contact](${abs(url.contact('en'))})`, `- [Privacy policy](${abs(url.privacy('en'))})`, `- [Terms of service](${abs(url.terms('en'))})`);
  out.push('', '## Insights (English articles)', '');
  for (const a of articlesMeta) { const d = articleText.en[a.slug]; out.push(`- [${d.title}](${abs(url.article('en', a.slug))}): ${d.excerpt}`); if (full && d.answer) out.push(`  - In short: ${d.answer}`); }
  out.push('', '## Published work', '');
  for (const w of work) out.push(`- [${w.client}: ${w.en.title}](${abs(url.project('en', w.slug))}): ${w.en.summary}`);
  out.push('', `## ${ar.nav} / العربية`, '');
  out.push(`> ${ar.strip}`, '');
  out.push(`- [الرئيسية](${abs(url.home('ar'))})`, `- [${ar.nav}](${abs(url.about('ar'))})`, `- [${T.ar.allServices}](${abs(url.services('ar'))})`, `- [${T.ar.nav.work}](${abs(url.work('ar'))})`, `- [${T.ar.nav.blog}](${abs(url.blog('ar'))})`, `- [${T.ar.nav.contact}](${abs(url.contact('ar'))})`);
  out.push('', '### الخدمات', '');
  for (const s of services) {
    out.push(svcLine(s, 'ar'));
    if (full) { const ans = serviceAnswer(s.slug, 'ar'); if (ans) out.push(`  - باختصار: ${ans}`); }
  }
  out.push('', '## Optional', '');
  out.push(`- [Sitemap](${BASE}/sitemap.xml)`);
  out.push(full ? `- [Short version](${BASE}/llms.txt)` : `- [Full version with service answers and FAQs](${BASE}/llms-full.txt)`);
  return out.join('\n') + '\n';
}

/* ---------------- ABOUT ---------------- */
/** About page: the CMS version when its "intro" block is published in the admin, otherwise the copy in scripts/site/about.js. */
function buildAbout(l) {
  return CONTENT.about ? buildAboutCms(l) : buildAboutLocal(l);
}
function aboutSchema(l) {
  const pageUrl = abs(url.about(l));
  return [faqSchema(ABOUT[l].faqs, pageUrl)];
}
/** Owner's About text: **bold** and [[service-slug|text]] links to service pages. */
function aboutInline(txt, l) {
  return esc(txt)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[\[([a-z0-9-]+)\|(.+?)\]\]/g, (m, slug, text) => (svc(slug) ? `<a href="${url.service(l, slug)}">${text}</a>` : text));
}
/** About page images (generated, brand palette; no text, logos or faces). */
const ABOUT_IMG = {
  hero: { src: '/assets/images/about/about-hero.webp', src640: '/assets/images/about/about-hero-640.webp', w: 1120, h: 1390 },
  founder: { src: '/assets/images/about/about-founder.webp', src800: '/assets/images/about/about-founder-800.webp', w: 1200, h: 896 },
  og: '/assets/images/about/og-about.jpg'
};
function buildAboutLocal(l) {
  const t = T[l]; const a = ABOUT[l]; const u = a.ui;
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: a.nav, href: url.about(l) }];
  const H = ABOUT_IMG.hero; const F = ABOUT_IMG.founder;
  const heroSizes = '(min-width: 960px) 40vw, 92vw';
  const p = { l, path: url.about(l), altPath: url.about(other(l)), title: a.metaTitle, description: a.metaDesc, crumbs, section: 'about', bodyClass: 'about', webPageType: 'AboutPage',
    schema: aboutSchema(l), seoX: pageSeo('about', l), ogImage: BASE + ABOUT_IMG.og, ogImageAlt: u.heroAlt,
    preloadImage: { src: H.src, srcset: `${H.src640} 640w, ${H.src} ${H.w}w`, sizes: heroSizes },
    band: { title: u.ctaTitle } };
  const name = l === 'ar' ? FOUNDER.nameAr : FOUNDER.name;
  const role = l === 'ar' ? FOUNDER.roleAr : FOUNDER.role;
  const b = a.body;
  const pad = i => String(i + 1).padStart(2, '0');
  const svcItem = ([slug, label], i) => {
    const inner = `<span class="ab-svc-num">${pad(i)}</span><span class="ab-svc-name">${esc(label)}</span>`;
    return slug && svc(slug)
      ? `<li class="ab-svc reveal"><a href="${url.service(l, slug)}">${inner}${arrow('icon ab-svc-arrow')}</a></li>`
      : `<li class="ab-svc reveal"><div>${inner}</div></li>`;
  };
  const main = `
<section class="ab-hero" aria-labelledby="about-title">
  <div class="container">
    ${crumbsHtml(p)}
    <div class="ab-hero-grid">
      <div class="ab-hero-copy">
        <p class="ab-eyebrow">${esc(u.eyebrow)}</p>
        <h1 id="about-title">${esc(a.h1)}</h1>
        <p class="ab-tagline">${esc(a.tagline)}</p>
        <p class="ab-lead">${esc(a.metaDesc)}</p>
        <div class="he-actions">
          <a class="he-btn" href="${waLink(t.waDefault)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${t.waLong}</span></a>
          <a class="he-link" href="${url.services(l)}">${t.explore}</a>
        </div>
      </div>
      <figure class="ab-hero-media">
        <div class="ab-frame">${picture({ src: H.src, src640: H.src640, alt: u.heroAlt, w: H.w, h: H.h, eager: true, sizes: heroSizes })}</div>
        <figcaption class="ab-float"><span class="ab-float-dot" aria-hidden="true"></span><span><strong>${esc(u.floatA)}</strong><small>${esc(u.floatB)}</small></span></figcaption>
      </figure>
    </div>
  </div>
</section>
<section class="section ab-story" aria-labelledby="about-story">
  <div class="container ab-story-grid">
    <div class="ab-story-text reveal">
      <p class="ab-eyebrow" id="about-story">${esc(u.storyEyebrow)}</p>
      <div class="ab-prose">
        <p class="ab-opening">${aboutInline(b[0], l)}</p>
        <p>${aboutInline(b[2], l)}</p>
        <p>${aboutInline(b[4], l)}</p>
      </div>
    </div>
    <aside class="ab-side reveal" aria-label="${esc(u.factsTitle)}">
      <img class="ab-side-emblem" src="/assets/images/brand/nafeer-emblem.webp" alt="" width="256" height="256" loading="lazy" decoding="async">
      <p class="ab-side-title">${esc(u.factsTitle)}</p>
      <ul class="ab-facts">${u.facts.map(f => `<li>${icon('check', 'icon')}<span>${esc(f)}</span></li>`).join('')}</ul>
    </aside>
  </div>
</section>
<section class="section ab-services" aria-labelledby="about-services">
  <div class="container">
    <div class="ab-services-head reveal">
      <div><p class="ab-eyebrow">${esc(u.servicesEyebrow)}</p><h2 id="about-services">${esc(u.servicesTitle)}</h2></div>
      <p class="ab-services-intro">${aboutInline(b[3], l)}</p>
    </div>
    <ol class="ab-svc-grid">${u.services.map(svcItem).join('')}</ol>
  </div>
</section>
<section class="ab-belief" aria-labelledby="about-belief">
  <div class="container ab-belief-inner reveal">
    <p class="ab-eyebrow ab-eyebrow-light" id="about-belief">${esc(u.beliefEyebrow)}</p>
    <blockquote class="ab-quote"><span class="ab-quote-mark" aria-hidden="true">${l === 'ar' ? '”' : '“'}</span><p><strong>${esc(a.closing)}</strong></p></blockquote>
    <p class="ab-belief-line">${aboutInline(b[5], l)}</p>
  </div>
</section>
<section class="section ab-founder" id="founder" aria-labelledby="about-founder">
  <div class="container">
    <div class="ab-founder-card reveal">
      <div class="ab-founder-media">${picture({ src: F.src, src640: F.src800, alt: u.founderAlt, w: F.w, h: F.h, sizes: '(min-width: 960px) 45vw, 92vw' }).replace(' 640w', ' 800w')}</div>
      <div class="ab-founder-body">
        <p class="ab-eyebrow">${esc(u.founderEyebrow)}</p>
        <h2 id="about-founder">${esc(name)}</h2>
        <p class="ab-founder-role">${esc(role)}</p>
        <p>${aboutInline(b[1], l)}</p>
        <a class="he-link ab-founder-link" href="${LINKEDIN}" target="_blank" rel="noopener">${esc(u.linkedin)}</a>
      </div>
    </div>
  </div>
</section>
${faqHtml(a.faqs, l, 'faq', a.faqTitle)}`;
  sitemap.push({ en: url.about('en'), ar: url.about('ar'), l, lastmod: '2026-12-22' });
  return page(p, main);
}

/** About page from the CMS (built when its intro block is published in the admin). */
function buildAboutCms(l) {
  const t = T[l]; const a = CONTENT.about[l];
  const intro = a.intro || {};
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: intro.title || t.nav.about, href: `/${l}/about/` }];
  const p = { l, path: `/${l}/about/`, altPath: `/${other(l)}/about/`, title: intro.meta_title || `${intro.title} | ${t.brand}`, description: intro.meta_description || intro.text || '', crumbs, section: 'about', bodyClass: 'about', webPageType: 'AboutPage', seoX: pageSeo('about', l) };
  const para = txt => String(txt || '').split(/\n{2,}/).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('');
  const block = (k, inner) => a[k] ? `<section class="section${k === 'vision' || k === 'team' ? ' section-alt' : ''}" aria-labelledby="about-${k}"><div class="container narrow reveal"><h2 id="about-${k}">${esc(a[k].title || '')}</h2>${inner}</div></section>` : '';
  const values = a.values ? `<section class="section section-alt" aria-labelledby="about-values"><div class="container"><div class="section-head reveal"><h2 id="about-values">${esc(a.values.title || '')}</h2></div><div class="grid grid-4">${(a.values.items || []).map(v => `<article class="benefit reveal">${icon(v.icon || 'check', 'icon icon-check')}<h3>${esc(v.title)}</h3><p>${esc(v.text)}</p></article>`).join('')}</div></div></section>` : '';
  const team = a.team && (a.team.members || []).length ? `<section class="section" aria-labelledby="about-team"><div class="container"><div class="section-head reveal"><h2 id="about-team">${esc(a.team.title || '')}</h2></div><div class="grid grid-3">${a.team.members.map(m => `<article class="card reveal">${m.photo ? `<img src="${esc(m.photo)}" alt="${esc(m.name)}" width="${m.photo_w || 400}" height="${m.photo_h || 400}" loading="lazy" decoding="async">` : ''}<h3>${esc(m.name)}</h3><p class="tag">${esc(m.role || '')}</p>${m.bio ? `<p>${esc(m.bio)}</p>` : ''}</article>`).join('')}</div></div></section>` : '';
  const main = `
<section class="page-hero">
  <div class="container">
    ${crumbsHtml(p)}
    <h1>${esc(intro.title || '')}</h1>
    ${intro.text ? `<p class="page-lead">${esc(intro.text)}</p>` : ''}
  </div>
</section>
${block('mission', para(a.mission && a.mission.text))}
${block('vision', para(a.vision && a.vision.text))}
${values}
${team}
${founderSection(l)}`;
  sitemap.push({ en: url.about('en'), ar: url.about('ar'), l });
  return page(p, main);
}

/* ---------------- run ---------------- */
/** Build every page from a content object (see scripts/site/source.js). Returns { files } when collect=true. */
function buildSite(content, { collect = false } = {}) {
  setContent(content);
  OUT = collect ? {} : null;
  for (const l of LANGS) {
    write(l === 'en' ? 'index.html' : 'ar/index.html', buildHome(l));
    if (l === 'en') sitemap.push({ en: '/', ar: '/ar/', l });
    write(`${l}/services/index.html`, buildServicesHub(l));
    for (const s of services) write(`${l}/services/${s.slug}.html`, buildService(s, l));
    write(`${l}/blog/index.html`, buildBlogHub(l));
    for (const a of articlesMeta) {
      if (!articleText[l][a.slug]) throw new Error(`Missing ${l} article ${a.slug}`);
      write(`${l}/blog/${a.slug}.html`, buildArticle(a, l));
    }
    write(`${l}/work/index.html`, buildWorkHub(l));
    work.forEach((w, i) => write(`${l}/work/${w.slug}/index.html`, buildProject(w, i, l)));
    write(`${l}/contact/index.html`, buildContact(l));
    write(`${l}/careers/index.html`, buildCareers(l));
    for (const pos of POSITIONS) write(`${l}/careers/${pos.slug}/index.html`, buildPosition(pos, l));
    write(`${l}/about/index.html`, buildAbout(l));
    write(`${l}/privacy/index.html`, buildLegal('privacy', l));
    write(`${l}/terms/index.html`, buildLegal('terms', l));
  }
  write('404.html', build404());
  write('sitemap.xml', buildSitemap());
  write('robots.txt', buildRobots());
  write('llms.txt', buildLlms(false));
  write('llms-full.txt', buildLlms(true));
  write(`${INDEXNOW_KEY}.txt`, INDEXNOW_KEY);
  const pages = LANGS.length * (3 + services.length + articlesMeta.length + work.length + 3 + POSITIONS.length + 2 + 1);
  const files = OUT; OUT = null;
  return { pages, sitemapEntries: sitemap.length * 2, files };
}

/** Remove generated pages for entries that no longer exist (e.g. unpublished in the CMS). */
function pruneStale(content) {
  const keep = { services: new Set(content.services.map(s => s.slug + '.html').concat('index.html')), blog: new Set(content.articlesMeta.map(a => a.slug + '.html').concat('index.html')), work: new Set(content.work.map(w => w.slug).concat('index.html')) };
  for (const l of LANGS) {
    for (const [dir, set] of Object.entries(keep)) {
      const d = path.join(ROOT, l, dir);
      if (!fs.existsSync(d)) continue;
      for (const f of fs.readdirSync(d)) if (!set.has(f)) { fs.rmSync(path.join(d, f), { recursive: true, force: true }); console.log(`removed stale ${l}/${dir}/${f}`); }
    }
  }
}

async function main() {
  const useDb = Boolean(process.env.SUPABASE_URL) && !process.argv.includes('--local');
  if (useDb && process.env.VERCEL_ENV === 'production') {
    // The two internship position pages post to vacancies with the same slugs; create them if missing (insert-only).
    try { await require('./admin/ensure-vacancies').ensureVacancies(); } catch (e) { console.warn('Vacancies check skipped:', e.message); }
    // Achievements permissions in the catalogue (insert-only; see scripts/admin/ensure-permissions.js)
    try { await require('./admin/ensure-permissions').ensurePermissions(); } catch (e) { console.warn('Permissions check skipped:', e.message); }
  }
  const content = useDb ? await source.loadFromDb() : source.loadLocal();
  const r = buildSite(content);
  if (useDb) pruneStale(content);
  console.log(`Built ${r.pages} pages, 404, sitemap (${r.sitemapEntries} entries) from ${useDb ? 'Supabase CMS' : 'local files'}.`);
}

module.exports = { buildSite, VERSION };
if (require.main === module) main().catch(e => { console.error('Build failed:', e.message); process.exit(1); });
