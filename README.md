# NAFEER DIGITAL | نفير الرقمي

Bilingual (English and Arabic) website for NAFEER DIGITAL, a digital marketing agency based in Malaysia.

- Live site: https://nafeerdigital.com
- Hosting: Vercel (static files, no framework, no build step on Vercel). The only server code is the careers API in `api/` (Vercel Functions, detected automatically).
- Languages: English at `/` and `/en/...`, Arabic (RTL) at `/ar/...`

The HTML in this repository is **generated**. Edit the sources in `scripts/`, run the build, and commit both the sources and the generated pages.

## Quick start

Requirements: Node.js 18 or newer. The site build needs no npm packages; run `npm install` only if you want to work on the careers API against a real Vercel Blob store.

```bash
node scripts/build_site.js && node scripts/qa.js   # build every page, then check it
node scripts/serve.js 4173                          # preview at http://localhost:4173
node scripts/test_api.js                            # careers API tests (no network, temporary local store)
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
    careers.js         Careers page, the two internship positions and the application form (EN + AR).
  test_api.js          Tests for the careers API (validation + end-to-end against a local store).
api/                   Vercel Functions for careers (see "Careers and internships" below).
  _lib/positions.js    The two positions (slug, EN/AR title, default seats). Shared with the site build.
    icons.js           Inline SVG icons.
assets/
  css/site.css         The design system (tokens, components, LTR/RTL layout).
  js/site.js           Navigation, language switch, contact form (WhatsApp / email hand-off), reveals,
                       careers seat badges and the application form.
  js/admin.js          The careers admin screen (/admin/careers/).
  fonts/               Self-hosted Plus Jakarta Sans (Latin) and Cairo (Arabic) woff2 subsets.
  images/              Brand, blog, work and illustration assets. Share images: images/brand/og-en.jpg, og-ar.jpg.
index.html, en/, ar/, 404.html, sitemap.xml, robots.txt   Generated output (do not edit by hand).
admin/careers/         Generated admin page (noindex, not in the sitemap).
vercel.json            Clean URLs, redirects from the old site, security headers, cache rules, function limits.
package.json           Declares @vercel/blob for the API functions (no build script, so Vercel still serves the files as they are).
```

## Pages

| Section  | English                      | Arabic                       |
|----------|------------------------------|------------------------------|
| Home     | `/`                          | `/ar/`                       |
| Services | `/en/services/` + 13 pages   | `/ar/services/` + 13 pages   |
| Insights | `/en/blog/` + 13 articles    | `/ar/blog/` + 13 articles    |
| Work     | `/en/work/` + 3 projects     | `/ar/work/` + 3 projects     |
| Contact  | `/en/contact/`               | `/ar/contact/`               |
| Careers  | `/en/careers/` + 2 positions | `/ar/careers/` + 2 positions |

Position pages: `/en/careers/social-media-content-creator/`, `/en/careers/business-development-executive/` and the same paths under `/ar/`. The careers admin is at `/admin/careers/` (private, noindex).

Every page has an equivalent in the other language, linked with `hreflang` (`en`, `ar`, `x-default`) and the language switch.

## Common edits

- **Change copy on a service, article or project:** edit the matching file in `scripts/site/`, then rebuild.
- **Add an article:** add an entry to `articles_meta.js`, its body to `articles_en.js` and `articles_ar.js`, and a cover image at `assets/images/blog/<slug>.webp` (1200×670) plus `<slug>-640.webp`. Rebuild; the blog hubs, related links and sitemap update automatically.
- **Add a service:** add an entry to `services.js` with both languages, then rebuild.
- **Change the share images:** edit `scripts/make_og.py` and run `python3 scripts/make_og.py`.
- **Bump the build date or version** (`BUILD_DATE` is the default sitemap `lastmod`; `VERSION` cache-busts the CSS and JS): `BUILD_DATE` and `VERSION` at the top of `build_site.js`.

## Careers and internships

The careers page (`/en/careers/`, `/ar/careers/`) presents the internship programme and links to one page per position. Each position page has its own one-page application form showing the position title. Copy lives in `scripts/site/careers.js`; the positions themselves (slug, titles, default seats) live in `api/_lib/positions.js` so the pages and the API always agree.

What the owner has stated and the pages repeat: the internship is **unpaid**, lasts **3 months**, and every intern who completes it receives a **certificate** and a **recommendation letter** (samples: `assets/images/careers/sample-certificate.webp`, `sample-recommendation-letter-v2.webp`; never edit these files). Do not add paid work, guaranteed jobs or other benefits unless they are confirmed.

### How an application flows

1. The applicant fills in the form. Required: full name, email, WhatsApp/phone, CV (PDF preferred; DOC/DOCX accepted, max 4 MB), photograph (JPG/JPEG/PNG, max 3 MB), motivation (max 500 characters), privacy consent. Optional: country, LinkedIn, portfolio link, comments.
2. The browser uploads the CV and the photo one at a time to `POST /api/upload/?kind=cv|photo`. The function checks the extension **and** the file signature, enforces the size limit, stores the file in Vercel Blob under an unguessable path (`careers/uploads/<month>/<random>/…`, private access) and returns a signed token valid for 2 hours. One file per request keeps every request under Vercel's 4.5 MB body limit, which is why the CV limit is 4 MB.
3. The form posts the fields and the two tokens to `POST /api/apply/`. The function validates every field again, checks that the position is open and has seats, stores the application as JSON in Blob (`careers/applications/<position>/<id>.json`, private), and emails the recruitment team through Resend with a link to the admin. Files are not attached to the email.
4. The applicant sees: "Thank you for your interest in NAFEER DIGITAL! Your application has been successfully received. Our recruitment team will review your application and contact you if you are shortlisted." (Arabic equivalent on the Arabic pages.)

