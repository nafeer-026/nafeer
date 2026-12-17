-- NAFEER DIGITAL admin system: runtime tables and fixes needed by the API.
-- Idempotent where practical (safe to re-run).

-- ---------- Removing a team member must not be blocked by history rows ----------
-- Every reference to admin_users becomes ON DELETE SET NULL (history keeps the row, loses the link).
alter table public.admin_users              drop constraint if exists admin_users_invited_by_fkey,
  add constraint admin_users_invited_by_fkey foreign key (invited_by) references public.admin_users(id) on delete set null;
alter table public.vacancies                drop constraint if exists vacancies_created_by_fkey,
  add constraint vacancies_created_by_fkey foreign key (created_by) references public.admin_users(id) on delete set null;
alter table public.applications             drop constraint if exists applications_assigned_to_fkey,
  add constraint applications_assigned_to_fkey foreign key (assigned_to) references public.admin_users(id) on delete set null;
alter table public.application_status_history drop constraint if exists application_status_history_changed_by_fkey,
  add constraint application_status_history_changed_by_fkey foreign key (changed_by) references public.admin_users(id) on delete set null;
alter table public.application_notes        drop constraint if exists application_notes_author_id_fkey,
  add constraint application_notes_author_id_fkey foreign key (author_id) references public.admin_users(id) on delete set null;
alter table public.content_blocks           drop constraint if exists content_blocks_updated_by_fkey,
  add constraint content_blocks_updated_by_fkey foreign key (updated_by) references public.admin_users(id) on delete set null;
alter table public.entries                  drop constraint if exists entries_created_by_fkey,
  add constraint entries_created_by_fkey foreign key (created_by) references public.admin_users(id) on delete set null;
alter table public.entries                  drop constraint if exists entries_updated_by_fkey,
  add constraint entries_updated_by_fkey foreign key (updated_by) references public.admin_users(id) on delete set null;
alter table public.media                    drop constraint if exists media_uploaded_by_fkey,
  add constraint media_uploaded_by_fkey foreign key (uploaded_by) references public.admin_users(id) on delete set null;
alter table public.site_settings            drop constraint if exists site_settings_updated_by_fkey,
  add constraint site_settings_updated_by_fkey foreign key (updated_by) references public.admin_users(id) on delete set null;
alter table public.publish_jobs             drop constraint if exists publish_jobs_requested_by_fkey,
  add constraint publish_jobs_requested_by_fkey foreign key (requested_by) references public.admin_users(id) on delete set null;
-- The audit log is append-only (UPDATE is blocked by trigger), so it cannot carry an FK whose
-- ON DELETE action would rewrite rows. actor_id/actor_email are kept as plain values.
alter table public.activity_log drop constraint if exists activity_log_actor_id_fkey;

-- ---------- Sessions (server-side record: idle/absolute expiry, revocation) ----------
create table if not exists public.admin_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.admin_users(id) on delete cascade,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at   timestamptz not null,
  revoked_at   timestamptz,
  aal          text not null default 'aal1',
  ip_hash      text,
  user_agent   text
);
create index if not exists admin_sessions_user_idx on public.admin_sessions (user_id);

