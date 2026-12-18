-- The API runs as service_role; anon/authenticated get nothing (deny by default).
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
revoke all on all tables in schema public from anon, authenticated;
-- audit log: service_role may only insert/select
revoke update, delete on public.activity_log from service_role;
