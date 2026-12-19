-- 0008: website enquiries (leads) in their own table + leads permissions and the "Leads Manager" starter role.
--
-- Until this runs, the API keeps leads as one JSON document in site_settings (key '_leads') and works the same.
-- After it runs, the API detects the table automatically (within ~5 minutes) and uses it; the JSON leads are
-- copied over below (the JSON row is kept as a backup; delete it later with
--   delete from public.site_settings where key = '_leads';
-- ). Idempotent: safe to run more than once.

create table if not exists public.leads (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  status      text not null default 'new' check (status in ('new','contacted','qualified','won','lost')),
  name        text not null check (char_length(name) between 1 and 120),
  email       text check (email is null or char_length(email) <= 254),
  phone       text check (phone is null or char_length(phone) <= 40),
  company     text check (company is null or char_length(company) <= 120),
  service     text check (service is null or char_length(service) <= 120),
  budget      text check (budget is null or char_length(budget) <= 60),
  message     text not null check (char_length(message) <= 5000),
  page_url    text check (page_url is null or char_length(page_url) <= 500),
  referrer    text check (referrer is null or char_length(referrer) <= 500),
  form        text check (form is null or char_length(form) <= 40),
  method      text not null default 'form' check (method in ('form','whatsapp','email')),
  lang        text not null default 'en' check (lang in ('en','ar')),
  utm         jsonb not null default '{}'::jsonb,
  assigned_to uuid references public.admin_users(id) on delete set null,
  timeline    jsonb not null default '[]'::jsonb,   -- notes, status and assignment changes: [{id, at, kind, by, text, from, to}]
  ip_hash     text
);
create index if not exists leads_created_idx on public.leads (created_at desc);
create index if not exists leads_status_idx on public.leads (status, created_at desc);
alter table public.leads enable row level security;   -- no policies: service role only (like every admin table)
revoke all on public.leads from anon, authenticated;
grant select, insert, update, delete on public.leads to service_role;

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'leads_touch') then
    create trigger leads_touch before update on public.leads for each row execute function public.touch_updated_at();
  end if;
end $$;

-- copy leads saved before this migration (members that no longer exist are unassigned)
insert into public.leads (id, created_at, updated_at, status, name, email, phone, company, service, budget, message, page_url, referrer,
                          form, method, lang, utm, assigned_to, timeline, ip_hash)
select l.id, coalesce(l.created_at, now()), coalesce(l.updated_at, now()), coalesce(l.status, 'new'), left(l.name, 120), l.email, l.phone,
       l.company, l.service, l.budget, left(l.message, 5000), l.page_url, l.referrer, l.form, coalesce(l.method, 'form'), coalesce(l.lang, 'en'),
       coalesce(l.utm, '{}'::jsonb), (select u.id from public.admin_users u where u.id = l.assigned_to), coalesce(l.timeline, '[]'::jsonb), l.ip_hash
  from public.site_settings s,
       jsonb_to_recordset(coalesce(s.value->'items', '[]'::jsonb)) as l(
         id uuid, created_at timestamptz, updated_at timestamptz, status text, name text, email text, phone text, company text,
         service text, budget text, message text, page_url text, referrer text, form text, method text, lang text, utm jsonb,
         assigned_to uuid, timeline jsonb, ip_hash text)
 where s.key = '_leads'
on conflict (id) do nothing;

-- permissions (the production build also inserts these through scripts/admin/ensure-permissions.js)
insert into public.permissions (key, module, description) values
  ('leads.view',   'leads', 'View website enquiries (leads) and export them as CSV'),
  ('leads.manage', 'leads', 'Update leads: status, assignment, notes, delete')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_key)
select r.id, g.perm
  from (values ('Co-Founder','leads.view'), ('Co-Founder','leads.manage'), ('Marketing Manager','leads.view')) as g(role_name, perm)
  join public.roles r on r.name = g.role_name
on conflict do nothing;

-- optional starter role (left alone if it already exists)
insert into public.roles (name, description, is_system) values
  ('Leads Manager', 'Website enquiries: view, assign, update status, add notes and export leads', false)
on conflict (name) do nothing;

insert into public.role_permissions (role_id, permission_key)
select r.id, x.perm from public.roles r
  join (values ('Leads Manager','dashboard.view'), ('Leads Manager','leads.view'), ('Leads Manager','leads.manage')) as x(role, perm) on x.role = r.name
 where not exists (select 1 from public.role_permissions rp where rp.role_id = r.id)
on conflict do nothing;
