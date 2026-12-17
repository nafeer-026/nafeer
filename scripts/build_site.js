#!/usr/bin/env node
/**
 * NAFEER DIGITAL static site generator.
 * Builds every public page (EN + AR), sitemap.xml and robots.txt from the
 * data in scripts/site/. Run: node scripts/build_site.js
 */
const fs = require('fs');
const path = require('path');

const T = require('./site/i18n');
const services = require('./site/services');
const work = require('./site/work');
const articlesMeta = require('./site/articles_meta');
const articleText = { en: require('./site/articles_en'), ar: require('./site/articles_ar') };
const { icon, whatsapp } = require('./site/icons');
const CAREERS = require('./site/careers');
const { POSITIONS } = require('../api/_lib/positions');

const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://nafeerdigital.com';
const WA = '601170066150';
const VERSION = '5.8.0';
const BUILD_DATE = '2026-12-15';
const GSC = 'pHGw0vupvAE1qp4qhLAsADMRdPb1nyMQPj-5F0iyhZA';
const LANGS = ['en', 'ar'];
const sitemap = [];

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
  position: (l, s) => `/${l}/careers/${s}/`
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
    .replace(/\{\{s:([a-z0-9-]+)\}\}/g, (_, s) => { if (!svc(s)) throw new Error('bad service token ' + s); return url.service(l, s); })
    .replace(/\{\{a:([a-z0-9-]+)\}\}/g, (_, s) => { if (!art(s)) throw new Error('bad article token ' + s); return url.article(l, s); })
    .replace(/\{\{w:([a-z0-9-]+)\}\}/g, (_, s) => { if (!proj(s)) throw new Error('bad work token ' + s); return url.project(l, s); })
    .replace(/\{\{contact\}\}/g, url.contact(l));
}
function write(rel, html) {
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
const blogImg = slug => ({ src: `/assets/images/blog/${slug}.webp`, src640: `/assets/images/blog/${slug}-640.webp`, w: 1200, h: 670 });

/* ---------------- schema ---------------- */
function orgSchema() {
  return {
    '@type': ['Organization', 'ProfessionalService'],
    '@id': `${BASE}/#organization`,
    name: 'NAFEER DIGITAL',
    alternateName: 'نفير الرقمي',
    url: `${BASE}/`,
    logo: { '@type': 'ImageObject', '@id': `${BASE}/#logo`, url: `${BASE}/assets/images/brand/nafeer-logo.png`, width: 362, height: 347, caption: 'NAFEER DIGITAL' },
    image: { '@id': `${BASE}/#logo` },
    description: 'Bilingual (English and Arabic) digital marketing agency based in Malaysia offering website design, SEO, content, social media, email, paid campaigns, B2B lead generation, strategy and analytics for businesses worldwide.',
    email: 'nafeerdigital@gmail.com',
    telephone: '+60 11-7006 6150',
    address: { '@type': 'PostalAddress', addressCountry: 'MY' },
    areaServed: 'Worldwide',
    knowsLanguage: ['en', 'ar'],
    contactPoint: [{ '@type': 'ContactPoint', contactType: 'sales', telephone: '+60 11-7006 6150', email: 'nafeerdigital@gmail.com', url: `https://wa.me/${WA}`, availableLanguage: ['English', 'Arabic'] }]
  };
}
function websiteSchema() {
  return { '@type': 'WebSite', '@id': `${BASE}/#website`, url: `${BASE}/`, name: 'NAFEER DIGITAL', alternateName: 'نفير الرقمي', inLanguage: ['en', 'ar'], publisher: { '@id': `${BASE}/#organization` } };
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
  const canonical = abs(p.path);
  const alt = p.altPath ? abs(p.altPath) : null;
  const enUrl = p.l === 'en' ? canonical : alt;
  const arUrl = p.l === 'ar' ? canonical : alt;
  const ogImg = p.ogImage || `${BASE}/assets/images/brand/og-${p.l}.jpg`;
  const graph = [orgSchema(), websiteSchema(), {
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
<meta property="og:site_name" content="NAFEER DIGITAL">
<meta property="og:locale" content="${t.locale}">
<meta property="og:locale:alternate" content="${t.altLocale}">
<meta property="og:url" content="${canonical}">
<meta property="og:title" content="${esc(p.ogTitle || p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:image" content="${ogImg}">
<meta property="og:image:alt" content="${esc(p.ogImageAlt || t.brand)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.ogTitle || p.title)}">
<meta name="twitter:description" content="${esc(p.description)}">
<meta name="twitter:image" content="${ogImg}">
${p.article ? `<meta property="article:published_time" content="${p.article.published}">
<meta property="article:modified_time" content="${p.article.modified}">
<meta property="article:section" content="${esc(p.article.section)}">` : ''}
<meta name="theme-color" content="#32131B">
<link rel="icon" href="/assets/images/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="48x48" href="/assets/images/favicon-48x48.png">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/images/favicon-192x192.png">
<link rel="apple-touch-icon" sizes="180x180" href="/assets/images/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="${fontPreload}" as="font" type="font/woff2" crossorigin>
${p.preloadImage ? `<link rel="preload" as="image" href="${p.preloadImage.src}"${p.preloadImage.srcset ? ` imagesrcset="${p.preloadImage.srcset}" imagesizes="${p.preloadImage.sizes}"` : ''} fetchpriority="high">` : ''}
<link rel="stylesheet" href="/assets/css/site.css?v=${VERSION}">
<script src="/assets/js/site.js?v=${VERSION}" defer></script>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
</head>`;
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
  return `<body class="page-${p.bodyClass || 'default'}">
<a class="skip-link" href="#main">${t.skip}</a>
<header class="site-header" data-header>
  <div class="container header-inner">
    <a class="brand" href="${homeHref}" aria-label="${esc(t.brand)} — ${esc(t.home)}">
      <img class="brand-mark" src="/assets/images/brand/nafeer-emblem.webp" alt="" width="44" height="44">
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
  const topServices = ['website-design-development', 'seo', 'content-marketing', 'social-media-marketing', 'google-ads', 'b2b-lead-generation'];
  const svcLinks = topServices.map(s => `<li><a href="${url.service(p.l, s)}">${esc(svc(s)[p.l].name)}</a></li>`).join('') + `<li><a href="${url.services(p.l)}">${t.allServices}</a></li>`;
  const company = [
    [url.work(p.l), t.nav.work], [url.blog(p.l), t.nav.blog], [`${url.home(p.l)}#why`, t.nav.about], [`${url.home(p.l)}#process`, t.nav.process], [url.careers(p.l), CAREERS[p.l].nav], [url.contact(p.l), t.nav.contact]
  ].map(([h, x]) => `<li><a href="${h}">${x}</a></li>`).join('');
  return `${p.noBand ? '' : ctaBand(p, p.band || {})}
<footer class="site-footer">
  <div class="container footer-grid">
    <div class="footer-brand">
      <a href="${url.home(p.l)}" class="footer-logo" aria-label="${esc(t.brand)}">
        <img src="/assets/images/brand/nafeer-logo.webp" alt="${p.l === 'ar' ? 'شعار نفير الرقمي' : 'NAFEER DIGITAL logo'}" width="181" height="174" loading="lazy" decoding="async">
      </a>
      <p>${esc(t.footerTagline)}</p>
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
    ${p.altPath ? `<a class="lang-switch lang-switch-footer" href="${p.altPath}" hreflang="${other(p.l)}" lang="${other(p.l)}">${icon('lang')}<span>${t.otherLangName}</span></a>` : ''}
  </div>
</footer>
<a class="wa-float" href="${waLink(p.wa || t.waDefault)}" target="_blank" rel="noopener" aria-label="${esc(t.waFloat)}" data-wa>${whatsapp()}</a>
</body>
</html>
`;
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
    ${picture({ src: `/assets/images/work/${w.slug}-hero.webp`, alt: d.alt, w: 900, h: w.slug === 'tako-healthcare' ? 400 : w.slug === 'tako-internship' ? 422 : 425, eager, cls: 'work-shot', sizes: '(min-width: 960px) 33vw, 100vw' })}
    <img class="work-phone" src="/assets/images/work/${w.slug}-mobile.webp" alt="${esc(d.altMobile)}" width="390" height="780" loading="lazy" decoding="async">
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
  <form class="enquiry-form" novalidate data-enquiry data-wa-number="${WA}" data-email="nafeerdigital@gmail.com" data-msgs="${esc(JSON.stringify(msgs))}">
    <div class="form-status" role="alert" aria-live="assertive" data-form-status hidden></div>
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

/* ---------------- copy for page-level content ---------------- */
const C = {
  en: {
    homeTitle: 'NAFEER DIGITAL | Bilingual Digital Marketing Agency, Malaysia',
    homeDesc: 'Malaysia-based digital marketing agency serving businesses worldwide in English and Arabic: websites, SEO, content, social media, paid campaigns and B2B leads.',
    v5Label: 'NAFEER DIGITAL · Digital agency', v5Where: 'Malaysia · Working worldwide',
    v5Title: ['Take Your Business to the Next Level', 'with Professional Digital Solutions, Innovative Technology, and Smart Marketing Strategies.'],
    v5Lead: 'We help growing businesses win more customers with digital marketing, automation and fast websites.',
    v5Cta: 'Free consultation on WhatsApp', v5Link: 'See our services', v5Note: 'Free, with no commitment.',
    v5Band: [['Digital Marketing', 'Social media, ads and content'], ['SEO', 'Be found on Google'], ['Automation', 'Workflows that save time'], ['Web Development', 'Fast, modern websites']],
    heroEyebrow: 'Digital marketing agency · Malaysia · Worldwide',
    heroTitle: ['Websites, search and campaigns that turn ', 'attention into enquiries', '.'],
    heroLead: 'NAFEER DIGITAL is a bilingual digital marketing agency based in Malaysia. We design websites, improve search visibility and run focused campaigns for businesses worldwide, in English and Arabic, so the right customers can find you, trust you and start a conversation.',
    heroTrust: ['Native English and Arabic', 'One team for web, search and campaigns', 'A clear four-step process', 'Real published client work'],
    heroTags: ['Search-ready structure', 'WhatsApp enquiry path', 'Mobile-first build'],
    servicesEyebrow: 'What we do', servicesTitle: 'Everything you need to be found, trusted and contacted',
    servicesIntro: 'Choose a single service or combine them into one plan. Every engagement starts with your goals, not a package.',
    whyEyebrow: 'Why NAFEER', whyTitle: 'A partner that is clear about what it does, and what it promises',
    whyIntro: 'We are a focused team, so you work directly with the people doing the work. These are the commitments we make on every project.',
    why: [
      { i: 'lang', t: 'Bilingual by design', d: 'We plan, write and build in English and Arabic, with proper right-to-left layouts, separate URLs and language-correct metadata, not machine translation.' },
      { i: 'compass', t: 'Strategy before tactics', d: 'We start with your customers and commercial goals, then choose the channels that serve them. If something is not worth doing, we say so.' },
      { i: 'eye', t: 'Transparent from day one', d: 'You see the plan, the work and the data. Reports are written in plain language, and accounts and assets stay in your name.' },
      { i: 'shield', t: 'Honest promises', d: 'No guaranteed rankings, no invented numbers and no fake reviews. We commit to careful work that follows platform guidelines and tell you what we see.' }
    ],
    workEyebrow: 'Selected work', workTitle: 'Published projects for TAKO',
    workIntro: 'Real pages, live today. We describe what we built and why. We publish performance results only when they have been measured and approved for publication.',
    processEyebrow: 'How we work', processTitle: 'A clear process from first message to measurable progress',
    process: [
      { t: 'Discover', d: 'A short conversation on WhatsApp or a call about your business, customers, markets and goals.' },
      { t: 'Plan', d: 'A written proposal with priorities, scope, timeline and cost, so you know exactly what you are agreeing to.' },
      { t: 'Build and launch', d: 'We design, write and build, share progress for your feedback and test everything before it goes live.' },
      { t: 'Measure and improve', d: 'We track the actions that matter, report in plain language and refine the work based on evidence.' }
    ],
    processCta: 'Start with step one',
    faqTitle: 'Questions businesses ask before working with us',
    faqs: [
      { q: 'What does NAFEER DIGITAL do?', a: 'NAFEER DIGITAL is a digital marketing agency that designs websites and landing pages, improves search visibility (SEO, technical and local SEO), creates content, manages social media and email marketing, runs paid campaigns such as Google Ads, generates B2B leads and sets up marketing analytics, in English and Arabic.' },
      { q: 'Where are you based, and do you work with businesses outside Malaysia?', a: 'We are based in Malaysia and work with businesses worldwide. Most collaboration happens online through WhatsApp, email and video calls, so location is rarely a barrier.' },
      { q: 'Can you create Arabic websites and content?', a: 'Yes. We create complete Arabic versions with right-to-left layouts, Arabic typography, their own URLs and metadata, written for Arabic-speaking audiences rather than translated word for word.' },
      { q: 'How much does a project cost?', a: 'It depends on the scope. After a short conversation about your goals, we send a written proposal with a clear price, so there are no surprises.' },
      { q: 'How do we get started?', a: 'Send us a message on WhatsApp at +60 11-7006 6150 or use the enquiry form. Tell us a little about your business and what you want to achieve, and we will reply personally.' }
    ],
    blogEyebrow: 'Insights', blogTitle: 'Practical guides on search, websites and growth', blogIntro: 'Clear, honest articles written for business owners and marketing teams.',
    contactEyebrow: 'Contact', contactTitle: 'Tell us about your business', contactLead: 'The quickest way to reach us is WhatsApp. Prefer to write? Use the form and choose WhatsApp or email.',
    servicesHubTitle: 'Digital Marketing Services | NAFEER DIGITAL',
    servicesHubDesc: 'Explore NAFEER DIGITAL services: website design, SEO, technical and local SEO, content, social media, email, PPC and Google Ads, B2B lead generation, strategy and analytics.',
    servicesHubH1: 'Digital marketing services, in English and Arabic', servicesHubLead: 'Thirteen services across search, content, web, campaigns and measurement. Use one, or let us combine them into a plan built around your goals.',
    servicesHubHelp: 'Not sure which service you need?', servicesHubHelpText: 'Describe your goal on WhatsApp and we will recommend where to start, even if that is a single fix.',
    blogHubTitle: 'Insights on SEO, Websites and Digital Growth | NAFEER DIGITAL',
    blogHubDesc: 'Practical, honest guides from NAFEER DIGITAL on SEO, websites, content, B2B lead generation, analytics and marketing strategy, in English and Arabic.',
    blogHubH1: 'Insights', blogHubLead: 'Practical guides on search, websites, content and growth, written in plain language, with sources where we rely on them.',
    filterLabel: 'Filter articles by topic', featured: 'Featured guide', exploreServices: 'Explore by service',
    workHubTitle: 'Our Work: Published Projects | NAFEER DIGITAL',
    workHubDesc: 'Published website and content projects by NAFEER DIGITAL for TAKO: a medical packaging buyer guide, an internship programme page and an export lead generation guide.',
    workHubH1: 'Our work', workHubLead: 'A closer look at published web and content projects, with the goal and the work explained plainly.',
    workNoteTitle: 'About results', workNote: 'These case studies describe the published pages and the work behind them. We have not published performance figures because none have been measured and approved for publication. Ask us on WhatsApp if you would like to know more.',
    caseGoal: 'The goal', caseDelivered: 'What we delivered', caseServices: 'Services involved', caseScreens: 'Page previews', caseDesktop: 'Desktop', caseMobile: 'Mobile', caseNext: 'Next project', caseLiveNote: 'Screenshots captured from the live page.',
    contactTitleMeta: 'Contact NAFEER DIGITAL | WhatsApp +60 11-7006 6150',
    contactDescMeta: 'Contact NAFEER DIGITAL on WhatsApp (+60 11-7006 6150) or email nafeerdigital@gmail.com, or send an enquiry form. We reply personally, in English or Arabic.',
    contactH1: 'Let’s talk about your project', contactNextTitle: 'What happens next',
    contactNext: ['We read your message and reply personally, usually on the same channel you used.', 'If it is a good fit, we arrange a short call or chat to understand your goals.', 'You receive a written proposal with scope, timeline and price.'],
    svcWhat: name => `What is ${name}?`, svcProblems: 'Problems we solve', svcDeliver: 'How we deliver', svcBenefits: 'What you gain', svcProcess: 'Our process', svcExample: 'Example from our work', svcExampleLink: 'Read the case study', svcHeroCta: 'Discuss this service',
    svcBandTitle: name => `Ready to talk about ${name}?`, svcBandText: 'Send a WhatsApp message with a line about your business. We will reply personally and suggest the next step.',
    notFoundTitle: 'Page not found | NAFEER DIGITAL', notFoundH1: 'We could not find that page', notFoundText: 'The link may be outdated or mistyped. Try one of these instead.'
  },
  ar: {
    homeTitle: 'نفير الرقمي | وكالة تسويق رقمي ثنائية اللغة في ماليزيا',
    homeDesc: 'وكالة تسويق رقمي مقرها ماليزيا تخدم الأنشطة حول العالم بالعربية والإنجليزية: تصميم المواقع، وتحسين البحث، والمحتوى، والحملات المدفوعة، وتوليد العملاء.',
    v5Label: 'نفير الرقمي · وكالة رقمية', v5Where: 'ماليزيا · نعمل حول العالم',
    v5Title: ['ارتقِ بعملك إلى المستوى التالي', 'بحلول رقمية احترافية، وتقنيات مبتكرة، واستراتيجيات تسويق ذكية.'],
    v5Lead: 'نساعد الأعمال الطموحة على كسب عملاء أكثر عبر التسويق الرقمي والأتمتة والمواقع السريعة.',
    v5Cta: 'استشارة مجانية عبر واتساب', v5Link: 'تعرّف على خدماتنا', v5Note: 'مجانية وبدون أي التزام.',
    v5Band: [['التسويق الرقمي', 'تواصل اجتماعي وإعلانات ومحتوى'], ['تحسين محركات البحث', 'الظهور في نتائج Google'], ['الأتمتة', 'أنظمة توفّر وقتك'], ['تطوير المواقع', 'مواقع سريعة وعصرية']],
    heroEyebrow: 'وكالة تسويق رقمي · ماليزيا · حول العالم',
    heroTitle: ['مواقع وبحث وحملات تحوّل ', 'الاهتمام إلى استفسارات', '.'],
    heroLead: 'نفير الرقمي وكالة تسويق رقمي ثنائية اللغة مقرها ماليزيا. نصمم المواقع، ونحسّن الظهور في محركات البحث، وننفذ حملات مركّزة للأنشطة التجارية حول العالم، بالعربية والإنجليزية، ليجدك العملاء المناسبون ويثقوا بك ويبدأوا الحديث معك.',
    heroTrust: ['عربية وإنجليزية بمستوى أصيل', 'فريق واحد للمواقع والبحث والحملات', 'طريقة عمل واضحة من أربع مراحل', 'أعمال حقيقية منشورة لعملائنا'],
    heroTags: ['بنية مهيأة للبحث', 'مسار استفسار عبر واتساب', 'بناء يبدأ بالهاتف'],
    servicesEyebrow: 'ماذا نقدم', servicesTitle: 'كل ما تحتاجه لتُكتشف وتُوثق ويُتواصل معك',
    servicesIntro: 'اختر خدمة واحدة أو اجمعها في خطة واحدة. كل تعاون يبدأ بأهدافك لا بباقة جاهزة.',
    whyEyebrow: 'لماذا نفير', whyTitle: 'شريك واضح فيما يقدمه وفيما يعد به',
    whyIntro: 'نحن فريق مركّز، لذا تتعامل مباشرة مع من ينفذون العمل. وهذه التزاماتنا في كل مشروع.',
    why: [
      { i: 'lang', t: 'ثنائية اللغة منذ البداية', d: 'نخطط ونكتب ونبني بالعربية والإنجليزية، باتجاه صحيح من اليمين إلى اليسار، وروابط مستقلة، وبيانات تعريفية سليمة لكل لغة، لا بترجمة آلية.' },
      { i: 'compass', t: 'الاستراتيجية قبل التنفيذ', d: 'نبدأ بعملائك وأهدافك التجارية، ثم نختار القنوات التي تخدمها. وإن كان أمر ما لا يستحق العناء، نقول ذلك بوضوح.' },
      { i: 'eye', t: 'شفافية من اليوم الأول', d: 'ترى الخطة والعمل والبيانات. تُكتب التقارير بلغة واضحة، وتبقى الحسابات والأصول باسمك.' },
      { i: 'shield', t: 'وعود صادقة', d: 'لا ضمانات للترتيب، ولا أرقام مختلقة، ولا تقييمات مزيفة. نلتزم بعمل دقيق يتبع إرشادات المنصات، ونخبرك بما نراه.' }
    ],
    workEyebrow: 'أعمال مختارة', workTitle: 'مشاريع منشورة لمجموعة TAKO',
    workIntro: 'صفحات حقيقية منشورة اليوم. نصف ما بنيناه ولماذا، ولا ننشر نتائج الأداء إلا بعد قياسها والموافقة على نشرها.',
    processEyebrow: 'طريقة عملنا', processTitle: 'مسار واضح من أول رسالة إلى تقدم قابل للقياس',
    process: [
      { t: 'الاستكشاف', d: 'محادثة قصيرة عبر واتساب أو مكالمة عن نشاطك وعملائك وأسواقك وأهدافك.' },
      { t: 'التخطيط', d: 'عرض مكتوب بالأولويات ونطاق العمل والجدول الزمني والتكلفة، لتعرف تماماً ما توافق عليه.' },
      { t: 'البناء والإطلاق', d: 'نصمم ونكتب ونبني، ونشاركك التقدم لأخذ ملاحظاتك، ونختبر كل شيء قبل النشر.' },
      { t: 'القياس والتحسين', d: 'نتتبع الإجراءات المهمة، ونقدّم تقارير واضحة، ونطوّر العمل بناءً على الأدلة.' }
    ],
    processCta: 'ابدأ بالخطوة الأولى',
    faqTitle: 'أسئلة يطرحها العملاء قبل العمل معنا',
    faqs: [
      { q: 'ماذا تقدم نفير الرقمي؟', a: 'نفير الرقمي وكالة تسويق رقمي تصمم المواقع وصفحات الهبوط، وتحسّن الظهور في محركات البحث بما في ذلك الجانب التقني والمحلي، وتنتج المحتوى، وتدير التسويق عبر وسائل التواصل والبريد الإلكتروني، وتنفذ الحملات المدفوعة مثل إعلانات جوجل، وتولّد العملاء المحتملين بين الشركات، وتعدّ تحليلات التسويق، بالعربية والإنجليزية.' },
      { q: 'أين مقركم، وهل تعملون مع أنشطة خارج ماليزيا؟', a: 'مقرنا ماليزيا ونعمل مع أنشطة تجارية حول العالم. يجري معظم التعاون عبر الإنترنت من خلال واتساب والبريد ومكالمات الفيديو، لذا نادراً ما يكون الموقع عائقاً.' },
      { q: 'هل تنشئون مواقع ومحتوى باللغة العربية؟', a: 'نعم. ننشئ نسخاً عربية كاملة باتجاه من اليمين إلى اليسار وخطوط عربية وروابط وبيانات تعريفية خاصة بها، مكتوبة للجمهور العربي لا مترجمة حرفياً.' },
      { q: 'كم تكلفة المشروع؟', a: 'تعتمد على نطاق العمل. بعد محادثة قصيرة عن أهدافك، نرسل عرضاً مكتوباً بسعر واضح دون مفاجآت.' },
      { q: 'كيف نبدأ؟', a: 'أرسل لنا رسالة عبر واتساب على الرقم ‎+60 11-7006 6150‎ أو استخدم نموذج الاستفسار. حدّثنا قليلاً عن نشاطك وما تريد تحقيقه، وسنرد بأنفسنا.' }
    ],
    blogEyebrow: 'المقالات', blogTitle: 'أدلة عملية عن البحث والمواقع والنمو', blogIntro: 'مقالات واضحة وصادقة لأصحاب الأعمال وفرق التسويق.',
    contactEyebrow: 'تواصل معنا', contactTitle: 'حدّثنا عن نشاطك', contactLead: 'أسرع طريقة للوصول إلينا هي واتساب. تفضّل الكتابة؟ استخدم النموذج واختر واتساب أو البريد الإلكتروني.',
    servicesHubTitle: 'خدمات التسويق الرقمي | نفير الرقمي',
    servicesHubDesc: 'خدمات نفير الرقمي: تصميم المواقع، وتحسين البحث، والمحتوى، والتواصل الاجتماعي، والبريد، والإعلانات المدفوعة، وتوليد العملاء، والاستراتيجية، والتحليلات.',
    servicesHubH1: 'خدمات التسويق الرقمي بالعربية والإنجليزية', servicesHubLead: 'ثلاث عشرة خدمة في البحث والمحتوى والمواقع والحملات والقياس. استخدم خدمة واحدة، أو دعنا نجمعها في خطة مبنية حول أهدافك.',
    servicesHubHelp: 'لست متأكداً من الخدمة التي تحتاجها؟', servicesHubHelpText: 'صِف هدفك عبر واتساب وسنقترح نقطة البداية، حتى لو كانت إصلاحاً واحداً.',
    blogHubTitle: 'مقالات عن تحسين البحث والمواقع والنمو الرقمي | نفير الرقمي',
    blogHubDesc: 'أدلة عملية وصادقة من نفير الرقمي عن تحسين محركات البحث والمواقع والمحتوى وتوليد العملاء والتحليلات واستراتيجية التسويق، بالعربية والإنجليزية.',
    blogHubH1: 'المقالات', blogHubLead: 'أدلة عملية عن البحث والمواقع والمحتوى والنمو، مكتوبة بلغة واضحة مع المصادر حيث نعتمد عليها.',
    filterLabel: 'تصفية المقالات حسب الموضوع', featured: 'دليل مميز', exploreServices: 'استكشف حسب الخدمة',
    workHubTitle: 'أعمالنا: مشاريع منشورة | نفير الرقمي',
    workHubDesc: 'مشاريع مواقع ومحتوى منشورة من نفير الرقمي لمجموعة TAKO: دليل لمشتري التغليف الطبي، وصفحة برنامج تدريب، ودليل لتوليد عملاء التصدير.',
    workHubH1: 'أعمالنا', workHubLead: 'نظرة أقرب على مشاريع منشورة في المواقع والمحتوى، مع شرح واضح للهدف والعمل.',
    workNoteTitle: 'عن النتائج', workNote: 'تصف هذه المشاريع الصفحات المنشورة والعمل الذي قامت عليه. لم ننشر أرقام أداء لأنه لم يتم قياسها والموافقة على نشرها. راسلنا عبر واتساب إن أردت معرفة المزيد.',
    caseGoal: 'الهدف', caseDelivered: 'ما قدّمناه', caseServices: 'الخدمات المستخدمة', caseScreens: 'لقطات من الصفحة', caseDesktop: 'الحاسوب', caseMobile: 'الهاتف', caseNext: 'المشروع التالي', caseLiveNote: 'لقطات ملتقطة من الصفحة المنشورة.',
    contactTitleMeta: 'تواصل مع نفير الرقمي | واتساب',
    contactDescMeta: 'تواصل مع نفير الرقمي عبر واتساب أو البريد الإلكتروني nafeerdigital@gmail.com، أو أرسل نموذج استفسار. نرد بأنفسنا بالعربية أو الإنجليزية.',
    contactH1: 'لنتحدث عن مشروعك', contactNextTitle: 'ماذا يحدث بعد ذلك',
    contactNext: ['نقرأ رسالتك ونرد بأنفسنا، غالباً عبر القناة نفسها التي استخدمتها.', 'إن كان التعاون مناسباً، نرتب مكالمة أو محادثة قصيرة لفهم أهدافك.', 'تتسلم عرضاً مكتوباً بنطاق العمل والجدول الزمني والسعر.'],
    svcWhat: name => `ما هي خدمة ${name}؟`, svcProblems: 'المشكلات التي نحلها', svcDeliver: 'كيف ننفذ', svcBenefits: 'ما الذي تكسبه', svcProcess: 'مراحل العمل', svcExample: 'مثال من أعمالنا', svcExampleLink: 'اقرأ تفاصيل المشروع', svcHeroCta: 'ناقش هذه الخدمة',
    svcBandTitle: name => `هل أنت مستعد للحديث عن ${name}؟`, svcBandText: 'أرسل رسالة عبر واتساب بسطر عن نشاطك، وسنرد بأنفسنا ونقترح الخطوة التالية.',
    notFoundTitle: 'الصفحة غير موجودة | نفير الرقمي', notFoundH1: 'لم نجد هذه الصفحة', notFoundText: 'قد يكون الرابط قديماً أو مكتوباً بشكل خاطئ. جرّب أحد هذه الروابط.'
  }
};

/* ---------------- HOME ---------------- */
function buildHome(l) {
  const t = T[l]; const c = C[l];
  const p = { l, path: url.home(l), altPath: url.home(other(l)), title: c.homeTitle, description: c.homeDesc, bodyClass: 'home', gsc: l === 'en',
    schema: [faqSchema(c.faqs, abs(url.home(l)))] };
  const featured = ['website-design-development', 'seo', 'content-marketing', 'social-media-marketing', 'google-ads', 'b2b-lead-generation'].map(svc);
  const latest = articlesMeta.slice(0, 3);
  const main = `
<section class="hero hero-ed" aria-labelledby="hero-title">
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
</section>

<section class="section section-services" id="services" aria-labelledby="services-title">
  <div class="container">
    <div class="section-head split reveal">
      <div><p class="eyebrow">${c.servicesEyebrow}</p><h2 id="services-title">${esc(c.servicesTitle)}</h2></div>
      <p class="section-intro">${esc(c.servicesIntro)}</p>
    </div>
    <div class="grid grid-3">${featured.map(s => serviceCard(s, l)).join('')}</div>
    <div class="section-foot reveal"><a class="btn btn-outline" href="${url.services(l)}">${t.allServices} (${num(services.length, l)})${arrow()}</a></div>
  </div>
</section>

<section class="section section-why" id="why" aria-labelledby="why-title">
  <div class="container why-grid">
    <div class="why-head reveal">
      <p class="eyebrow">${c.whyEyebrow}</p>
      <h2 id="why-title">${esc(c.whyTitle)}</h2>
      <p>${esc(c.whyIntro)}</p>
      <a class="btn btn-primary" href="${waLink(t.waDefault)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${t.waShort}</span></a>
    </div>
    <div class="why-list">${c.why.map((w, i) => `<article class="why-item reveal"><span class="why-num">${num(String(i + 1).padStart(2, '0'), l)}</span><span class="card-icon">${icon(w.i)}</span><h3>${esc(w.t)}</h3><p>${esc(w.d)}</p></article>`).join('')}</div>
  </div>
</section>

<section class="section section-work" id="work" aria-labelledby="work-title">
  <div class="container">
    <div class="section-head split reveal">
      <div><p class="eyebrow">${c.workEyebrow}</p><h2 id="work-title">${esc(c.workTitle)}</h2></div>
      <p class="section-intro">${esc(c.workIntro)}</p>
    </div>
    <div class="grid grid-3 work-grid">${work.map(w => workCard(w, l)).join('')}</div>
    <div class="section-foot reveal"><a class="btn btn-outline" href="${url.work(l)}">${t.allWork}${arrow()}</a></div>
  </div>
</section>

<section class="section section-process" id="process" aria-labelledby="process-title">
  <div class="container">
    <div class="section-head center reveal"><p class="eyebrow eyebrow-light">${c.processEyebrow}</p><h2 id="process-title">${esc(c.processTitle)}</h2></div>
    <ol class="process-list">${c.process.map((s, i) => `<li class="process-step reveal"><span class="step-num">${num(i + 1, l)}</span><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p></li>`).join('')}</ol>
    <div class="section-foot center reveal"><a class="btn btn-primary btn-lg" href="${waLink(t.waDefault)}" target="_blank" rel="noopener" data-wa>${whatsapp()}<span>${c.processCta}</span></a></div>
  </div>
</section>

${faqHtml(c.faqs, l, 'faq', c.faqTitle)}

<section class="section section-blog" id="insights" aria-labelledby="insights-title">
  <div class="container">
    <div class="section-head split reveal">
      <div><p class="eyebrow">${c.blogEyebrow}</p><h2 id="insights-title">${esc(c.blogTitle)}</h2></div>
      <p class="section-intro">${esc(c.blogIntro)}</p>
    </div>
    <div class="grid grid-3">${latest.map(a => articleCard(a, l)).join('')}</div>
    <div class="section-foot reveal"><a class="btn btn-outline" href="${url.blog(l)}">${t.allArticles}${arrow()}</a></div>
  </div>
</section>

<section class="section section-contact" id="contact" aria-labelledby="contact-title">
  <div class="container contact-grid">
    <div class="contact-copy reveal">
      <p class="eyebrow">${c.contactEyebrow}</p>
      <h2 id="contact-title">${esc(c.contactTitle)}</h2>
      <p>${esc(c.contactLead)}</p>
      ${contactDirect(l)}
    </div>
    <div class="reveal">${enquiryForm(l, { id: 'home-enquiry', heading: 'h3' })}</div>
  </div>
</section>`;
  return page({ ...p, noBand: true }, main);
}

/* ---------------- SERVICES ---------------- */
function buildServicesHub(l) {
  const t = T[l]; const c = C[l];
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: t.services, href: url.services(l) }];
  const groups = ['search', 'web', 'content', 'growth', 'strategy'];
  const itemList = { '@type': 'ItemList', '@id': `${abs(url.services(l))}#list`, itemListElement: services.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(url.service(l, s.slug)), name: s[l].name })) };
  const p = { l, path: url.services(l), altPath: url.services(other(l)), title: c.servicesHubTitle, description: c.servicesHubDesc, crumbs, section: 'services', bodyClass: 'services', schema: [itemList], webPageType: 'CollectionPage' };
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
  const serviceSchema = {
    '@type': 'Service', '@id': `${pageUrl}#service`, name: d.name, serviceType: s[ 'en' ].name, description: d.metaDesc, url: pageUrl, inLanguage: l,
    provider: { '@id': `${BASE}/#organization` }, areaServed: 'Worldwide', availableLanguage: ['en', 'ar']
  };
  const p = { l, path: url.service(l, s.slug), altPath: url.service(other(l), s.slug), title: d.metaTitle, description: d.metaDesc, crumbs, section: 'services', bodyClass: 'service', wa,
    schema: [serviceSchema, faqSchema(d.faqs, pageUrl)], band: { title: c.svcBandTitle(d.name), text: c.svcBandText, serviceSlug: s.slug } };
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
    <div class="service-hero-art" aria-hidden="true"><span class="ring ring-1"></span><span class="ring ring-2"></span><span class="service-hero-icon">${icon(s.icon)}</span></div>
  </div>
