-- Số thanh toán kế toán nhập, để đối chiếu với CukCuk. Trống nghĩa là chưa nhập
create table public.rev_acct (
  o text not null references public.rev_outlets(id), d date not null,
  cash numeric check (cash >= 0), card numeric check (card >= 0), trf numeric check (trf >= 0),
  updated_by text, updated_at timestamptz not null default now(), primary key (o,d)
);
alter table public.rev_acct enable row level security;
revoke all on public.rev_acct from anon, authenticated;
grant select, insert, update on public.rev_acct to authenticated;

-- Quyền 'acct' (nhập số kế toán) cũng theo danh sách outlet được sửa của vai trò
create or replace function rev_private.can(p text, p_o text default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rev_members m join public.rev_roles r on r.id = m.role_id
    where m.email = rev_private.email() and m.email <> '' and m.active and p = any(r.perms)
      and (p_o is null or '*' = any(m.outlets) or p_o = any(m.outlets))
      and (p not in ('edit','approve','import','targets','settings','acct')
        or case when p_o is null then cardinality(r.write_outlets) > 0 else '*' = any(r.write_outlets) or p_o = any(r.write_outlets) end))
$$;

-- Xem được ngày nào thì xem được số kế toán của ngày đó
create policy r on public.rev_acct for select to authenticated using (
  rev_private.can('acct', o) or exists (select 1 from public.rev_daily x where x.o = rev_acct.o and x.d = rev_acct.d));
create policy i on public.rev_acct for insert to authenticated with check (rev_private.can('acct', o));
create policy u on public.rev_acct for update to authenticated using (rev_private.can('acct', o)) with check (rev_private.can('acct', o));

create function rev_private.acct_stamp() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.d < date '2020-01-01' or new.d > (now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'Ngày % không hợp lệ', to_char(new.d,'DD/MM/YYYY'); end if;
  new.updated_by := rev_private.email(); new.updated_at := now(); return new;
end $$;
revoke all on function rev_private.acct_stamp() from public;
create trigger stamp before insert or update on public.rev_acct for each row execute function rev_private.acct_stamp();
create trigger audit after insert or update or delete on public.rev_acct for each row execute function rev_private.audit();

-- Bảng ghép tên món với nhóm: ai xem được doanh thu thì đọc được, để nhóm món hiện giống nhau
alter policy r on public.rev_item_map using (rev_private.can('view', o));

update public.rev_roles set perms = perms || '{acct}' where id = 'admin' and not 'acct' = any(perms);
insert into public.rev_roles(id,name,perms,sort,write_outlets) values
  ('acct','Kế toán chi nhánh','{view,view_draft,acct}',7,'{*}');
