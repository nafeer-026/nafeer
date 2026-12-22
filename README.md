# NAFEER DIGITAL | نفير الرقمي

Bilingual (English and Arabic) website for NAFEER DIGITAL, a digital marketing agency based in Malaysia.

- Live site: https://nafeerdigital.com
- Hosting: Vercel (static pages + one serverless function for the admin API), Supabase for the admin data
- Languages: English at `/` and `/en/...`, Arabic (RTL) at `/ar/...`

The HTML in this repository is **generated**. Edit the sources in `scripts/`, run the build, and commit both the sources and the generated pages.

## Quick start

Requirements: Node.js 18 or newer. No npm packages are needed.

```bash
node scripts/build_site.js && node scripts/qa.js   # build every page, then check it
node scripts/serve.js 4173                          # preview at http://localhost:4173
```

`serve.js` mimics the Vercel config in `vercel.json` (clean URLs, trailing slashes, redirects and the custom 404), so links behave locally the way they do in production.

## Project layout

```
scripts/
  build_site.js        Static site generator: layout, head/SEO tags, JSON-LD, every page template,
                       sitemap.xml and robots.txt. Also holds the page copy for the home, hub,
                       contact and 404 pages (C.en / C.ar).
  qa.js                Static checks on the built output (see "Quality checks").
  serve.js             Local preview server that follows vercel.json.
  make_og.py           Regenerates the social share images (Pillow + libraqm, fontTools, brotli).
  site/
    i18n.js            Shared interface strings for EN and AR: nav, footer, buttons, form text.
    services.js        The 13 service pages (EN + AR copy, deliverables, FAQs, related services).
    articles_meta.js   Article list: slug, dates, category, reading time, related services.
    articles_en.js     Article bodies in English.
    articles_ar.js     Article bodies in Arabic (written for Arabic readers, not machine translated).
    work.js            The published TAKO projects: only observable facts, no invented metrics.
    icons.js           Inline SVG icons.
assets/
  css/site.css         The design system (tokens, components, LTR/RTL layout).
  js/site.js           Navigation, language switch, contact form (WhatsApp / email hand-off), reveals.
  fonts/               Self-hosted Plus Jakarta Sans (Latin) and Cairo (Arabic) woff2 subsets.
  images/              Brand, blog, work and illustration assets. Share images: images/brand/og-en.jpg, og-ar.jpg.
index.html, en/, ar/, 404.html, sitemap.xml, robots.txt   Generated output (do not edit by hand).
vercel.json            Clean URLs, redirects from the old site, security headers, cache rules.
```

## Pages

| Section  | English                      | Arabic                       |
|----------|------------------------------|------------------------------|
| Home     | `/`                          | `/ar/`                       |
| Services | `/en/services/` + 13 pages   | `/ar/services/` + 13 pages   |
| Insights | `/en/blog/` + 13 articles    | `/ar/blog/` + 13 articles    |
| Work     | `/en/work/` + 3 projects     | `/ar/work/` + 3 projects     |
| Contact  | `/en/contact/`               | `/ar/contact/`               |
| About    | `/en/about/`                 | `/ar/about/`                 |

Every page has an equivalent in the other language, linked with `hreflang` (`en`, `ar`, `x-default`) and the language switch.

## Common edits

- **Change copy on a service, article or project:** edit the matching file in `scripts/site/`, then rebuild.
- **Add an article:** add an entry to `articles_meta.js`, its body to `articles_en.js` and `articles_ar.js`, and a cover image at `assets/images/blog/<slug>.webp` (1200×670) plus `<slug>-640.webp`. Rebuild; the blog hubs, related links and sitemap update automatically.
- **Add a service:** add an entry to `services.js` with both languages, then rebuild.
- **Change the share images:** edit `scripts/make_og.py` and run `python3 scripts/make_og.py`.
- **Bump the build date or version** (`BUILD_DATE` is the default sitemap `lastmod`; `VERSION` cache-busts the CSS and JS): `BUILD_DATE` and `VERSION` at the top of `build_site.js`.

## SEO

