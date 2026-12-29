-- Giả lập môi trường Supabase tối thiểu để kiểm thử quyền
create role anon nologin; create role authenticated nologin;
create schema auth; grant usage on schema auth to anon, authenticated;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create role service_role nologin; create schema extensions; create extension pgcrypto schema extensions;
