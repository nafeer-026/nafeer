# Deploying the NAFEER DIGITAL admin

Architecture: the public site stays static on Vercel. One serverless function (`api/index.js` → `server/`) serves every `/api/*` route; data, sign-in and files live in Supabase (project `nafeer-admin`, ref `mjraetueckvewcrbbpts`, Singapore). On every deploy Vercel runs `node scripts/build_site.js && node scripts/admin/build-shells.js`; when `SUPABASE_URL` is set the site is built from the **published** CMS content, otherwise from the files in `scripts/site/`. "Publish to website" in the admin calls a Vercel Deploy Hook to run that build.

## 1. Vercel plan

The Vercel Terms of Service limit the Hobby plan to "personal or non-commercial use" (https://vercel.com/legal/terms, section 4). nafeerdigital.com is a business site, so **Vercel Pro (US$20 per developer seat / month) is advised**. Pro also gives longer runtime logs, team access and more frequent cron jobs. Everything below works on both plans.

## 2. Environment variables (Vercel → Project → Settings → Environment Variables)

Set them for **Production** (the build needs them too, so tick Production for "Build and Runtime"). Leave them off Preview unless you want preview deployments to use the live database.

| Variable | Required | Value |
|---|---|---|
| `SUPABASE_URL` | yes | `https://mjraetueckvewcrbbpts.supabase.co` |
| `SUPABASE_SERVICE_KEY` | yes | Supabase → Project Settings → API Keys → **secret** key (`sb_secret_…`). Server only, never in the browser or in git. Mark as *Sensitive*. |
| `SUPABASE_ANON_KEY` | yes | Same page → **publishable** key (`sb_publishable_…`). Used for user-scoped sign-in calls. |
| `SESSION_SECRET` | optional | Encrypts the session cookie. If unset, derived from the service key (see below). If set: random, at least 32 characters (`openssl rand -base64 48`). Changing it signs everyone out. |
| `SITE_URL` | yes | `https://nafeerdigital.com` (used for Origin checks and the links in invitation/reset emails). |
| `VERCEL_DEPLOY_HOOK_URL` | yes | The deploy hook URL from step 3. Without it "Publish to website" answers that publishing is not set up (changes are still saved). |
| `CRON_SECRET` | optional (recommended) | Random string (16+ characters). When set, Vercel sends `Authorization: Bearer <CRON_SECRET>` to `/api/cron/scheduled/` and only that is accepted. If unset, see below. |
| `GA4_PROPERTY_ID`, `GA4_CLIENT_EMAIL`, `GA4_PRIVATE_KEY` | optional | Google Analytics 4 reports inside the admin (see docs/ADMIN_GUIDE.md → Analytics). Paste the private key with its `\n` line breaks. |
| `CLARITY_PROJECT_ID` | optional | Microsoft Clarity project ID used at build time for the tracking tag on public pages (set: `zv9qxe5dwp`). *Website settings → Tracking* overrides it; empty in both = no tag. |
| `CLARITY_API_TOKEN` | optional | Clarity Data Export API token (Clarity → Settings → Data Export) for the Clarity panel on *Analytics*. 10 requests/day limit; results cached 6 h. |
| `GSC_SERVICE_ACCOUNT_JSON` | optional | Google service-account JSON key (raw or base64) with Restricted access to the Search Console property, for the rankings panels. |
| `GSC_SITE_URL` | optional | Search Console property, default `sc-domain:nafeerdigital.com` (or `https://www.nafeerdigital.com/`). |
| `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` | optional | Google OAuth web client (Google Cloud project `nafeer-admin` → APIs & Services → Credentials) for *Website settings → Integrations → Connect Google* (Gmail send + Calendar/Meet for interviews). Enable the Gmail API and Google Calendar API. Authorised redirect URIs: `https://www.nafeerdigital.com/api/admin/google/callback` and `https://nafeerdigital.com/api/admin/google/callback`. Scopes: `gmail.send`, `calendar.events`, `openid`, `email`. In *testing* mode only listed test users (nafeerdigital@gmail.com) can connect and tokens expire after 7 days (the admin then shows *Reconnect Google*). The refresh token is stored AES-256-GCM-encrypted in `site_settings._google_account` with a key derived from the session secret; changing `SESSION_SECRET` / the Supabase secret key means connecting Google again. |
| `GOOGLE_OAUTH_REDIRECT_URI` | optional | Force one redirect URI (default: the host the admin is open on, www or apex). |
| `INSIGHTS_CACHE_HOURS` | optional | How long Clarity / Search Console results are saved (default 6). |
| `VERCEL_WEB_ANALYTICS` | optional | `1` if Vercel Web Analytics is enabled (the admin then points to it). |
| `INVITE_DELIVERY` | optional | `link` to show one-time invitation links instead of sending emails (useful before SMTP is set up). Default `email`, with automatic fallback to a link if sending fails. |
| `SESSION_IDLE_MINUTES`, `SESSION_ABSOLUTE_MINUTES` | optional | Defaults 60 and 720. |
| `LOGIN_LOCKOUT_THRESHOLD`, `LOGIN_LOCKOUT_MINUTES` | optional | Defaults 5 failures / 15 minutes. |

Never set `ADMIN_INSECURE_COOKIES` in Vercel (local development only).

**Minimum set** (current production): `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_ANON_KEY`, `SITE_URL`, `VERCEL_DEPLOY_HOOK_URL`. The two secrets are then derived:

- **Session secret** = HKDF-SHA256(`SUPABASE_SERVICE_KEY`, empty salt, info `nafeer-session-v1`), 32 bytes as hex. It is stable across deploys and instances and never leaves the server. Rotating the Supabase secret key changes it, which signs everyone out (harmless; they sign in again).
- **Cron secret** = HKDF-SHA256(`SUPABASE_SERVICE_KEY`, info `nafeer-cron-v1`). A request with `Authorization: Bearer <derived value>` is accepted. However, Vercel only sends that header when `CRON_SECRET` is set as an env variable, so while `CRON_SECRET` is **unset** the cron route also accepts Vercel's cron markers (`x-vercel-cron` header or user-agent `vercel-cron/1.0`). Those markers can be imitated by anyone, so the scheduled job is designed to be harmless and idempotent: it never changes content, it only triggers a rebuild when a scheduled post's time has passed since the last successful publish, it does nothing if a publish started in the last 15 minutes, and it runs at most 6 times a day.
- Explicit env values always override the derived ones. As soon as `CRON_SECRET` is set, the marker headers are refused and only the Bearer secret works. Setting both secrets explicitly is the stronger option when Vercel allows it.

## 3. Deploy hook

Vercel → Project → Settings → Git → **Deploy Hooks** → name `admin-publish`, branch `main` → Create. Copy the URL into `VERCEL_DEPLOY_HOOK_URL`. Treat it like a password (anyone with it can trigger a rebuild).

## 4. Cron

`vercel.json` already declares a daily cron (`0 0 * * *`, 08:00 Malaysia) for `/api/cron/scheduled/`, which publishes blog posts whose scheduled time has passed. When `CRON_SECRET` is set, Vercel adds `Authorization: Bearer $CRON_SECRET` automatically; without it the route relies on Vercel's cron markers (see step 2). Hobby allows daily crons only; on Pro you can change the schedule to hourly (`0 * * * *`).

## 5. Supabase Auth settings (dashboard → Authentication)

- **URL Configuration**: Site URL `https://nafeerdigital.com`; Redirect URLs: `https://nafeerdigital.com/admin/*`.
- **Sign In / Providers**: turn **off** "Allow new users to sign up" (team members are only created by invitation). Keep Email enabled; other providers off.
- **Multi-Factor**: TOTP (authenticator app) enabled (default).
- **Emails → SMTP Settings**: enable **custom SMTP** (e.g. Google Workspace, Zoho, Brevo, Resend) with a sender such as `no-reply@nafeerdigital.com`. Supabase's built-in mailer only sends a few emails per hour and only to project members, so invitations and password resets need custom SMTP. Optionally customise the Invite and Reset Password templates (they must keep `{{ .ConfirmationURL }}`).
- **Rate limits**: defaults are fine.

## 6. Database migrations

Apply in order (Supabase → SQL editor, or `supabase db push`). All four are already applied to `mjraetueckvewcrbbpts`:

1. `supabase/migrations/0001_admin_foundation.sql` — tables, RLS (deny all to anon/authenticated), append-only activity log trigger, one-Super-Admin index.
2. `supabase/migrations/0002_seed_roles_permissions.sql` — 37 permissions, 6 default roles, storage buckets (`applicant-docs` private, `public-media` public).
3. `supabase/migrations/0003_service_role_grants.sql` — grants for the API role; activity log stays insert/select only.
4. `supabase/migrations/0004_admin_runtime.sql` — sessions, rate limits, CMS/recruitment columns, reporting functions, `ON DELETE SET NULL` history links.

5. `supabase/migrations/0005_vacancy_seats.sql` — available seats column for vacancies (optional; until applied, seats live in `vacancies.seo.seats`).
6. `supabase/migrations/0006_achievements.sql` — `achievements` table, `achievements.view` / `achievements.manage` permissions (granted to Co-Founder and HR Manager), copies achievements saved before the migration from `site_settings._achievements`. Optional: the admin works without it.

7. `supabase/migrations/0007_assessment_stage.sql` — allows the `assessment` application status (moves overlay stages from `site_settings._application_stages` into the table), counts it in the vacancy report, adds `recruitment.interview`, `seo.view` (and `analytics.view` if missing) and the starter roles Analytics Viewer, Applications Viewer, Interviewer. Optional: without it the assessment stage is kept as an overlay and the build adds the permissions/roles.

8. `supabase/migrations/0008_leads.sql` — `leads` table (website enquiries, RLS on, service role only), copies leads saved before the migration from `site_settings._leads`, adds `leads.view` / `leads.manage` (Co-Founder both, Marketing Manager view) and the starter role *Leads Manager*. Optional: without it leads are kept in `site_settings._leads` (newest 3,000) and the build adds the permissions/role.

Migrations 0005, 0006, 0007 and 0008 are not applied yet; run them in the Supabase SQL editor when convenient. The production build also inserts the newer permissions (achievements, recruitment.interview, seo.view, leads.view, leads.manage) and the starter roles on its own (`scripts/admin/ensure-permissions.js`, insert-only: existing roles are never changed).

Security headers: public pages get a strict CSP with `frame-ancestors 'none'` and `X-Frame-Options: DENY`; `/admin/` has its own CSP (`script-src 'self'`, `connect-src 'self'`, `frame-src 'self' blob:`, `object-src blob:` so CVs show inline from a same-origin blob) and `X-Frame-Options: SAMEORIGIN`. Interview/assessment data and sent rejection/offer emails are kept in `site_settings._recruitment`; email templates in `site_settings._email_templates`; the automatic receipt switch in `site_settings._recruitment_settings`; the receipt outcome per application in `applications.answers.receipt_email`.

Public endpoints: `POST /api/apply/` (careers forms) and `POST /api/lead/` (contact / quote forms; JSON; Origin check, honeypot `website`, rate limits in `rate_events` buckets `lead_ip` 8/hour and `lead_contact` 5/day). The automatic “We received your application” email uses the Google connection (Gmail send) set up in *Integrations*; without it applications still succeed and the admin shows “Receipt email not sent”.

Content import (already done; idempotent): `node scripts/admin/import-content.js`.

## 7. Rollout order

1. Supabase Auth settings (step 5), including custom SMTP.
2. Vercel environment variables (step 2; the minimum set is enough) and the deploy hook (step 3).
3. Create the first Super Admin locally: `node scripts/admin/create-super-admin.js owner@… --name "…"` (docs/ADMIN_GUIDE.md). Sign in later, after deploy, and enable 2FA.
4. Merge the `hark/admin-foundation` branch into `main` (open a PR first: Vercel builds a preview without the env vars, which serves the static site from local files; check it).
5. Production deploy runs. Check: `https://nafeerdigital.com/admin/` shows the sign-in page; `https://nafeerdigital.com/api/vacancies/` returns JSON; the careers page form submits (send one real test application, then delete it in the admin).
6. Sign in as Super Admin → change password → turn on 2FA → invite the co-founder and staff.
7. Make a small content change, click **Publish to website**, and confirm it appears after 1–2 minutes.
8. Set up backups (`scripts/admin/backup.sh`) and, optionally, GA4 reports.

Rollback: Vercel → Deployments → previous production deployment → *Instant Rollback*. The database is unaffected by rollbacks.

## 8. Local development

```bash
SUPABASE_URL=… SUPABASE_SERVICE_KEY=… SUPABASE_ANON_KEY=… \
SITE_URL=http://localhost:4173 ADMIN_INSECURE_COOKIES=1 node scripts/serve.js 4173
```

Then open http://localhost:4173/admin/. Tests: `node scripts/admin/test.js` (offline) and `ADMIN_TEST_LIVE=1 … node scripts/admin/test.js` (end-to-end against Supabase, cleans up after itself; add `SUPABASE_ACCESS_TOKEN` so it can also remove its activity-log rows). Behind an outbound HTTP proxy, add `NODE_USE_ENV_PROXY=1 NO_PROXY=localhost,127.0.0.1`.