Spam and abuse: a hidden honeypot field (filled = silently ignored), a best-effort rate limit per IP (uploads 20/hour, applications 6/hour, admin sign-in 8 per 15 minutes; counted per function instance), same-origin checks on all POSTs.

If Resend is not configured (or fails), the application is still stored and the browser sends a short notice with the applicant's details and the admin link to the site's existing Web3Forms inbox instead. If Blob storage or `ADMIN_SECRET` is missing, the API answers `503` and the form shows WhatsApp and email as alternatives.

### Seats and open/closed

`GET /api/positions/` returns each position's available seats and whether it accepts applications. The pages show the static text "4–5 Available Seats" and replace it with the live value as soon as the API answers. Seats are stored in `careers/config.json` in Blob; until an admin saves them, each position defaults to 5 seats and open. **Seats never change automatically** when applications arrive: the team edits them in the admin. A position accepts applications only while it is open **and** has at least 1 seat; otherwise the badge reads "Applications Closed", the form is disabled and the API rejects submissions.

### Vercel setup (one time)

1. **Storage → Blob → Create store**, choose **Private** access, and connect it to this project (all environments). This adds `BLOB_READ_WRITE_TOKEN` automatically. If you only have a public store, also set `BLOB_ACCESS=public` (files stay at unguessable paths and are only linked through the admin).
2. **Settings → Environment Variables**:

| Variable | Required | What it is |
|---|---|---|
| `BLOB_READ_WRITE_TOKEN` | yes | Added by connecting the Blob store. |
| `ADMIN_PASSWORD` | yes | Password for `/admin/careers/` (at least 8 characters; use a long passphrase). |
| `ADMIN_SECRET` | yes | Random string of 32+ characters used to sign the admin session cookie and upload tokens, e.g. `openssl rand -hex 32`. Changing it signs everyone out. |
| `RESEND_API_KEY` | recommended | API key from resend.com for notification emails. |
| `RECRUITMENT_EMAIL` | recommended | Where notifications go (comma-separate several addresses). |
| `RESEND_FROM` | optional | Sender, e.g. `NAFEER DIGITAL Careers <careers@nafeerdigital.com>` once the domain is verified in Resend. Default `onboarding@resend.dev` only delivers to the Resend account owner's address. |
| `SITE_URL` | optional | Base URL used in email links (default: the request's host). |
| `BLOB_ACCESS` | optional | `private` (default) or `public`, matching the store. |

3. Redeploy. Vercel installs `@vercel/blob` from `package.json` and turns each file in `api/` into a function; there is no build command and the HTML is still served exactly as committed. Keep the project's Framework Preset on **Other** with no build command.

### Using the admin

Open `https://nafeerdigital.com/admin/careers/` and sign in with `ADMIN_PASSWORD` (session lasts 8 hours, httpOnly cookie).

- **Positions and seats:** set the available seats and tick or untick "Open for applications" for each position, then **Save**. Public pages update within about a minute.
- **Applications:** choose a position tab, click an applicant to see their details, photo preview and motivation, and use **Download CV** / **Download photo**. Email links in notifications open the right application directly.
- **Delete application** removes the record and its files permanently (use it when a candidate asks, or after the recruitment round).

### Local development of the API

```bash
CAREERS_LOCAL_STORE=/tmp/careers ADMIN_SECRET=dev-secret-0123456789 ADMIN_PASSWORD=devpassword node scripts/serve.js 4173
```

`serve.js` runs `api/*.js` for `/api/...` requests; `CAREERS_LOCAL_STORE` stores everything on disk instead of Vercel Blob, so no network or npm install is needed. `node scripts/test_api.js` runs the validation and end-to-end tests the same way.

## SEO

- Canonical domain `https://nafeerdigital.com`, clean trailing-slash URLs, one `<h1>` per page.
- Unique titles and meta descriptions in both languages, Open Graph and Twitter cards with language-specific share images.
- JSON-LD: `Organization`/`ProfessionalService`, `WebSite`, `WebPage`/`CollectionPage`, `BreadcrumbList`, `Service`, `FAQPage`, `Article`.
- `sitemap.xml` lists every indexable page with its `hreflang` alternates; the 404 page and the careers admin are `noindex` and left out.
- Old URLs from the previous site redirect permanently through `vercel.json`.

## Quality checks

`node scripts/qa.js` fails the run on errors and prints warnings. It checks that internal links and assets resolve (following `vercel.json` redirects), each page has exactly one H1, titles and descriptions are present and unique, images have `alt`, `width` and `height`, JSON-LD parses, canonical and `hreflang` are consistent, ids are unique, sitemap URLs resolve, and Arabic pages contain no stray Latin words beyond an allow-list of brand and product names. It warns on descriptions outside 70–175 characters and titles over 75.

## Deploying

Vercel serves the repository root as static files. Open a pull request: Vercel builds a preview for the branch. Merging to `main` deploys production. Always run the build and QA (and `node scripts/test_api.js` when you touch `api/`) before committing so the generated HTML matches the sources. Set the careers environment variables above before the careers form can accept applications.

## Owner input still needed

- Client testimonials and documented results (none are shown until real ones are supplied).
- Social profile links, Google Analytics 4 measurement ID, and the author name shown on articles.
- Confirmation of the PPC / Google Ads offering, and whether the logo colours should be aligned with the site palette.
