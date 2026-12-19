#!/usr/bin/env node
/**
 * Static QA for the built site: internal links/assets resolve, one H1, unique titles and
 * descriptions, images have alt + width/height, JSON-LD parses, hreflang/canonical sanity,
 * duplicate ids, sitemap URLs resolve, Arabic pages free of stray Latin words.
 * Usage: node scripts/qa.js
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://nafeerdigital.com';
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const SKIP = new Set(['scripts', 'node_modules', '.git', 'assets', 'admin', 'docs', 'server', 'supabase', 'api']);
const ALLOWED_LATIN = new Set(['NAFEER', 'DIGITAL', 'TAKO', 'Healthcare', 'Internship', 'Digital', 'Marketing', 'Google', 'WhatsApp', 'LinkedIn', 'Instagram', 'Facebook', 'TikTok', 'Meta', 'SEO', 'PPC', 'GA4', 'Search', 'Console', 'Tag', 'Manager', 'Looker', 'Studio', 'Gmail', 'Analytics', 'English', 'Ads', 'nafeerdigital', 'gmail', 'com', 'takoflexibles', 'takointernship', 'takodigitalmarketing', 'PDF', 'DOC', 'DOCX', 'JPG', 'JPEG', 'PNG', 'WEBP', 'Microsoft', 'Clarity', 'Supabase', 'Meet']);

const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) { if (!SKIP.has(f)) walk(full); }
    else if (f.endsWith('.html')) files.push(full);
  }
})(ROOT);

function redirectFor(p) {
  for (const r of cfg.redirects || []) {
    const re = new RegExp('^' + r.source.replace(/:path\*/, '(.*)') + '$');
    if (re.test(p)) return true;
  }
  return false;
}
function resolves(p) {
  p = decodeURIComponent(p.split('#')[0].split('?')[0]);
  if (!p) return true;
  if (redirectFor(p)) return true;
  const clean = p.replace(/\/+$/, '');
  const c = [path.join(ROOT, clean), path.join(ROOT, clean, 'index.html'), path.join(ROOT, clean + '.html')];
  return c.some(f => fs.existsSync(f) && fs.statSync(f).isFile());
}
const errors = []; const warn = [];
const titles = {}; const descs = {};
let checkedLinks = 0;
for (const file of files) {
  const rel = '/' + path.relative(ROOT, file);
  const html = fs.readFileSync(file, 'utf8');
  const isAr = /<html lang="ar"/.test(html);
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) errors.push(`${rel}: ${h1} h1 elements`);
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  if (!title) errors.push(`${rel}: missing title`); else (titles[title] = titles[title] || []).push(rel);
  if (!desc) errors.push(`${rel}: missing description`); else (descs[desc] = descs[desc] || []).push(rel);
  if (desc && (desc.length < 70 || desc.length > 175)) warn.push(`${rel}: description length ${desc.length}`);
  if (title && title.length > 75) warn.push(`${rel}: title length ${title.length}`);
  // ids
  const ids = {}; for (const m of html.matchAll(/\sid="([^"]+)"/g)) { if (ids[m[1]]) errors.push(`${rel}: duplicate id ${m[1]}`); ids[m[1]] = 1; }
  // anchors to same-page ids
  for (const m of html.matchAll(/href="#([^"]+)"/g)) if (!ids[m[1]]) errors.push(`${rel}: anchor #${m[1]} has no target`);
  // links & assets
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const u = m[1];
    if (/^(https?:|mailto:|tel:|data:|#)/.test(u)) { if (u.startsWith(BASE)) { checkedLinks++; if (!resolves(u.slice(BASE.length) || '/')) errors.push(`${rel}: broken absolute ${u}`); } continue; }
    checkedLinks++;
    const target = u.startsWith('/') ? u : path.posix.join(path.posix.dirname(rel), u);
    if (!resolves(target)) errors.push(`${rel}: broken link ${u}`);
  }
  for (const m of html.matchAll(/srcset="([^"]+)"/g)) for (const part of m[1].split(',')) { const u = part.trim().split(/\s+/)[0]; checkedLinks++; if (!resolves(u)) errors.push(`${rel}: broken srcset ${u}`); }
  // images
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    if (!/\salt="/.test(tag)) errors.push(`${rel}: img without alt ${tag.slice(0, 80)}`);
    if (!/\swidth="\d+"/.test(tag) || !/\sheight="\d+"/.test(tag)) errors.push(`${rel}: img without width/height ${tag.slice(0, 80)}`);
  }
  // JSON-LD
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch (e) { errors.push(`${rel}: invalid JSON-LD ${e.message}`); } }
  // canonical + hreflang
  const canon = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  const noindex = /noindex/.test(html.match(/<meta name="robots" content="([^"]+)"/)?.[1] || '');
  if (!noindex) {
    if (!canon) errors.push(`${rel}: missing canonical`);
    else if (!canon.startsWith(BASE) || !canon.endsWith('/')) errors.push(`${rel}: canonical not clean ${canon}`);
    else if (!resolves(canon.slice(BASE.length))) errors.push(`${rel}: canonical does not resolve`);
    for (const lang of ['en', 'ar', 'x-default']) if (!html.includes(`hreflang="${lang}"`)) errors.push(`${rel}: missing hreflang ${lang}`);
    if (!/og:locale" content="(en_US|ar_AR)"/.test(html)) errors.push(`${rel}: missing og:locale`);
  }
  // language purity for Arabic pages: visible text, alt, title, meta, aria-labels
  if (isAr) {
    const body = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ');
    const attrText = [...body.matchAll(/\s(?:alt|title|aria-label|placeholder|content)="([^"]*)"/g)].map(m => m[1]).filter(v => !/^(https?:|width=|index|noindex|summary|website|article|ar_AR|en_US|#|\d)/.test(v));
    const visible = body.replace(/<[^>]+>/g, ' ');
    const text = (visible + ' ' + attrText.join(' ')).replace(/&[a-z#0-9]+;/gi, ' ');
    // ignore the explicit language switcher label "English" and urls/emails
    const words = text.replace(/https?:\/\/\S+/g, ' ').replace(/\S+@\S+/g, ' ').match(/[A-Za-z][A-Za-z0-9-]*/g) || [];
    const bad = [...new Set(words.filter(w => !ALLOWED_LATIN.has(w)))];
    if (bad.length) errors.push(`${rel}: Latin words in Arabic page: ${bad.slice(0, 25).join(', ')}`);
  } else if (rel !== '/404.html') {
    const visible = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');
    const ar = visible.match(/[\u0600-\u06FF]+/g) || [];
    const allowedAr = ['العربية', 'نفير', 'الرقمي'];
    const badAr = [...new Set(ar.filter(w => !allowedAr.includes(w)))];
    if (badAr.length) errors.push(`${rel}: Arabic words in English page: ${badAr.slice(0, 10).join(' ')}`);
  }
}
for (const [t, list] of Object.entries(titles)) if (list.length > 1) errors.push(`Duplicate title "${t}": ${list.join(', ')}`);
for (const [d, list] of Object.entries(descs)) if (list.length > 1) errors.push(`Duplicate description: ${list.join(', ')}`);
// sitemap
const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
for (const l of locs) if (!resolves(l.slice(BASE.length))) errors.push(`sitemap: ${l} does not resolve`);
const canonicals = files.map(f => (fs.readFileSync(f, 'utf8').match(/<link rel="canonical" href="([^"]+)"/) || [])[1]).filter(Boolean);
for (const c of canonicals) if (!locs.includes(c)) errors.push(`canonical missing from sitemap: ${c}`);
if (!/Sitemap: https:\/\/nafeerdigital\.com\/sitemap\.xml/.test(fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8'))) errors.push('robots.txt missing sitemap line');

console.log(`Checked ${files.length} HTML files, ${checkedLinks} internal references, ${locs.length} sitemap URLs.`);
if (warn.length) console.log('Warnings:\n  ' + warn.join('\n  '));
if (errors.length) { console.log(`ERRORS (${errors.length}):\n  ` + errors.join('\n  ')); process.exit(1); }
console.log('All checks passed.');
