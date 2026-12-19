#!/usr/bin/env node
/**
 * Writes the admin HTML shells (admin/index.html and admin/<page>/index.html).
 * Each shell is an empty page that loads the admin scripts; the UI is drawn by admin/assets/*.js.
 * Asset URLs carry a content hash so browsers pick up new versions after a deploy.
 * Usage: node scripts/admin/build-shells.js
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '../..');
const ADMIN = path.join(ROOT, 'admin');

const PAGES = {
  login: 'Sign in', 'accept-invite': 'Accept invitation', 'reset-password': 'Reset password',
  dashboard: 'Dashboard', leads: 'Leads', applications: 'Applications', vacancies: 'Vacancies', pages: 'Pages', services: 'Services',
  projects: 'Portfolio', articles: 'Blog', media: 'Media library', seo: 'SEO', publish: 'Publish', analytics: 'Analytics',
  activity: 'Activity log', team: 'Team', achievements: 'Achievements', roles: 'Roles & permissions', settings: 'Website settings', account: 'My account'
};
const SCRIPTS = ['core.js', 'auth.js', 'recruit.js', 'leads.js', 'cms.js', 'system.js'];
const ver = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(ADMIN, 'assets', f))).digest('hex').slice(0, 10);

function shell(page, title) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="same-origin">
<meta name="theme-color" content="#32131B">
<title>${title} · NAFEER Admin</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="stylesheet" href="/admin/assets/admin.css?v=${ver('admin.css')}">
${SCRIPTS.map(s => `<script src="/admin/assets/${s}?v=${ver(s)}" defer></script>`).join('\n')}
</head>
<body data-page="${page}">
<a class="visually-hidden" href="#main">Skip to content</a>
<div id="app"><div class="boot" role="status">Loading…</div></div>
<noscript><p style="padding:2rem;text-align:center">The NAFEER admin needs JavaScript. Please enable it and reload.</p></noscript>
</body>
</html>
`;
}

let n = 0;
for (const [page, title] of Object.entries(PAGES)) {
  const file = page === 'login' ? path.join(ADMIN, 'index.html') : path.join(ADMIN, page, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, shell(page, title));
  n++;
}
console.log(`Wrote ${n} admin pages.`);
