-- Ứng dụng doanh thu outlet. Mọi bảng có tiền tố rev_, không đụng bảng của ứng dụng khác.
create schema if not exists rev_private;

create table public.rev_outlets (
  id text primary key check (id ~ '^[A-Z0-9]{2,12}$'),
  name text not null, address text not null default '', color text not null default '#4b6b8f',
  capacity int not null default 500, svc_rate numeric not null default 0.05, svc_incl boolean not null default true,
  vat_eff numeric not null default 0.095, wine_detail boolean not null default false,
  coef numeric[] not null default '{1,1,1,1,1,1,1}' check (array_length(coef,1)=7),
  limits jsonb not null default '{}', sort int not null default 0, active boolean not null default true
);
create table public.rev_roles (
  id text primary key, name text not null, perms text[] not null default '{}', sort int not null default 0
);
create table public.rev_members (
  email text primary key check (email = lower(email)), name text not null default '',
  role_id text not null references public.rev_roles(id), outlets text[] not null default '{*}', active boolean not null default true
);
create table public.rev_daily (
  o text not null references public.rev_outlets(id), d date not null,
  status text not null default 'draft' check (status in ('draft','entered','approved')),
  data jsonb not null default '{}', v int not null default 1,
  updated_by text, updated_at timestamptz not null default now(), approved_by text, approved_at timestamptz,
  primary key (o,d)
);
create table public.rev_ops (
  o text not null, d date not null, data jsonb not null default '{}',
  primary key (o,d), foreign key (o,d) references public.rev_daily(o,d) on delete cascade
);
create table public.rev_targets (
  o text not null references public.rev_outlets(id), ym text not null check (ym ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  data jsonb not null default '{}', primary key (o,ym)
);
create table public.rev_history (
  o text not null references public.rev_outlets(id), ym text not null check (ym ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  net numeric not null, pax numeric, primary key (o,ym)
);
create table public.rev_debts (
  id uuid primary key default gen_random_uuid(), o text not null references public.rev_outlets(id), d date not null,
  debtor text not null, amount numeric not null check (amount > 0), note text not null default '', payments jsonb not null default '[]',
  updated_by text, updated_at timestamptz not null default now()
);
create table public.rev_item_map (
  o text not null references public.rev_outlets(id), key text not null, field text not null, primary key (o,key)
);
create table public.rev_imports (
  id uuid primary key default gen_random_uuid(), file text not null, outlets text[] not null, days int not null,
  before jsonb not null, by_email text not null, at timestamptz not null default now(), undone_at timestamptz
);
create table public.rev_audit (
  id bigint generated always as identity primary key, at timestamptz not null default now(), email text,
  tbl text not null, o text, key text, op text not null, diff jsonb not null
);
create index on public.rev_audit (at desc);

-- ===== Quyền =====
create function rev_private.email() returns text language sql stable set search_path = '' as
$$ select lower(coalesce(auth.jwt() ->> 'email','')) $$;

create function rev_private.can(p text, p_o text default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rev_members m join public.rev_roles r on r.id = m.role_id
    where m.email = rev_private.email() and m.email <> '' and m.active and p = any(r.perms)
      and (p_o is null or '*' = any(m.outlets) or p_o = any(m.outlets)))
$$;
create function rev_private.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rev_members m where m.email = rev_private.email() and m.email <> '' and m.active)
$$;
-- Outlet mà người dùng được giao
create function rev_private.sees(p_o text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rev_members m where m.email = rev_private.email() and m.email <> '' and m.active
    and ('*' = any(m.outlets) or p_o = any(m.outlets)))
$$;
revoke all on schema rev_private from public;
revoke all on all functions in schema rev_private from public;
grant usage on schema rev_private to authenticated;
grant execute on function rev_private.email(), rev_private.can(text,text), rev_private.is_member(), rev_private.sees(text) to authenticated;

do $$ declare t text; begin
  foreach t in array array['rev_outlets','rev_roles','rev_members','rev_daily','rev_ops','rev_targets','rev_history','rev_debts','rev_item_map','rev_imports','rev_audit'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  foreach t in array array['rev_outlets','rev_roles','rev_members','rev_targets','rev_history','rev_debts','rev_item_map'] loop
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

create policy r on public.rev_outlets for select to authenticated using (rev_private.sees(id));
create policy i on public.rev_outlets for insert to authenticated with check (rev_private.can('settings', id));
create policy u on public.rev_outlets for update to authenticated using (rev_private.can('settings', id)) with check (rev_private.can('settings', id));

create policy r on public.rev_roles for select to authenticated using (rev_private.is_member());
create policy i on public.rev_roles for insert to authenticated with check (rev_private.can('users'));
create policy u on public.rev_roles for update to authenticated using (rev_private.can('users')) with check (rev_private.can('users'));
create policy d on public.rev_roles for delete to authenticated using (rev_private.can('users'));

create policy r on public.rev_members for select to authenticated using (email = rev_private.email() or rev_private.can('users'));
create policy i on public.rev_members for insert to authenticated with check (rev_private.can('users'));
create policy u on public.rev_members for update to authenticated using (rev_private.can('users')) with check (rev_private.can('users'));
create policy d on public.rev_members for delete to authenticated using (rev_private.can('users'));

create policy r on public.rev_daily for select to authenticated
  using (rev_private.can('view', o) and (status = 'approved' or rev_private.can('view_draft', o)));
create policy r on public.rev_ops for select to authenticated using (rev_private.can('view_ops', o));

create policy r on public.rev_targets for select to authenticated using (rev_private.can('view', o));
create policy i on public.rev_targets for insert to authenticated with check (rev_private.can('targets', o));
create policy u on public.rev_targets for update to authenticated using (rev_private.can('targets', o)) with check (rev_private.can('targets', o));
create policy d on public.rev_targets for delete to authenticated using (rev_private.can('targets', o));
create policy r on public.rev_history for select to authenticated using (rev_private.can('view', o));
create policy i on public.rev_history for insert to authenticated with check (rev_private.can('targets', o));
create policy u on public.rev_history for update to authenticated using (rev_private.can('targets', o)) with check (rev_private.can('targets', o));
create policy d on public.rev_history for delete to authenticated using (rev_private.can('targets', o));

create policy r on public.rev_debts for select to authenticated using (rev_private.can('view_debts', o));
create policy i on public.rev_debts for insert to authenticated with check (rev_private.can('edit', o) and rev_private.can('view_debts', o));
create policy u on public.rev_debts for update to authenticated using (rev_private.can('edit', o) and rev_private.can('view_debts', o)) with check (rev_private.can('edit', o) and rev_private.can('view_debts', o));
create policy d on public.rev_debts for delete to authenticated using (rev_private.can('edit', o) and rev_private.can('view_debts', o));

create policy r on public.rev_item_map for select to authenticated using (rev_private.can('import', o));
create policy i on public.rev_item_map for insert to authenticated with check (rev_private.can('import', o));
create policy u on public.rev_item_map for update to authenticated using (rev_private.can('import', o)) with check (rev_private.can('import', o));
create policy d on public.rev_item_map for delete to authenticated using (rev_private.can('import', o));

create policy r on public.rev_imports for select to authenticated using (
  rev_private.can('import') and not exists (select 1 from unnest(outlets) x where not rev_private.can('import', x)));
create policy r on public.rev_audit for select to authenticated using (rev_private.can('audit', o));

-- ===== Nhật ký =====
create function rev_private.audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare a jsonb := '{}'; b jsonb := '{}'; df jsonb; k text; j jsonb;
begin
  if tg_op <> 'INSERT' then a := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then b := to_jsonb(new); end if;
  if a ? 'data' then a := (a - 'data') || coalesce(a->'data','{}'); end if;
  if b ? 'data' then b := (b - 'data') || coalesce(b->'data','{}'); end if;
  if a ? 'g' then a := (a - 'g') || coalesce(a->'g','{}'); end if;
  if b ? 'g' then b := (b - 'g') || coalesce(b->'g','{}'); end if;
  select coalesce(jsonb_object_agg(q.key, jsonb_build_array(a->q.key, b->q.key)),'{}') into df
    from (select jsonb_object_keys(a) as key union select jsonb_object_keys(b)) q
    where (a->q.key) is distinct from (b->q.key) and q.key not in ('v','updated_at','updated_by','approved_at','approved_by');
  if df = '{}' then return null; end if;
  j := case when tg_op = 'DELETE' then a else b end;
  k := coalesce(j->>'d', j->>'ym', j->>'email', j->>'id');
  insert into public.rev_audit(email, tbl, o, key, op, diff)
  values (rev_private.email(), tg_table_name, case when tg_table_name='rev_outlets' then j->>'id' else j->>'o' end, k, tg_op, df);
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['rev_outlets','rev_roles','rev_members','rev_daily','rev_ops','rev_targets','rev_debts'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function rev_private.audit()', t);
  end loop;
end $$;

-- Luôn còn ít nhất một người quản lý được người dùng
create function rev_private.keep_admin() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.rev_members m join public.rev_roles r on r.id=m.role_id where m.active and 'users' = any(r.perms)) then
    raise exception 'Phải còn ít nhất một người có quyền quản lý người dùng';
  end if;
  return null;
end $$;
create trigger keep_admin after update or delete on public.rev_members for each statement execute function rev_private.keep_admin();
create trigger keep_admin after update or delete on public.rev_roles for each statement execute function rev_private.keep_admin();

-- ===== Ghi số liệu =====
create function public.rev_save_days(p_rows jsonb, p_file text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; cur public.rev_daily; ro text; rd date; st text; bef jsonb := '[]'; oldops jsonb; outs text[] := '{}'; n int := 0; nv int; imp uuid; k text; vv jsonb;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 1500 then raise exception 'Dữ liệu không hợp lệ'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    ro := r->>'o'; rd := (r->>'d')::date; st := coalesce(r->>'status','draft');
    if not coalesce(rev_private.can(case when p_file is null then 'edit' else 'import' end, ro), false) then raise exception 'Không có quyền nhập liệu cho %', ro; end if;
    if st not in ('draft','entered') then raise exception 'Trạng thái không hợp lệ'; end if;
    if rd < date '2020-01-01' or rd > (now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'Ngày % không hợp lệ', to_char(rd,'DD/MM/YYYY'); end if;
    if jsonb_typeof(r->'data') is distinct from 'object' or jsonb_typeof(r->'data'->'g') is distinct from 'object' then raise exception 'Dữ liệu không hợp lệ'; end if;
    for k, vv in select * from jsonb_each((r->'data') - 'g' - 'reason') union all select * from jsonb_each(r->'data'->'g') loop
      if jsonb_typeof(vv) not in ('number','null') then raise exception 'Giá trị % không phải số', k; end if;
      if jsonb_typeof(vv) = 'number' and (vv#>>'{}')::numeric < 0 then raise exception 'Giá trị % không được âm', k; end if;
    end loop;
    select * into cur from public.rev_daily where o = ro and d = rd for update;
    if found then
      if cur.status = 'approved' then raise exception 'Ngày % đã duyệt, cần mở khoá trước', to_char(rd,'DD/MM/YYYY'); end if;
      if (r->>'v') is null or cur.v <> (r->>'v')::int then raise exception 'Ngày % vừa được người khác sửa, hãy tải lại', to_char(rd,'DD/MM/YYYY'); end if;
      select data into oldops from public.rev_ops where o = ro and d = rd;
      nv := cur.v + 1;
      bef := bef || jsonb_build_object('o',ro,'d',rd,'v',nv,'old',jsonb_build_object('status',cur.status,'data',cur.data,'ops',oldops));
      update public.rev_daily set data = r->'data', status = st, v = nv, updated_by = rev_private.email(), updated_at = now() where o = ro and d = rd;
    else
      if (r->>'v') is not null then raise exception 'Ngày % vừa bị xoá, hãy tải lại', to_char(rd,'DD/MM/YYYY'); end if;
      bef := bef || jsonb_build_object('o',ro,'d',rd,'v',1,'old',null);
      insert into public.rev_daily(o,d,status,data,updated_by) values (ro,rd,st,r->'data',rev_private.email());
    end if;
    if jsonb_typeof(r->'ops') = 'object' and rev_private.can('view_ops', ro) then
      insert into public.rev_ops(o,d,data) values (ro,rd,r->'ops') on conflict (o,d) do update set data = excluded.data;
    end if;
    if not ro = any(outs) then outs := outs || ro; end if;
    n := n + 1;
  end loop;
  if p_file is not null then
    insert into public.rev_imports(file,outlets,days,before,by_email) values (left(p_file,200),outs,n,bef,rev_private.email()) returning id into imp;
  end if;
  return jsonb_build_object('days',n,'import',imp);
end $$;

create function public.rev_set_status(p_o text, p_days date[], p_status text) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if p_status not in ('approved','entered') then raise exception 'Trạng thái không hợp lệ'; end if;
  if not coalesce(rev_private.can('approve', p_o), false) then raise exception 'Không có quyền duyệt cho %', p_o; end if;
  update public.rev_daily set status = p_status, v = v + 1,
    approved_by = case when p_status='approved' then rev_private.email() end, approved_at = case when p_status='approved' then now() end
  where o = p_o and d = any(p_days) and status = case when p_status='approved' then 'entered' else 'approved' end;
  get diagnostics n = row_count; return n;
end $$;

create function public.rev_undo_import(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare im public.rev_imports; b jsonb; x text; done int := 0; skip int := 0; cur public.rev_daily;
begin
  select * into im from public.rev_imports where id = p_id for update;
  if not found or im.undone_at is not null then raise exception 'Lần import này không còn hoàn tác được'; end if;
  foreach x in array im.outlets loop
    if not coalesce(rev_private.can('import', x), false) then raise exception 'Không có quyền hoàn tác cho %', x; end if;
  end loop;
  for b in select * from jsonb_array_elements(im.before) loop
    select * into cur from public.rev_daily where o = b->>'o' and d = (b->>'d')::date for update;
    if not found or cur.v <> (b->>'v')::int or cur.status = 'approved' then skip := skip + 1; continue; end if;
    if jsonb_typeof(b->'old') = 'object' then
      update public.rev_daily set data = b->'old'->'data', status = b->'old'->>'status', v = v + 1, updated_by = rev_private.email(), updated_at = now() where o = cur.o and d = cur.d;
      if jsonb_typeof(b->'old'->'ops') = 'object' then
        insert into public.rev_ops(o,d,data) values (cur.o,cur.d,b->'old'->'ops') on conflict (o,d) do update set data = excluded.data;
      else delete from public.rev_ops where o = cur.o and d = cur.d; end if;
    else delete from public.rev_daily where o = cur.o and d = cur.d; end if;
    done := done + 1;
  end loop;
  update public.rev_imports set undone_at = now() where id = p_id;
  return jsonb_build_object('done',done,'skipped',skip);
end $$;
revoke all on function public.rev_save_days(jsonb,text), public.rev_set_status(text,date[],text), public.rev_undo_import(uuid) from public, anon;
grant execute on function public.rev_save_days(jsonb,text), public.rev_set_status(text,date[],text), public.rev_undo_import(uuid) to authenticated;

-- Vai trò khởi tạo: tạm thời đủ quyền, chỉnh trong ứng dụng
insert into public.rev_roles(id,name,perms,sort)
select v.id, v.name, array['view','view_draft','view_ops','view_debts','edit','approve','import','export','targets','settings','users','audit'], v.s
from (values ('admin','Quản trị',1),('bgd','Ban giám đốc',2),('mgmt','Management team',3),('investor','Nhà đầu tư',4)) v(id,name,s);
