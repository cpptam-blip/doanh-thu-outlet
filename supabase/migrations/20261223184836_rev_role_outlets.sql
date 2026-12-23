-- Mỗi vai trò có danh sách outlet được nhập, sửa. Xem số vẫn theo outlet giao cho từng người.
alter table public.rev_roles add column write_outlets text[] not null default '{*}';

create or replace function rev_private.can(p text, p_o text default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rev_members m join public.rev_roles r on r.id = m.role_id
    where m.email = rev_private.email() and m.email <> '' and m.active and p = any(r.perms)
      and (p_o is null or '*' = any(m.outlets) or p_o = any(m.outlets))
      and (p not in ('edit','approve','import','targets','settings')
        or case when p_o is null then cardinality(r.write_outlets) > 0 else '*' = any(r.write_outlets) or p_o = any(r.write_outlets) end))
$$;

-- Management team theo outlet: sửa outlet của mình, chỉ xem outlet khác
alter table public.rev_roles disable trigger keep_admin; -- dự án mới chưa có người dùng nào
update public.rev_roles set name = 'Management team Kala', write_outlets = '{KALA}',
  perms = array['view','view_draft','view_ops','view_debts','edit','import','export'] where id = 'mgmt';
update public.rev_roles set sort = 6 where id = 'investor';
alter table public.rev_roles enable trigger keep_admin;
insert into public.rev_roles(id,name,perms,sort,write_outlets) values
  ('mgmt_1920','Management team 1920',array['view','view_draft','view_ops','view_debts','edit','import','export'],4,'{1920}'),
  ('mgmt_otr','Management team OTR',array['view','view_draft','view_ops','view_debts','edit','import','export'],5,'{OTR}');
