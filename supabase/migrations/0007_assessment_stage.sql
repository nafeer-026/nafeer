-- 0007: "assessment" application stage + recruitment / read-only permissions and starter roles.
--
-- Until this runs, the API keeps the assessment stage in site_settings (key '_application_stages') as an overlay
-- and shows it everywhere the same way. After it runs, new status changes are written to the table directly, and
-- the overlay rows are moved into the table below. Idempotent: safe to run more than once.

do $$
declare c text;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.applications'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.applications drop constraint %I', c);
  end loop;
  alter table public.applications add constraint applications_status_check
    check (status in ('new','under_review','shortlisted','assessment','interview','hired','rejected'));
end $$;

-- move overlay stages into the table (only where the table still holds the status the overlay was based on)
update public.applications a
   set status = o.value->>'stage'
  from public.site_settings s, jsonb_each(s.value) o
 where s.key = '_application_stages'
   and o.key = a.id::text
   and a.status = o.value->>'base_status'
   and o.value->>'stage' in ('new','under_review','shortlisted','assessment','interview','hired','rejected');
delete from public.site_settings where key = '_application_stages';

-- vacancy report counts assessment as "shortlisted or further"
create or replace function public.application_vacancy_counts()
returns table (vacancy_id uuid, title text, status text, total bigint, hired bigint, shortlisted bigint) language sql stable as $$
  select v.id, v.title_en, v.status, count(a.id),
         count(a.id) filter (where a.status = 'hired'),
         count(a.id) filter (where a.status in ('shortlisted','assessment','interview','hired'))
  from public.vacancies v left join public.applications a on a.vacancy_id = v.id
  group by v.id, v.title_en, v.status order by v.sort_order, v.created_at;
$$;
revoke execute on function public.application_vacancy_counts() from public, anon, authenticated;
grant execute on function public.application_vacancy_counts() to service_role;

-- permissions (scripts/admin/ensure-permissions.js does the same during every production build)
insert into public.permissions (key, module, description) values
  ('recruitment.interview', 'recruitment', 'Schedule interviews (Google Meet) and send interview and assessment emails'),
  ('seo.view', 'seo', 'View the SEO overview and Google Search Console rankings (read only)'),
  ('analytics.view', 'analytics', 'View analytics and reports')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_key)
select r.id, x.perm from public.roles r
  join (values ('Co-Founder','recruitment.interview'), ('HR Manager','recruitment.interview'), ('Co-Founder','seo.view'), ('Marketing Manager','seo.view')) as x(role, perm) on x.role = r.name
on conflict do nothing;

-- optional starter roles (left alone if they already exist)
insert into public.roles (name, description, is_system) values
  ('Analytics Viewer', 'Read-only: dashboard, analytics (Clarity, Search Console) and the SEO overview', false),
  ('Applications Viewer', 'Read-only: every application, CVs and documents, vacancies', false),
  ('Interviewer', 'Applications assigned to them: open CVs, update status, schedule interviews and send assessments', false)
on conflict (name) do nothing;

insert into public.role_permissions (role_id, permission_key)
select r.id, x.perm from public.roles r
  join (values
    ('Analytics Viewer','dashboard.view'), ('Analytics Viewer','analytics.view'), ('Analytics Viewer','seo.view'),
    ('Applications Viewer','dashboard.view'), ('Applications Viewer','applications.view'), ('Applications Viewer','applications.download'), ('Applications Viewer','vacancies.view'),
    ('Interviewer','dashboard.view'), ('Interviewer','applications.view_assigned'), ('Interviewer','applications.edit'), ('Interviewer','applications.download'),
    ('Interviewer','recruitment.interview'), ('Interviewer','vacancies.view')
  ) as x(role, perm) on x.role = r.name
 where not exists (select 1 from public.role_permissions rp where rp.role_id = r.id)
on conflict do nothing;
