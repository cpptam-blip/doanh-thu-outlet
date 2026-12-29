-- Thông báo: nhắc chốt số (3h, 10h, 14h) và kết quả doanh thu ngày so với target
create table public.rev_notices (
  id bigint generated always as identity primary key, key text not null unique,
  kind text not null check (kind in ('remind','target')), o text not null references public.rev_outlets(id), d date not null,
  title text not null, body text not null, url text not null, at timestamptz not null default now()
);
create index on public.rev_notices (at desc);
create index on public.rev_notices (o);
-- Mỗi thiết bị đã bật thông báo là một dòng. Chỉ nhận địa chỉ của dịch vụ đẩy thông báo thật
create table public.rev_push (
  endpoint text primary key check (length(endpoint) < 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com)/'),
  email text not null references public.rev_members(email) on update cascade on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'), auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  at timestamptz not null default now(), tested_at timestamptz
);
create index on public.rev_push (email);
alter table public.rev_notices enable row level security;
alter table public.rev_push enable row level security;
revoke all on public.rev_notices, public.rev_push from anon, authenticated, service_role;
grant select on public.rev_notices, public.rev_push to authenticated;

-- Khoá của phần gửi: tự sinh, chỉ nằm trong schema riêng
create table rev_private.push_conf (
  one boolean primary key default true check (one), cron_key text not null default encode(extensions.gen_random_bytes(32),'hex'),
  pub text, priv jsonb, since date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date - 1
);
alter table rev_private.push_conf enable row level security;
revoke all on rev_private.push_conf from public, anon, authenticated, service_role;
insert into rev_private.push_conf default values;

-- n_remind: nhận nhắc chốt số; n_target: nhận kết quả target. Cả hai theo outlet được sửa của vai trò
create or replace function rev_private.can(p text, p_o text default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rev_members m join public.rev_roles r on r.id = m.role_id
    where m.email = rev_private.email() and m.email <> '' and m.active and p = any(r.perms)
      and (p_o is null or '*' = any(m.outlets) or p_o = any(m.outlets))
      and (p not in ('edit','approve','import','targets','settings','acct','n_remind','n_target')
        or case when p_o is null then cardinality(r.write_outlets) > 0 else '*' = any(r.write_outlets) or p_o = any(r.write_outlets) end))
$$;
create policy r on public.rev_notices for select to authenticated using (rev_private.can(case kind when 'remind' then 'n_remind' else 'n_target' end, o));
create policy r on public.rev_push for select to authenticated using (email = (select rev_private.email()));

update public.rev_roles set perms = perms || '{n_target}' where id in ('admin','bgd') or id like 'mgmt%';
update public.rev_roles set perms = perms || '{n_remind}' where id like 'mgmt%';

-- ===== Người dùng =====
create function public.rev_push_key() returns text language sql stable security definer set search_path = '' as $$
  select pub from rev_private.push_conf where rev_private.is_member()
