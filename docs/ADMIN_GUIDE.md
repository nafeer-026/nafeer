# NAFEER DIGITAL Admin — Guide

The admin lives at **https://nafeerdigital.com/admin/**. It manages recruitment (vacancies and applications), the website content (pages, services, portfolio, blog, media, SEO, settings) and the team who can sign in. It is hidden from search engines (`noindex`, `X-Robots-Tag`, `robots.txt`) and every request is checked on the server: the browser never talks to the database directly.

Contents: [Access](#access) · [First Super Admin](#create-the-first-super-admin) · [Inviting people](#invite-the-co-founder-and-employees) · [Roles](#roles-and-custom-permissions) · [Applications](#applications) · [Vacancies](#vacancies) · [Content](#content-pages-services-portfolio-blog) · [SEO](#seo) · [Media](#media) · [Publishing](#publishing) · [Analytics](#analytics) · [Activity log](#activity-log) · [Backups](#backups) · [Maintenance](#maintenance)

---

## Access

- Sign in at `/admin/` with your email and password. Team members cannot sign up; they must be invited.
- **Two-factor authentication** (authenticator app): turn it on under *My account*. Strongly recommended for everyone who can see applicant data. If someone loses their phone, the Super Admin uses *Team → Reset 2FA*.
- **Forgot password**: the link on the sign-in page emails a reset link (only to active team members).
- Sessions end after **60 minutes of inactivity** or **12 hours** in total. Changing your password signs out your other sessions.
- **Lockout**: 5 wrong passwords within 15 minutes lock the account for 15 minutes.
- Suspending, removing or changing someone's roles takes effect on their **next click**.

## Create the first Super Admin

The Super Admin is the owner account: it can do everything, cannot be suspended or edited by others, and there can only be one. It is created once from a computer with Node.js 18+:

```bash
git clone https://github.com/nafeer-026/nafeer.git && cd nafeer
SUPABASE_URL=https://mjraetueckvewcrbbpts.supabase.co \
SUPABASE_SERVICE_KEY=<secret key from Supabase → Project Settings → API Keys> \
SITE_URL=https://nafeerdigital.com \
node scripts/admin/create-super-admin.js owner@example.com --name "Owner Name"
```

- It prints a **temporary password once**. Sign in at `/admin/`, change it under *My account*, then turn on two-factor authentication.
- Add `--invite` to send an invitation email instead (needs working Supabase email/SMTP; if sending fails, a one-time link is printed).
- The script refuses to run if a Super Admin already exists. Never commit or share the secret key.

## Invite the co-founder and employees

*Team → Invite member*: enter the email, name and one or more roles. The person receives an email, opens the link, chooses a password (12+ characters, letters and numbers) and is signed in.

- If the email cannot be sent (for example before custom SMTP is set up), the admin shows a **one-time invitation link** to send them privately. You can also set `INVITE_DELIVERY=link` in Vercel to always get links instead of emails.
- *Resend invite* is available while the status is *Invited*.
- **Suspend** signs them out everywhere and blocks sign-in; **Reactivate** restores access. **Remove** deletes their account (their history in the activity log stays).
- Suggested setup: the co-founder gets the **Co-Founder** role. Give `users.manage` / `roles.manage` (team administration) only to people who truly need it: only the Super Admin can grant those.

## Roles and custom permissions

Permissions are deny-by-default: a member can only do what one of their roles allows. Default roles:

| Role | Can |
|---|---|
| Co-Founder | Everything except team/role administration and the activity log (sees the team list). |
| HR Manager | All applications (incl. CVs, export, archive/delete) and vacancies. |
| Recruitment Assistant | Only applications **assigned to them**: view and update status/notes. No CV downloads unless granted. |
| Marketing Manager | Services, portfolio, pages, media, SEO, analytics (with publishing). |
| Content Editor | Write blog drafts, edit page text, upload media. **Cannot publish**: edits to live content wait for approval. |
| Website Manager | Pages, services, portfolio and media, with publishing. |
| Analytics Viewer (starter) | Read only: dashboard, Analytics (Clarity, Search Console, recruitment reports, CSV/PDF) and the SEO overview. |
| Applications Viewer (starter) | Read only: every application with CVs/documents, and vacancies. |
| Interviewer (starter) | Applications assigned to them: open CVs, change status, invite to Google Meet interviews and send assessments. |
| Leads Manager (starter) | Website enquiries (Leads): view, assign, change status, add notes, export CSV, delete spam. |

The starter roles are created once by the production build (and by migrations 0007 / 0008) and are then yours to change. *Roles & permissions* and *Team* show, in plain words, what each role and each member can do, so you can check before giving someone access.

**Giving someone access** (for example analytics only): *Team → Invite member* (or *Edit* on an existing member) → tick the role (e.g. *Analytics Viewer*). They get an email to set a password and 2FA. Access changes apply on their next click; remove the role or suspend the member to take it away.

New permissions: **recruitment.interview** (schedule interviews and send interview, assessment, rejection and offer emails; given to Co-Founder and HR Manager), **seo.view** (SEO overview + rankings, read only), **leads.view** (see and export website enquiries; given to Co-Founder and Marketing Manager) and **leads.manage** (change status, assign, notes, delete; given to Co-Founder).

*Roles & permissions → New role* creates a custom role: tick the permissions per module (Recruitment, Website content, Media, SEO, Analytics, Settings, Team, Security). Examples:

- "Recruitment Assistant + CVs": add a small role with only *Preview and download CVs* and give it to the assistant alongside their normal role.
- Default roles cannot be deleted, but their permissions can be changed.
- Safeguards: nobody can change their own access; a non-Super-Admin cannot change a role they hold or grant team/role management.

## Applications

Applications come from the careers page form (`/en/careers/`, `/ar/careers/`). Files are checked by their real content (not the file name): CV and letter as PDF/DOC/DOCX up to 3 MB, photo as JPG/PNG/WEBP up to 2 MB. They are stored in a **private** bucket and only opened through 60-second signed links; every preview/download is logged.

- *Applications*: search and filter by status, vacancy, assignee, date; open one to see details, files, the status history and internal notes.
- Status flow: New → Under review → Shortlisted → **Assessment** → Interview → Hired / Rejected. Every change is recorded with who and when.
- The application page shows the candidate's **photo** large at the top (also as thumbnails in the list), and the **CV opens inside the page** (PDF viewer). *Download* saves files straight to your computer; nothing opens in a new tab. Word files can only be downloaded.

### Interviews and assessments (Google Meet + Gmail, inside the admin)

One-time setup: *Website settings → Integrations → Connect Google*, sign in as **nafeerdigital@gmail.com** and allow both permissions (send email, manage calendar events). You return to the admin automatically. The page shows the connected email. While the Google app is in *testing* mode, Google ends the connection after 7 days and the admin shows **Reconnect Google** (one click, same steps). Publishing the app in Google Cloud (OAuth consent screen → Publish app) removes that limit.

- **Invite to interview** (top of an application; needs *recruitment.interview*): choose date, time, time zone (default Malaysia time), duration and email language (defaults to the language the applicant used). The invitation email is written automatically from the template; edit anything, then *Create Meet & send*. The admin creates a Google Calendar event with a Google Meet link in the company calendar, puts the link into the email, sends it from Gmail and sets the status to *Interview*. The applicant receives only this email.
- The *Interviews & assessments* panel lists each interview with **Join Meet**, *Mark completed*, *No-show*, *Notes*, *View email* and *Cancel interview* (deletes the calendar event; tell the applicant yourself). Upcoming interviews also appear at the top of *Applications* and on the *Dashboard*.
- **Send assessment**: choose the type (Video, Social media post, Written task, Other), describe the task, set the deadline; the email is written automatically, edit and send. Status becomes *Assessment*. Mark it *Work received*, *Passed* or *Failed* when the applicant replies (their reply arrives in the Gmail inbox).
- **“We received your application” email (automatic)**: right after every successful application the candidate gets a confirmation email from the connected Gmail account, in English or Arabic depending on the form they used. If Google is not connected (or the send fails), the application is still saved and its page shows **Receipt email not sent** with the reason and a **Send receipt now** button (use it after connecting Google). Older applications show “Not recorded”. Turn the automatic email on/off in *Website settings → Email templates* (on by default).
- **Send rejection** (top of an application; needs *recruitment.interview*): a polite rejection email is written automatically in the applicant's language (switch EN/AR in the window), edit anything, *Send rejection*. The status becomes *Rejected* (untick the box to keep the status).
- **Send offer** (acceptance / offer): same, with the acceptance template; the status becomes *Hired* unless you untick the box. Sent emails are listed in the *Interviews, assessments & emails* panel (*View email*).
- **Email templates**: *Website settings → Email templates*, English and Arabic for: application received (automatic), interview, assessment, rejection, acceptance / offer. Placeholders: `{name}` `{position}` (all emails), `{date}` `{time}` `{duration}` `{meet_link}` (interviews), `{type}` `{task}` `{deadline}` (assessments). Interview emails must keep `{meet_link}`. *Reset to default* restores the original text (then *Save templates*).
- Every email sent (`email.send`, including the automatic receipt), every receipt that could not be sent (`email.not_sent`), every interview scheduled/cancelled and every template or setting change is in the activity log (who, to whom, when). The Google refresh token is stored encrypted (AES-256-GCM) and never shown.
- Until migration 0007 is applied, the *Assessment* status is kept in a small settings record and shown everywhere the same way; the migration moves it into the table.
- Assign an application to a team member (for Recruitment Assistants, who only see what is assigned to them).
- *Export CSV* (needs the export permission) downloads the current filtered list; exports are logged.
- Archive to hide old applications; delete removes the application and its files permanently.

## Leads (website enquiries)

Every contact / quote form on the website (home page and contact page, English and Arabic) now **saves the enquiry in the admin first**, then opens WhatsApp or the email app for the visitor exactly as before. Saving never blocks or delays WhatsApp/email: if saving fails, the visitor still reaches you.

- *Leads* (menu → Sales; needs **leads.view** or **leads.manage**): newest first, with tabs per status (**New, Contacted, Qualified, Won, Lost**) and counts, search (name, email, phone, company, message), filters by service, assignee and date. The number of **New** leads shows next to *Leads* in the menu and as the **New leads** card on the *Dashboard*.
- Each row and each lead page has **WhatsApp** (opens a chat with the number they gave, `wa.me/<number>`) and **Email** buttons.
- Open a lead to see the message, contact details, company, service, budget (when the form asks for it), the page it was sent from, the form, the language, the referrer and the campaign (UTM source / medium / campaign / term / content, kept for the whole visit).
- With **leads.manage**: change the status, assign it to a team member, add notes. Notes, status changes and assignments form the lead's **timeline** (who and when). *Delete permanently* is for spam or tests only; use *Lost* for real enquiries.
- **Export CSV** downloads the current filtered list (with UTM columns, assignee and notes). Exports are logged.
- Every lead received, status change, assignment, note, export and deletion is in the activity log (`lead.*`).
- Protection: hidden honeypot field (bots get a fake “thank you” and nothing is stored), at most 8 enquiries per hour per connection and 5 per day per email/phone, Origin check, validation in both languages. The visitor's IP is stored only as a one-way hash.
- Storage: until migration 0008 is applied, leads are kept in a settings record (up to 3,000 newest); after it, they live in the `leads` table (the API switches automatically and the migration copies existing leads).

## Vacancies

*Vacancies → New vacancy*: titles and texts in English and Arabic, responsibilities, requirements, positions (the choices shown in the form), type, work mode, location and an optional deadline (inclusive, Malaysia time).

- Status: **Draft** (not visible) → **Published** (accepts applications) → **Closed** (applications refused) → **Archived**.
- **Open / Closed switch**: in the vacancy list and at the top of each vacancy. Closed = the careers page shows “Applications closed / التقديم مغلق” in place of the form (within about a minute, no publishing needed) and the server refuses new applications.
- **Available seats**: edit directly in the list or at the top of the vacancy (saved when you leave the field), e.g. `4–5` or `3`. Applications never change it.
- The careers form sends applications to the vacancy chosen in *Pages → Careers → Form → Vacancy*.

## Content (pages, services, portfolio, blog)

- **Pages**: homepage sections, About, Careers, Contact, overview pages, 404. Each section has English and Arabic fields side by side. Homepage/About sections can be shown, hidden and reordered by publishers. The About page appears once its *Intro* section is shown.
- **Services / Portfolio / Blog**: create, edit, preview (English and Arabic), publish, unpublish, schedule (blog) and delete, according to your permissions. Article bodies are sanitised HTML.
- People without publish permission can create drafts; their edits to content that is already live are saved as **changes awaiting approval** and appear on the dashboard and on *Publish* until a publisher approves or discards them.
- Publishing a single item marks it ready; the public website changes when the site is **published** (below).

## SEO

*SEO* lists every page with its title and description in both languages and warns about missing, too long or too short values (titles ≤ 75 characters, descriptions 70–175). Edit per-page overrides (title, description, canonical, Open Graph, noindex). Site-wide defaults (share images, Search Console verification, author name) are in *Website settings → SEO defaults*. The sitemap, hreflang and structured data are generated automatically on publish.

## Media

Upload JPG, PNG, WEBP or GIF images and PDF files (checked by content) with English/Arabic alt text, replace a file in place, and see where an image is used before deleting it (deleting a used image asks for confirmation). Everything in the media library is public, so never upload private documents here.

## Publishing

The public website is static and fast; content from the admin goes live when the site is rebuilt.

- Click **Publish to website** (top bar, or the *Publish* page). Vercel rebuilds the site from the published content in 1–2 minutes. Drafts and changes awaiting approval are not included.
- *Publish* shows recent publishes, unpublished changes and items waiting for approval.
- Scheduled blog posts: a daily job (00:00 UTC, 08:00 Malaysia) publishes posts whose time has come. On Vercel Pro you can make it run hourly by changing `crons` in `vercel.json`.
- Website settings (brand, contact, footer, social links, announcement bar, tracking) also need a publish.

## Analytics

*Analytics* shows only real data:

- **Recruitment** (always): applications per day, hiring funnel, status breakdown, per-vacancy numbers, content counts.
- **Website traffic** appears once Google Analytics 4 is connected. Until then the page shows "Not connected" and no traffic numbers. To connect:
  1. *Website settings → Tracking*: enter the GA4 measurement ID (`G-…`) and publish, so the site starts collecting data.
  2. Google Cloud: create a project (or use one), enable **Google Analytics Data API**, create a **service account** and a JSON key.
  3. Google Analytics → Admin → Property access management: add the service account email as **Viewer**.
  4. Vercel → Settings → Environment Variables: `GA4_PROPERTY_ID` (the numeric property ID), `GA4_CLIENT_EMAIL`, `GA4_PRIVATE_KEY` (from the JSON key, keep the `\n` line breaks). Redeploy.

**Download CSV** exports every figure on the page (recruitment, Clarity, Search Console) for Excel/Sheets; **Save as PDF** opens the print dialog with a clean report layout (choose “Save as PDF”). Members with only *seo.view* see the Search Console panel here and on *SEO* (read only).

### Microsoft Clarity (behaviour: recordings, heatmaps, clicks)

- **Tracking**: every public page (home, services, blog, portfolio, contact, careers and both position pages, 404) loads the Clarity tag; the admin never does. The project ID comes from *Website settings → Tracking → Microsoft Clarity project ID*, or, when that is empty, from the `CLARITY_PROJECT_ID` environment variable at build time (set to NAFEER's project `zv9qxe5dwp`). Empty everywhere = no tag. A change in Website settings goes live on the next **Publish**.
- **Report in the admin** (*Analytics → Microsoft Clarity · last 3 days*, needs `analytics.view`): sessions (bots excluded), users, pages per session, average scroll depth, dead clicks and rage clicks (sessions affected and total clicks), engagement time, top pages and referrers, plus **Open Clarity** for recordings and heatmaps.
- It needs the Data Export token in `CLARITY_API_TOKEN` (Clarity → Settings → Data Export → Generate new API token; project admins only). Without it the panel shows "Not connected" and no numbers.
- Clarity allows only **10 export requests per project per day**. The admin saves each result for 6 hours (`INSIGHTS_CACHE_HOURS`), uses at most 8 requests per UTC day and ignores **Refresh** when the saved copy is under 30 minutes old. If Clarity says the limit is reached, the last saved figures are shown with a note.

### Google Search Console (rankings)

*Analytics* and *SEO* both show **Google Search rankings · last 28 days** (needs `analytics.view` or `seo.edit`): clicks, impressions, CTR and average position (each compared with the previous 28 days), clicks per day, and the top 25 queries and top 25 pages with their average position. Data is saved for 6 hours; **Refresh** fetches again (at most every 5 minutes). Search Console data lags 1–3 days, so the window ends yesterday.

Setup (one time):

1. Google Cloud console → a project → *APIs & Services → Library* → enable **Google Search Console API**.
2. *IAM & Admin → Service accounts* → create one (no roles needed) → *Keys → Add key → JSON*. Keep the file private.
3. Search Console → the `nafeerdigital.com` property → *Settings → Users and permissions → Add user*: the service account's email, permission **Restricted**.
4. Vercel → Environment Variables (Production): `GSC_SERVICE_ACCOUNT_JSON` = the whole JSON file contents (or the same text base64-encoded), and `GSC_SITE_URL` = `sc-domain:nafeerdigital.com` for a Domain property (the default) or `https://www.nafeerdigital.com/` for a URL-prefix property. Redeploy.

If Search Console refuses access, the panel names the service account email that must be added and the property it tried.

## Achievements

*Achievements* (in the menu under Administration) records what each team member achieved.

- **Record** (managers): **+ Add achievement** → team member, title, description, date, category (*Client win, Content, Lead generation, Certification, Milestone, Other*), optional link (https) and optional points (0–1000). **Edit** and **Delete** are on each row. Every create, edit and delete is written to the activity log (`achievement.create / update / delete`).
- **Filter** by team member, month and category. The **Leaderboard** ranks people by points, then number of achievements, for the current filters (for example "December 2026, Client wins"), with a per-category breakdown and the latest date. Click a name to see only that person.
- **Who can do what**: `achievements.manage` (or `users.manage`) can add, edit and delete; `achievements.view` (or `users.view`) can see everyone's; every other team member sees only their own achievements and summary. The Super Admin can do everything. On first production build the two permissions are added to *Roles & permissions* and given to **Co-Founder** and **HR Manager**; change that per role as you like.
- **Storage**: until migration `supabase/migrations/0006_achievements.sql` is applied, achievements are kept as one JSON record in `site_settings` (key `_achievements`, never shown on the website). After the migration, the admin switches to the new `achievements` table automatically and the migration copies the existing records over.

## Activity log

*Activity log* (needs `logs.view`) records sign-ins and failures, team and role changes, every application view, status change, CV download and export, content and settings changes and publishes, with who, when and details. Filter by person, action type and dates. The log is **append-only**: the database refuses edits and deletions, even from the API.

## Backups

- Supabase Free does not keep downloadable backups; Pro keeps daily backups. Either way, run your own regularly (weekly, and before big changes):

  ```bash
  SUPABASE_DB_URL='postgresql://postgres.<ref>:<db-password>@aws-0-<region>.pooler.supabase.com:5432/postgres' \
    bash scripts/admin/backup.sh            # -> backups/nafeer-db-YYYY-MM-DD-HHMMSS.sql.gz
  ```

  The connection string is in Supabase → Project Settings → Database (Session pooler). Needs `pg_dump` 15+.
- The database dump does not contain uploaded files: back up the `applicant-docs` and `public-media` buckets separately (see the note at the top of `scripts/admin/backup.sh`).
- Backups contain applicant personal data: store them encrypted and private, delete old ones.
- Restore: `gunzip -c backup.sql.gz | psql "$SUPABASE_DB_URL"` into a fresh project (then re-upload storage files).

## Maintenance

- **Monthly**: review *Team* (remove people who left), *Activity log* (unexpected sign-ins or exports), archive or delete applications you no longer need (keep only what your privacy notice allows).
- **Code changes**: run `node scripts/build_site.js --local && node scripts/qa.js` and `node scripts/admin/test.js` before committing. After changing files in `admin/assets/`, run `node scripts/admin/build-shells.js` (Vercel also runs it on every deploy) so browsers load the new version.
- **Full test suite** against the real project (creates and deletes temporary `hark-test+…` users and data):
  `ADMIN_TEST_LIVE=1 SUPABASE_URL=… SUPABASE_SERVICE_KEY=… SUPABASE_ACCESS_TOKEN=… node scripts/admin/test.js`
  (`SUPABASE_ACCESS_TOKEN` is a personal access token from supabase.com/dashboard/account/tokens, used only to remove the test rows from the append-only activity log.)
- **Rotate secrets** (Supabase secret key, and `SESSION_SECRET` / `CRON_SECRET` if set) if one may have leaked: update them in Vercel and redeploy. Session and cron secrets that are not set are derived from the Supabase secret key, so rotating that key rotates them too. Any session secret change signs everyone out.
- Re-importing the original site content: `node scripts/admin/import-content.js` (never overwrites anything edited in the admin).
