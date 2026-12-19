-- 0006: employee achievements in their own table + achievements permissions.
--
-- Until this runs, the API keeps achievements as JSON in site_settings (key '_achievements') and works the same.
-- After it runs, the API detects the table automatically (within ~5 minutes) and uses it; the JSON rows are
-- copied over below. Idempotent: safe to run more than once.

create table if not exists public.achievements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.admin_users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  achieved_on date not null,
  category    text not null check (category in ('client_win','content','lead_generation','certification','milestone','other')),
  link        text,
  points      integer check (points between 0 and 1000),
  created_by  uuid references public.admin_users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_by  uuid references public.admin_users(id) on delete set null,
  updated_at  timestamptz not null default now()
);
create index if not exists achievements_user_date_idx on public.achievements (user_id, achieved_on desc);
create index if not exists achievements_date_idx on public.achievements (achieved_on desc);
alter table public.achievements enable row level security;   -- no policies: service role only (like every admin table)
revoke all on public.achievements from anon, authenticated;
grant select, insert, update, delete on public.achievements to service_role;

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'achievements_touch') then
    create trigger achievements_touch before update on public.achievements for each row execute function public.touch_updated_at();
  end if;
end $$;

-- copy rows kept in site_settings before this migration (skips members that no longer exist)
insert into public.achievements (id, user_id, title, description, achieved_on, category, link, points, created_by, created_at, updated_by, updated_at)
select a.id, a.user_id, a.title, coalesce(a.description, ''), a.achieved_on, a.category, a.link, a.points,
       a.created_by, coalesce(a.created_at, now()), a.updated_by, coalesce(a.updated_at, now())
  from public.site_settings s,
       jsonb_to_recordset(coalesce(s.value->'items', '[]'::jsonb)) as a(
         id uuid, user_id uuid, title text, description text, achieved_on date, category text, link text, points int,
         created_by uuid, created_at timestamptz, updated_by uuid, updated_at timestamptz)
 where s.key = '_achievements'
   and exists (select 1 from public.admin_users u where u.id = a.user_id)
on conflict (id) do nothing;

-- permissions (the production build also inserts these through scripts/admin/ensure-permissions.js)
insert into public.permissions (key, module, description) values
  ('achievements.view',   'team', 'View every team member’s achievements'),
  ('achievements.manage', 'team', 'Add, edit and delete team achievements')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_key)
select r.id, g.perm
  from (values ('Co-Founder','achievements.view'), ('Co-Founder','achievements.manage'),
               ('HR Manager','achievements.view'), ('HR Manager','achievements.manage')) as g(role_name, perm)
  join public.roles r on r.name = g.role_name
on conflict do nothing;