$$;
create function public.rev_push_save(p_endpoint text, p_p256dh text, p_auth text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not rev_private.is_member() then raise exception 'Bạn không có quyền thực hiện thao tác này.'; end if;
  insert into public.rev_push(endpoint,email,p256dh,auth) values (p_endpoint, rev_private.email(), p_p256dh, p_auth)
  on conflict (endpoint) do update set email = excluded.email, p256dh = excluded.p256dh, auth = excluded.auth, at = now();
  -- mỗi người tối đa 10 thiết bị, giữ thiết bị mới nhất
  delete from public.rev_push where email = rev_private.email() and endpoint not in
    (select endpoint from public.rev_push where email = rev_private.email() order by at desc limit 10);
end $$;
create function public.rev_push_drop(p_endpoint text) returns void language sql security definer set search_path = '' as $$
  delete from public.rev_push where endpoint = p_endpoint and email = rev_private.email()
$$;

create function rev_private.push_call(p_body jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := 'https://jfwnlbplipcjystmonwy.supabase.co/functions/v1/rev-notify', body := p_body,
    headers := jsonb_build_object('Content-Type','application/json','x-cron-key',cron_key), timeout_milliseconds := 30000) from rev_private.push_conf;
end $$;
create function public.rev_push_test(p_endpoint text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.rev_push set tested_at = now() where endpoint = p_endpoint and email = rev_private.email() and rev_private.is_member()
    and (tested_at is null or tested_at < now() - interval '20 seconds');
  if not found then raise exception 'Vừa gửi thử rồi, chờ 20 giây rồi thử lại.'; end if;
  perform rev_private.push_call(jsonb_build_object('test', p_endpoint));
end $$;

-- ===== Phần gửi (Edge Function rev-notify) =====
create function public.rev_notify_conf() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('key',cron_key,'pub',pub,'priv',priv) from rev_private.push_conf
$$;
create function public.rev_notify_init(p_pub text, p_priv jsonb) returns void language sql security definer set search_path = '' as $$
  update rev_private.push_conf set pub = p_pub, priv = p_priv where pub is null
$$;
create function public.rev_notify_state() returns jsonb language sql stable security definer set search_path = '' as $$
  with c as (select since, (now() at time zone 'Asia/Ho_Chi_Minh')::date as t from rev_private.push_conf)
  select jsonb_build_object('since', c.since,
    'outlets', (select jsonb_agg(to_jsonb(x) order by x.sort) from public.rev_outlets x where x.active),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('o',x.o,'d',x.d,'status',x.status,'data',x.data,'updated_at',x.updated_at)),'[]') from public.rev_daily x where x.d between c.t - 3 and c.t),
    'targets', (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.rev_targets x where x.ym in (to_char(c.t,'YYYY-MM'), to_char(c.t - 3,'YYYY-MM'))),
    'keys', (select coalesce(jsonb_agg(x.key),'[]') from public.rev_notices x where x.d >= c.t - 3)) from c
$$;
-- Ghi thông báo mới (mỗi key chỉ một lần) và trả về các thiết bị được nhận
create function public.rev_notify_add(p_rows jsonb) returns jsonb language sql security definer set search_path = '' as $$
  with n as (
    insert into public.rev_notices(key,kind,o,d,title,body,url)
    select r->>'key', r->>'kind', r->>'o', (r->>'d')::date, r->>'title', r->>'body', r->>'url' from jsonb_array_elements(p_rows) r
    on conflict (key) do nothing returning *)
  select coalesce(jsonb_agg(jsonb_build_object('key',n.key,'title',n.title,'body',n.body,'url',n.url,'subs',
    (select coalesce(jsonb_agg(jsonb_build_object('endpoint',s.endpoint,'p256dh',s.p256dh,'auth',s.auth)),'[]')
     from public.rev_push s join public.rev_members m on m.email = s.email and m.active join public.rev_roles r on r.id = m.role_id
     where case n.kind when 'remind' then 'n_remind' else 'n_target' end = any(r.perms)
       and ('*' = any(m.outlets) or n.o = any(m.outlets)) and ('*' = any(r.write_outlets) or n.o = any(r.write_outlets))))),'[]') from n
$$;
create function public.rev_notify_sub(p_endpoint text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('endpoint',endpoint,'p256dh',p256dh,'auth',auth) from public.rev_push where endpoint = p_endpoint
$$;
create function public.rev_notify_gone(p_endpoints text[]) returns void language sql security definer set search_path = '' as $$
  delete from public.rev_push where endpoint = any(p_endpoints)
$$;

revoke all on function rev_private.push_call(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.rev_push_key(), public.rev_push_save(text,text,text), public.rev_push_drop(text), public.rev_push_test(text) from public, anon, service_role;
grant execute on function public.rev_push_key(), public.rev_push_save(text,text,text), public.rev_push_drop(text), public.rev_push_test(text) to authenticated;
revoke all on function public.rev_notify_conf(), public.rev_notify_init(text,jsonb), public.rev_notify_state(), public.rev_notify_add(jsonb), public.rev_notify_sub(text), public.rev_notify_gone(text[]) from public, anon, authenticated;
grant execute on function public.rev_notify_conf(), public.rev_notify_init(text,jsonb), public.rev_notify_state(), public.rev_notify_add(jsonb), public.rev_notify_sub(text), public.rev_notify_gone(text[]) to service_role;
