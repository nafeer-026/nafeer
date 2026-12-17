-- NAFEER DIGITAL admin system: foundation schema
-- Auth identities live in Supabase Auth (auth.users: hashed passwords, recovery, MFA, invites).
-- Everything below is accessed ONLY through the server API (service role); RLS is enabled with
-- no public policies, so the anon key can read/write nothing (deny by default).

create extension if not exists pgcrypto;

-- ---------- Team, roles, permissions ----------
create table public.admin_users (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text not null unique,
  full_name     text,
  status        text not null default 'invited' check (status in ('invited','active','suspended')),
  is_super_admin boolean not null default false,
  last_login_at timestamptz,
  invited_by    uuid references public.admin_users(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- Only one Super Admin row may exist.
create unique index one_super_admin on public.admin_users ((is_super_admin)) where is_super_admin;

create table public.permissions (
  key         text primary key,           -- e.g. 'applications.download'
  module      text not null,              -- e.g. 'recruitment'
  description text not null
);

create table public.roles (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text,
  is_system   boolean not null default false,  -- shipped default role (still editable, not deletable)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.role_permissions (
  role_id        uuid references public.roles(id) on delete cascade,
  permission_key text references public.permissions(key) on delete cascade,
  primary key (role_id, permission_key)
);

create table public.user_roles (
  user_id uuid references public.admin_users(id) on delete cascade,
  role_id uuid references public.roles(id) on delete cascade,
  primary key (user_id, role_id)
);

-- ---------- Recruitment ----------
create table public.vacancies (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,
  title_en         text not null,
  title_ar         text,
  summary_en       text, summary_ar text,
  responsibilities_en text[] default '{}', responsibilities_ar text[] default '{}',
  requirements_en  text[] default '{}',  requirements_ar text[] default '{}',
  employment_type  text not null default 'internship' check (employment_type in ('internship','full_time','part_time','contract','freelance')),
  work_mode        text not null default 'remote' check (work_mode in ('remote','hybrid','on_site')),
  location         text,
  deadline         date,
  status           text not null default 'draft' check (status in ('draft','published','closed','archived')),
  seo              jsonb not null default '{}',
  created_by       uuid references public.admin_users(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.applicants (
  id         uuid primary key default gen_random_uuid(),
  full_name  text not null,
  email      text not null,
  phone      text,
  country    text,
  location   text,
  created_at timestamptz not null default now()
);
create index applicants_email_idx on public.applicants (lower(email));

create table public.applications (
  id               uuid primary key default gen_random_uuid(),
  applicant_id     uuid not null references public.applicants(id) on delete cascade,
  vacancy_id       uuid references public.vacancies(id) on delete set null,
  position_label   text,                        -- free-text position(s) chosen on the form
  status           text not null default 'new' check (status in ('new','under_review','shortlisted','interview','hired','rejected')),
  languages        text[] default '{}',
  motivation       text,
  education        text,
  experience       text,
  skills           text[] default '{}',
  links            jsonb not null default '{}',   -- portfolio, linkedin, previous work
  answers          jsonb not null default '{}',   -- any extra form answers
  photo_path       text,                          -- private storage path
  cv_path          text,                          -- private storage path
  letter_path      text,                          -- private storage path
  consent_at       timestamptz not null,           -- privacy consent given on submit
  assigned_to      uuid references public.admin_users(id),
  archived         boolean not null default false,
  source_ip_hash   text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index applications_status_idx on public.applications (status) where not archived;
create index applications_vacancy_idx on public.applications (vacancy_id);
create index applications_created_idx on public.applications (created_at desc);

create table public.application_status_history (
  id             bigserial primary key,
  application_id uuid not null references public.applications(id) on delete cascade,
  from_status    text,
  to_status      text not null,
  changed_by     uuid references public.admin_users(id),
  changed_at     timestamptz not null default now()
);

create table public.application_notes (
  id             bigserial primary key,
  application_id uuid not null references public.applications(id) on delete cascade,
  author_id      uuid references public.admin_users(id),
  body           text not null,
  created_at     timestamptz not null default now()
);

-- ---------- CMS ----------
-- Page sections (home, about, contact...) as structured, bilingual JSON blocks.
create table public.content_blocks (
  id          uuid primary key default gen_random_uuid(),
  page        text not null,          -- 'home', 'about', 'contact', 'careers'
  block_key   text not null,          -- 'hero', 'mission', ...
  sort_order  int  not null default 0,
  published   boolean not null default true,
  data_en     jsonb not null default '{}',
  data_ar     jsonb not null default '{}',
  updated_by  uuid references public.admin_users(id),
  updated_at  timestamptz not null default now(),
  unique (page, block_key)
);

create table public.categories (
  id      uuid primary key default gen_random_uuid(),
  kind    text not null check (kind in ('service','project','article')),
  slug    text not null,
  name_en text not null,
  name_ar text,
  unique (kind, slug)
);

create table public.tags (
  id      uuid primary key default gen_random_uuid(),
  slug    text not null unique,
  name_en text not null,
  name_ar text
);

-- services, projects and articles share one shape: bilingual fields + body + SEO + status.
create table public.entries (
  id             uuid primary key default gen_random_uuid(),
  kind           text not null check (kind in ('service','project','article')),
  slug           text not null,
  category_id    uuid references public.categories(id) on delete set null,
  status         text not null default 'draft' check (status in ('draft','published','scheduled','archived')),
  publish_at     timestamptz,
  sort_order     int not null default 0,
  title_en       text not null, title_ar text,
  excerpt_en     text, excerpt_ar text,
  body_en        jsonb not null default '{}', body_ar jsonb not null default '{}',
  image_id       uuid,
  links          jsonb not null default '{}',
  seo            jsonb not null default '{}',   -- {title, description, canonical, og_title, og_description, og_image, noindex} per language
  legacy_source  text,                          -- which scripts/site file it was imported from
  created_by     uuid references public.admin_users(id),
  updated_by     uuid references public.admin_users(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (kind, slug)
);

create table public.entry_tags (
  entry_id uuid references public.entries(id) on delete cascade,
  tag_id   uuid references public.tags(id) on delete cascade,
  primary key (entry_id, tag_id)
);

create table public.media (
  id          uuid primary key default gen_random_uuid(),
  bucket      text not null default 'public-media',
  path        text not null unique,
  mime_type   text not null,
  size_bytes  int not null,
  width       int, height int,
  alt_en      text, alt_ar text,
  caption     text,
  folder      text default '/',
  uploaded_by uuid references public.admin_users(id),
  created_at  timestamptz not null default now()
);
alter table public.entries add constraint entries_image_fk foreign key (image_id) references public.media(id) on delete set null;

create table public.site_settings (
  key        text primary key,     -- 'site_name', 'contact', 'social', 'footer', 'seo_defaults', 'announcement'
  value      jsonb not null,
  updated_by uuid references public.admin_users(id),
  updated_at timestamptz not null default now()
);

create table public.publish_jobs (
  id           bigserial primary key,
  requested_by uuid references public.admin_users(id),
  reason       text,
  status       text not null default 'queued' check (status in ('queued','triggered','failed')),
  created_at   timestamptz not null default now()
);

-- ---------- Audit log (append-only) ----------
create table public.activity_log (
  id          bigserial primary key,
  actor_id    uuid references public.admin_users(id) on delete set null,
  actor_email text,
  action      text not null,        -- 'auth.login', 'application.status', 'entry.publish', ...
  target_type text,
  target_id   text,
  context     jsonb not null default '{}',
  ip_hash     text,
  created_at  timestamptz not null default now()
);
create index activity_log_created_idx on public.activity_log (created_at desc);

create or replace function public.block_audit_mutation() returns trigger language plpgsql as $$
begin
  raise exception 'activity_log is append-only';
end $$;
create trigger activity_log_no_update before update or delete on public.activity_log
  for each row execute function public.block_audit_mutation();

-- ---------- Login throttling ----------
create table public.login_attempts (
  id         bigserial primary key,
  email      text not null,
  ip_hash    text not null,
  success    boolean not null,
  created_at timestamptz not null default now()
);
create index login_attempts_lookup on public.login_attempts (email, created_at desc);
create index login_attempts_ip on public.login_attempts (ip_hash, created_at desc);

-- ---------- updated_at triggers ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['admin_users','roles','vacancies','applications','entries'] loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- ---------- RLS: deny everything to anon/authenticated; API uses service role ----------
do $$ declare t text; begin
  foreach t in array array['admin_users','permissions','roles','role_permissions','user_roles','vacancies','applicants',
    'applications','application_status_history','application_notes','content_blocks','categories','tags','entries',
    'entry_tags','media','site_settings','publish_jobs','activity_log','login_attempts'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