</section>

<section class="section section-what" aria-labelledby="what-title">
  <div class="container intro-grid">
    <div class="reveal">
      <h2 id="what-title">${esc(c.svcWhat(d.name))}</h2>
      <div class="answer-box"><p class="answer-label">${t.inShort}</p><p>${esc(d.what[0])}</p></div>
      <p>${esc(d.what[1])}</p>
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
      <div class="example-media">${picture({ src: `/assets/images/work/${w.slug}-hero.webp`, alt: w[l].alt, w: 900, h: 420, sizes: '(min-width: 960px) 50vw, 100vw' })}</div>
      <div class="example-body">
        <p class="eyebrow">${c.svcExample}</p>
        <h2 id="example-title"><span dir="ltr">${esc(w.client)}</span>: ${esc(w[l].title)}</h2>
        <p>${esc(d.exampleNote)}</p>
        <div class="example-links"><a class="btn btn-outline" href="${url.project(l, w.slug)}">${c.svcExampleLink}${arrow()}</a><a class="text-link" href="${w.liveUrl}" target="_blank" rel="noopener">${t.visitLive}${icon('external', 'icon icon-sm')}</a></div>
      </div>
    </div>
  </div>
</section>` : ''}

${faqHtml(d.faqs, l)}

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
    blogPost: articlesMeta.map(a => ({ '@type': 'BlogPosting', headline: articleText[l][a.slug].title, url: abs(url.article(l, a.slug)), datePublished: a.published, dateModified: a.modified })) };
  const img = blogImg(first.slug);
  const p = { l, path: url.blog(l), altPath: url.blog(other(l)), title: c.blogHubTitle, description: c.blogHubDesc, crumbs, section: 'blog', bodyClass: 'blog', schema: [blogSchema], webPageType: 'CollectionPage',
    preloadImage: { src: img.src, srcset: `${img.src640} 640w, ${img.src} 1200w`, sizes: '(min-width: 960px) 60vw, 100vw' } };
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
  const imgAbs = `${BASE}/assets/images/blog/${a.slug}.jpg`;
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
    '@type': 'Article', '@id': `${pageUrl}#article`, headline: d.title, description: d.metaDesc, image: { '@type': 'ImageObject', url: imgAbs, width: 1200, height: 670 },
    datePublished: a.published, dateModified: a.modified, inLanguage: l, wordCount: words, articleSection: t.categories[a.cat],
    author: { '@type': 'Organization', name: t.authorName, url: `${BASE}/` }, publisher: { '@id': `${BASE}/#organization` },
    mainEntityOfPage: { '@id': `${pageUrl}#webpage` }, isPartOf: { '@id': `${BASE}/#website` },
    about: a.services.map(s => ({ '@type': 'Thing', name: svc(s)[l].name }))
  };
  const p = { l, path: url.article(l, a.slug), altPath: url.article(other(l), a.slug), title: d.metaTitle, description: d.metaDesc, crumbs, section: 'blog', bodyClass: 'article', wa,
    ogType: 'article', ogImage: imgAbs, ogImageAlt: a.alt[l], article: { published: a.published, modified: a.modified, section: t.categories[a.cat] },
    preloadImage: { src: img.src, srcset: `${img.src640} 640w, ${img.src} 1200w`, sizes: '(min-width: 1100px) 760px, 100vw' },
    schema: [articleSchema, faqSchema(d.faqs, pageUrl)], webPageType: 'WebPage' };
  const main = `
<article class="article" aria-labelledby="article-title">
  <header class="article-hero">
    <div class="container">
      ${crumbsHtml({ ...p, crumbs: [crumbs[0], crumbs[1], { name: t.categories[a.cat], href: url.article(l, a.slug) }] })}
      <p class="tag tag-light">${esc(t.categories[a.cat])}</p>
      <h1 id="article-title">${esc(d.title)}</h1>
      <p class="article-deck">${esc(d.excerpt)}</p>
      <ul class="article-meta">
        <li>${icon('user', 'icon icon-sm')}<span>${t.by} ${esc(t.authorName)}</span></li>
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
        <div><p class="author-name">${esc(t.authorName)}</p><p>${esc(t.authorBio)}</p></div>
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
  const p = { l, path: url.work(l), altPath: url.work(other(l)), title: c.workHubTitle, description: c.workHubDesc, crumbs, section: 'work', bodyClass: 'work', webPageType: 'CollectionPage',
    preloadImage: { src: '/assets/images/work/tako-healthcare-hero.webp' } };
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
    image: `${BASE}/assets/images/work/${w.slug}-desktop.webp` };
  const p = { l, path: url.project(l, w.slug), altPath: url.project(other(l), w.slug), title: `${w.client}: ${d.seoTitle || d.title} | ${l === 'ar' ? 'نفير الرقمي' : 'NAFEER'}`, description: d.summary, crumbs, section: 'work', bodyClass: 'project', wa,
    schema: [cw], preloadImage: { src: `/assets/images/work/${w.slug}-desktop.webp` } };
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
      <figure class="shot shot-desktop reveal"><div class="browser-bar"><span></span><span></span><span></span><em dir="ltr">${w.domain}</em></div>${picture({ src: `/assets/images/work/${w.slug}-desktop.webp`, alt: d.alt, w: 1200, h: 750, eager: true, sizes: '(min-width: 960px) 70vw, 100vw' })}<figcaption>${c.caseDesktop}</figcaption></figure>
      <figure class="shot shot-mobile reveal"><img src="/assets/images/work/${w.slug}-mobile.webp" alt="${esc(d.altMobile)}" width="390" height="780" loading="lazy" decoding="async"><figcaption>${c.caseMobile}</figcaption></figure>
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
    <ul class="pcard-meta"><li>${icon('calendar', 'icon icon-sm')}<span>${esc(c.duration)}</span></li><li>${icon('award', 'icon icon-sm')}<span>${esc(c.recognition)}</span></li></ul>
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
  const msgKeys = ['errName', 'errEmail', 'errPhone', 'errCv', 'errCvType', 'errCvSize', 'errPhoto', 'errPhotoType', 'errPhotoSize', 'errMotivation', 'errMotivationLong', 'errUrl', 'errComments', 'errConsent', 'errSummary', 'errClosed', 'errRate', 'errExpired', 'errSend', 'uploadingCv', 'uploadingPhoto', 'sending', 'success', 'noFile', 'counter', 'closedNote'];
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
  <form class="enquiry-form apply-form" novalidate data-apply-form data-position="${pos.slug}" data-lang="${l}" data-w3f="d1d05111-12a8-491e-95d1-6ddb8a54a7dd" data-wa-number="${WA}" data-email="nafeerdigital@gmail.com" data-msgs="${esc(JSON.stringify(msgs))}">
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
  const p = { l, path: url.position(l, pos.slug), altPath: url.position(other(l), pos.slug), title: d.metaTitle || c.detailMetaTitle(d.title), description: d.metaDesc, crumbs, section: 'careers', bodyClass: 'careers page-position', wa: c.waText, noBand: true,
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
        <div class="pd-hero-meta">${seatBadge(pos.slug, l)}<span>${icon('calendar', 'icon icon-sm')}${esc(c.duration)}</span><span>${icon('award', 'icon icon-sm')}${esc(c.recognition)}</span></div>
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

/* Careers admin (noindex, not in the sitemap). All data comes from /api/admin after sign-in. */
function buildAdmin() {
  const p = { l: 'en', path: '/admin/careers/', title: 'Careers Admin | NAFEER DIGITAL', description: 'Private recruitment area for NAFEER DIGITAL staff: review internship applications, download documents and manage available seats.', noindex: true, bodyClass: 'admin', noBand: true };
  const main = `