-- ---------- Generic rate limiting (apply, password reset, invites...) ----------
create table if not exists public.rate_events (
  id         bigserial primary key,
  bucket     text not null,
  key_hash   text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_lookup on public.rate_events (bucket, key_hash, created_at desc);

-- ---------- Recruitment additions ----------
alter table public.vacancies add column if not exists positions jsonb not null default '[]';
alter table public.vacancies add column if not exists sort_order int not null default 0;
alter table public.vacancies add column if not exists published_at timestamptz;
alter table public.vacancies add column if not exists admin_edited boolean not null default false;
alter table public.vacancies add column if not exists legacy_source text;
alter table public.applications add column if not exists positions text[] not null default '{}';
alter table public.applications add column if not exists lang text;
create index if not exists applications_assigned_idx on public.applications (assigned_to);

-- ---------- CMS additions ----------
alter table public.entries add column if not exists featured boolean not null default false;
alter table public.entries add column if not exists pending jsonb;          -- edits awaiting a publisher
alter table public.entries add column if not exists pending_by uuid references public.admin_users(id) on delete set null;
alter table public.entries add column if not exists admin_edited boolean not null default false;
alter table public.content_blocks add column if not exists pending jsonb;
alter table public.content_blocks add column if not exists pending_by uuid references public.admin_users(id) on delete set null;
alter table public.content_blocks add column if not exists admin_edited boolean not null default false;
alter table public.content_blocks add column if not exists legacy_source text;
alter table public.site_settings add column if not exists admin_edited boolean not null default false;
alter table public.categories add column if not exists sort_order int not null default 0;
alter table public.media add column if not exists updated_at timestamptz not null default now();
alter table public.media add column if not exists version int not null default 1;
alter table public.media add column if not exists title text;
alter table public.publish_jobs add column if not exists detail text;
alter table public.publish_jobs add column if not exists finished_at timestamptz;
alter table public.publish_jobs drop constraint if exists publish_jobs_status_check;
alter table public.publish_jobs add constraint publish_jobs_status_check check (status in ('queued','triggered','failed','skipped'));

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'media_touch') then
    create trigger media_touch before update on public.media for each row execute function public.touch_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'content_blocks_touch') then
    create trigger content_blocks_touch before update on public.content_blocks for each row execute function public.touch_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'site_settings_touch') then
    create trigger site_settings_touch before update on public.site_settings for each row execute function public.touch_updated_at();
  end if;
end $$;

-- ---------- Read model for the applications table ----------
create or replace view public.admin_application_list with (security_invoker = true) as
select a.id, a.applicant_id, a.vacancy_id, a.position_label, a.positions, a.status, a.languages, a.assigned_to,
       a.archived, a.created_at, a.updated_at, a.lang,
       (a.cv_path is not null) as has_cv, (a.letter_path is not null) as has_letter, (a.photo_path is not null) as has_photo,
       ap.full_name, ap.email, ap.phone, ap.country,
       v.title_en as vacancy_title, v.slug as vacancy_slug,
       u.email as assigned_email, u.full_name as assigned_name
from public.applications a
join public.applicants ap on ap.id = a.applicant_id
left join public.vacancies v on v.id = a.vacancy_id
left join public.admin_users u on u.id = a.assigned_to;

-- ---------- Reporting functions (service_role only) ----------
create or replace function public.application_trends(p_days int default 90)
returns table (day date, total bigint) language sql stable as $$
  select d::date as day, count(a.id) as total
  from generate_series((now() at time zone 'Asia/Kuala_Lumpur')::date - (p_days - 1), (now() at time zone 'Asia/Kuala_Lumpur')::date, interval '1 day') d
  left join public.applications a on (a.created_at at time zone 'Asia/Kuala_Lumpur')::date = d::date
  group by d order by d;
$$;

create or replace function public.application_status_counts()
returns table (status text, total bigint) language sql stable as $$
  select status, count(*) from public.applications where not archived group by status;
$$;

create or replace function public.application_vacancy_counts()
returns table (vacancy_id uuid, title text, status text, total bigint, hired bigint, shortlisted bigint) language sql stable as $$
  select v.id, v.title_en, v.status, count(a.id),
         count(a.id) filter (where a.status = 'hired'),
         count(a.id) filter (where a.status in ('shortlisted','interview','hired'))
  from public.vacancies v left join public.applications a on a.vacancy_id = v.id
  group by v.id, v.title_en, v.status order by v.sort_order, v.created_at;
$$;

-- ---------- RLS + grants ----------
alter table public.admin_sessions enable row level security;
alter table public.rate_events enable row level security;

grant select, insert, update, delete on public.admin_sessions, public.rate_events to service_role;
grant usage, select on all sequences in schema public to service_role;
grant select on public.admin_application_list to service_role;
revoke all on public.admin_sessions, public.rate_events, public.admin_application_list from anon, authenticated;

revoke execute on function public.application_trends(int), public.application_status_counts(), public.application_vacancy_counts() from public, anon, authenticated;
grant execute on function public.application_trends(int), public.application_status_counts(), public.application_vacancy_counts() to service_role;
-- trigger helpers are never callable through the API
revoke execute on function public.block_audit_mutation(), public.touch_updated_at() from public, anon, authenticated;

-- audit log stays insert/select only for the API role
revoke update, delete, truncate on public.activity_log from service_role;
