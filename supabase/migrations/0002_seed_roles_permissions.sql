-- Permission catalogue and the default roles from the owner's brief.
insert into public.permissions (key, module, description) values
 ('dashboard.view','dashboard','View dashboard overview'),
 ('applications.view','recruitment','View applications and applicant profiles'),
 ('applications.view_assigned','recruitment','View only applications assigned to me'),
 ('applications.edit','recruitment','Change status, add notes, assign'),
 ('applications.download','recruitment','Preview and download CVs, letters, photos'),
 ('applications.export','recruitment','Export applicant data'),
 ('applications.delete','recruitment','Archive or delete applications'),
 ('vacancies.view','recruitment','View vacancies'),
 ('vacancies.create','recruitment','Create vacancies'),
 ('vacancies.edit','recruitment','Edit vacancies'),
 ('vacancies.publish','recruitment','Publish, close and reopen vacancies'),
 ('vacancies.delete','recruitment','Archive or delete vacancies'),
 ('pages.view','content','View page content'),
 ('pages.edit','content','Edit page content (home, about, contact)'),
 ('pages.publish','content','Publish page content'),
 ('services.view','content','View services'),
 ('services.edit','content','Create and edit services'),
 ('services.publish','content','Publish services'),
 ('services.delete','content','Delete services'),
 ('projects.view','content','View portfolio projects'),
 ('projects.edit','content','Create and edit projects'),
 ('projects.publish','content','Publish projects'),
 ('projects.delete','content','Delete projects'),
 ('articles.view','content','View blog articles'),
 ('articles.edit','content','Write and edit articles'),
 ('articles.publish','content','Publish and schedule articles'),
 ('articles.delete','content','Delete articles'),
 ('media.view','media','View media library'),
 ('media.upload','media','Upload and edit media'),
 ('media.delete','media','Delete media'),
 ('seo.edit','seo','Edit SEO settings'),
 ('analytics.view','analytics','View analytics and reports'),
 ('settings.edit','settings','Edit website settings'),
 ('users.view','team','View team members'),
 ('users.manage','team','Invite, suspend, reactivate and remove team members'),
 ('roles.manage','team','Create roles and change permissions'),
 ('logs.view','security','View activity logs');

insert into public.roles (name, description, is_system) values
 ('Co-Founder','Broad management access, configurable by the Super Admin', true),
 ('HR Manager','Recruitment, applicants, CVs and vacancies', true),
 ('Recruitment Assistant','View and update assigned applications only', true),
 ('Marketing Manager','Services, portfolio, SEO and marketing content', true),
 ('Content Editor','Blog drafts, website text and media (cannot publish)', true),
 ('Website Manager','Pages, services, portfolio and media', true);

-- Super Admin is not a role: admin_users.is_super_admin bypasses checks and cannot be granted via roles.

with grants(role_name, perm) as (values
 -- Co-Founder: everything except team/roles/log administration
 ('Co-Founder','dashboard.view'),('Co-Founder','applications.view'),('Co-Founder','applications.edit'),
 ('Co-Founder','applications.download'),('Co-Founder','applications.export'),('Co-Founder','vacancies.view'),
 ('Co-Founder','vacancies.create'),('Co-Founder','vacancies.edit'),('Co-Founder','vacancies.publish'),
 ('Co-Founder','pages.view'),('Co-Founder','pages.edit'),('Co-Founder','pages.publish'),
 ('Co-Founder','services.view'),('Co-Founder','services.edit'),('Co-Founder','services.publish'),
 ('Co-Founder','projects.view'),('Co-Founder','projects.edit'),('Co-Founder','projects.publish'),
 ('Co-Founder','articles.view'),('Co-Founder','articles.edit'),('Co-Founder','articles.publish'),
 ('Co-Founder','media.view'),('Co-Founder','media.upload'),('Co-Founder','seo.edit'),
 ('Co-Founder','analytics.view'),('Co-Founder','settings.edit'),('Co-Founder','users.view'),
 -- HR Manager
 ('HR Manager','dashboard.view'),('HR Manager','applications.view'),('HR Manager','applications.edit'),
 ('HR Manager','applications.download'),('HR Manager','applications.export'),('HR Manager','applications.delete'),
 ('HR Manager','vacancies.view'),('HR Manager','vacancies.create'),('HR Manager','vacancies.edit'),
 ('HR Manager','vacancies.publish'),('HR Manager','vacancies.delete'),
 -- Recruitment Assistant
 ('Recruitment Assistant','dashboard.view'),('Recruitment Assistant','applications.view_assigned'),
 ('Recruitment Assistant','applications.edit'),('Recruitment Assistant','vacancies.view'),
 -- Marketing Manager
 ('Marketing Manager','dashboard.view'),('Marketing Manager','services.view'),('Marketing Manager','services.edit'),
 ('Marketing Manager','services.publish'),('Marketing Manager','projects.view'),('Marketing Manager','projects.edit'),
 ('Marketing Manager','projects.publish'),('Marketing Manager','pages.view'),('Marketing Manager','pages.edit'),
 ('Marketing Manager','media.view'),('Marketing Manager','media.upload'),('Marketing Manager','seo.edit'),
 ('Marketing Manager','analytics.view'),
 -- Content Editor (no publish)
 ('Content Editor','dashboard.view'),('Content Editor','articles.view'),('Content Editor','articles.edit'),
 ('Content Editor','pages.view'),('Content Editor','pages.edit'),('Content Editor','media.view'),('Content Editor','media.upload'),
 -- Website Manager
 ('Website Manager','dashboard.view'),('Website Manager','pages.view'),('Website Manager','pages.edit'),
 ('Website Manager','pages.publish'),('Website Manager','services.view'),('Website Manager','services.edit'),
 ('Website Manager','services.publish'),('Website Manager','projects.view'),('Website Manager','projects.edit'),
 ('Website Manager','projects.publish'),('Website Manager','media.view'),('Website Manager','media.upload'),
 ('Website Manager','media.delete')
)
insert into public.role_permissions (role_id, permission_key)
select r.id, g.perm from grants g join public.roles r on r.name = g.role_name;

-- Private bucket for applicant documents; public bucket for website media.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('applicant-docs','applicant-docs', false, 10485760,
   array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png','image/webp']),
 ('public-media','public-media', true, 8388608,
   array['image/jpeg','image/png','image/webp','image/svg+xml','image/gif','application/pdf'])
on conflict (id) do nothing;