<section class="section admin-section">
  <div class="container">
    <div class="admin-top"><div><p class="eyebrow">Recruitment</p><h1>Careers admin</h1></div><button class="btn btn-outline btn-sm" type="button" data-admin-logout hidden>Sign out</button></div>
    <noscript><p class="form-status is-error">Please enable JavaScript to use the admin.</p></noscript>
    <div class="admin-app" data-admin-app>
      <form class="form-card admin-login" data-admin-login hidden>
        <h2 class="form-title">Sign in</h2>
        <p class="form-intro">Authorised recruitment staff only.</p>
        <div class="field"><label for="admin-password">Password</label><input id="admin-password" name="password" type="password" autocomplete="current-password" required></div>
        <button class="btn btn-primary btn-block" type="submit">Sign in</button>
        <div class="form-status" role="alert" data-admin-login-status hidden></div>
      </form>
      <div class="admin-dash" data-admin-dash hidden>
        <div class="admin-warn" data-admin-warn hidden></div>
        <h2 class="admin-h2">Positions and seats</h2>
        <p class="admin-note">Seats are shown on the public pages and never change automatically. A position accepts applications only while it is open and has at least one seat.</p>
        <form class="admin-seats" data-admin-seats></form>
        <h2 class="admin-h2">Applications</h2>
        <div class="admin-tabs" role="tablist" data-admin-tabs></div>
        <div class="admin-grid">
          <div class="admin-list" data-admin-list></div>
          <div class="admin-detail" data-admin-detail><p class="admin-empty">Select an application to see the details.</p></div>
        </div>
      </div>
    </div>
  </div>
