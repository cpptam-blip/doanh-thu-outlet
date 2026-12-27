-- Cộng món bán của một kỳ theo outlet, cho Tổng quan. Chạy bằng quyền người gọi nên RLS vẫn áp dụng; ngày nháp không tính
create function public.rev_item_sum(p_os text[], p_a date, p_z date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with r as (
    select i.o, i.d, i.items from public.rev_items i join public.rev_daily x on x.o = i.o and x.d = i.d
    where i.o = any(p_os) and i.d between p_a and p_z and x.status <> 'draft'
  ), s as (
    select r.o, max(e->>0) as code, max(e->>1) as name, e->>2 as unit, max(e->>6) as grp,
      sum((e->>3)::numeric) as qty, sum((e->>4)::numeric) as amt, sum((e->>5)::numeric) as disc
    from r cross join lateral jsonb_array_elements(r.items) e
    group by r.o, coalesce(nullif(e->>0,''), e->>1), e->>2
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_array(o, code, name, unit, qty, amt, disc, grp) order by amt desc) from s), '[]'::jsonb),
    'days', coalesce((select jsonb_object_agg(o, n) from (select o, count(*) n from r group by o) t), '{}'::jsonb))
$$;
revoke all on function public.rev_item_sum(text[], date, date) from public, anon;
grant execute on function public.rev_item_sum(text[], date, date) to authenticated;