- Canonical domain `https://nafeerdigital.com`, clean trailing-slash URLs, one `<h1>` per page.
- Unique titles and meta descriptions in both languages, Open Graph and Twitter cards with language-specific share images.
- JSON-LD: `Organization`/`ProfessionalService`, `WebSite`, `WebPage`/`CollectionPage`, `BreadcrumbList`, `Service`, `FAQPage`, `Article`.
- `sitemap.xml` lists every indexable page with its `hreflang` alternates; the 404 page is `noindex`.
- Old URLs from the previous site redirect permanently through `vercel.json`.
- Entity: one `Organization` (`/#organization`) and founder `Person` (`/#founder`) on every page; founder, social profiles (`SAME_AS`) and the IndexNow key live in `scripts/site/about.js`. Blog posts are `BlogPosting` with the founder as author.
- AI visibility: `llms.txt` and `llms-full.txt` are generated by the build; `robots.txt` explicitly allows AI and search crawlers. Answer-first service copy and extra FAQs are in `scripts/site/aeo.js`.

## Quality checks

`node scripts/qa.js` fails the run on errors and prints warnings. It checks that internal links and assets resolve (following `vercel.json` redirects), each page has exactly one H1, titles and descriptions are present and unique, images have `alt`, `width` and `height`, JSON-LD parses, canonical and `hreflang` are consistent, ids are unique, sitemap URLs resolve, and Arabic pages contain no stray Latin words beyond an allow-list of brand and product names. It warns on descriptions outside 70–175 characters and titles over 75.

## Admin system

A private admin at `/admin/` manages recruitment (vacancies, applications from the careers form, CVs), website content (pages, services, portfolio, blog, media, SEO, settings), the team and their roles, an append-only activity log and analytics.

- Backend: one Vercel serverless function (`api/index.js` → `server/`) talking to Supabase (Postgres, Auth with 2FA, private storage). Permissions are checked on the server on every request (deny by default).
- Admin UI: plain JavaScript in `admin/assets/` (`core.js`, `auth.js`, `recruit.js`, `cms.js`, `system.js`) with HTML shells generated by `node scripts/admin/build-shells.js`.
- Database: `supabase/migrations/0001`–`0004`.
- Publishing: the admin triggers a Vercel Deploy Hook; the build reads published content from Supabase when `SUPABASE_URL` is set (`node scripts/build_site.js --local` forces the files in `scripts/site/`).
- Scripts: `scripts/admin/create-super-admin.js` (first owner account), `import-content.js` (seed the CMS from the files), `test.js` / `test-live.js` (offline + end-to-end tests), `backup.sh` (database backup).

Guides: [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md) (using the admin) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (environment variables, Supabase settings, rollout).

## Careers (internship positions)

- `/en|ar/careers/` landing plus one page per position: `/careers/social-media-content-creator/` and `/careers/business-development-executive/` (copy in `scripts/site/careers.js`, slugs/titles in `scripts/site/positions.js`). All positions are 100% remote, unpaid, 3 months.
- Each position page has its own one-page form that posts to `POST /api/apply` with `vacancy=<slug>`. Applications, CVs and photos land in **Admin → Applications** (files in the private `applicant-docs` bucket; Preview/Download from the application page).
- Each slug is a row in **Admin → Vacancies**. "Available seats" there (text, e.g. `4–5`) is shown as "N Available Seats" and never changes automatically. **Close** stops applications (the form shows "closed"); **Reopen** (publish) opens them again.
- The production build creates the two vacancy rows if they are missing (`scripts/admin/ensure-vacancies.js`). Seats live in `vacancies.seats` after migration `0005_vacancy_seats.sql`; before it they are kept in `vacancies.seo.seats`.

## Deploying

Vercel builds the static pages (from the Supabase CMS when configured) and serves the admin API from `api/index.js`. Open a pull request: Vercel builds a preview for the branch. Merging to `main` deploys production. Always run the build and QA before committing so the generated HTML matches the sources.

## Owner input still needed

- Client testimonials and documented results (none are shown until real ones are supplied).
- Social profile links, Google Analytics 4 measurement ID, and the author name shown on articles.
- Confirmation of the PPC / Google Ads offering, and whether the logo colours should be aligned with the site palette.