</section>`;
  return page(p, main)
    .replace(/<link rel="canonical"[^>]*>\n/, '')
    .replace('content="noindex, follow"', 'content="noindex, nofollow"')
    .replace('</head>', `<script src="/assets/js/admin.js?v=${VERSION}" defer></script>\n</head>`);
}

/* ---------------- CONTACT ---------------- */
function buildContact(l) {
  const t = T[l]; const c = C[l];
  const crumbs = [{ name: t.home, href: url.home(l) }, { name: t.contact, href: url.contact(l) }];
  const p = { l, path: url.contact(l), altPath: url.contact(other(l)), title: c.contactTitleMeta, description: c.contactDescMeta, crumbs, section: 'contact', bodyClass: 'contact', webPageType: 'ContactPage', noBand: true };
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
      if (seen.has(loc)) continue;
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

/* ---------------- run ---------------- */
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
}
write('404.html', build404());
write('admin/careers/index.html', buildAdmin());
write('sitemap.xml', buildSitemap());
write('robots.txt', `# NAFEER DIGITAL
User-agent: *
Allow: /
Disallow: /scripts/
Disallow: /admin/
Disallow: /api/

Sitemap: ${BASE}/sitemap.xml
`);
console.log(`Built ${LANGS.length * (3 + services.length + articlesMeta.length + work.length + 3 + POSITIONS.length)} pages, 404, admin, sitemap (${sitemap.length * 2 - 0} entries).`);
