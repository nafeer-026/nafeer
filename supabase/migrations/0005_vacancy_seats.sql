-- 0005: available seats per vacancy + the two remote internship positions.
--
-- seats is display text ("4–5", "3"), shown on the careers pages as "<seats> Available Seats".
-- It is edited by admins in Admin -> Vacancies and is NEVER changed by applications.
-- Before this column existed the API kept the value in seo->>'seats'; it is copied over here.
-- Idempotent: safe to run more than once.

alter table public.vacancies add column if not exists seats text not null default '4–5';

update public.vacancies
   set seats = seo->>'seats',
       seo   = seo - 'seats'
 where coalesce(seo->>'seats', '') <> '';

insert into public.vacancies (slug, title_en, title_ar, summary_en, summary_ar, employment_type, work_mode, location, status, published_at, sort_order, positions, seats, legacy_source)
values
  ('social-media-content-creator',
   'Social Media Content Creator & Manager', 'صانع ومدير محتوى وسائل التواصل الاجتماعي',
   'Remote 3-month unpaid internship: create short-form video and social content, plan content calendars and grow brands online.',
   'تدريب عن بُعد غير مدفوع لمدة 3 أشهر: صناعة الفيديوهات القصيرة ومحتوى وسائل التواصل، وتخطيط تقويمات المحتوى، وبناء حضور العلامات التجارية.',
   'internship', 'remote', 'Remote', 'published', now(), 1,
   '[{"key":"social-media-content-creator","title_en":"Social Media Content Creator & Manager","title_ar":"صانع ومدير محتوى وسائل التواصل الاجتماعي"}]'::jsonb,
   '4–5', 'scripts/site/careers.js'),
  ('business-development-executive',
   'Business Development & Client Outreach Executive', 'مسؤول تطوير الأعمال والتواصل مع العملاء',
   'Remote 3-month unpaid internship: research prospects, write outreach messages and generate B2B leads.',
   'تدريب عن بُعد غير مدفوع لمدة 3 أشهر: البحث عن العملاء المحتملين، وكتابة رسائل التواصل، وتوليد فرص أعمال B2B.',
   'internship', 'remote', 'Remote', 'published', now(), 2,
   '[{"key":"business-development-executive","title_en":"Business Development & Client Outreach Executive","title_ar":"مسؤول تطوير الأعمال والتواصل مع العملاء"}]'::jsonb,
   '4–5', 'scripts/site/careers.js')
on conflict (slug) do nothing;
