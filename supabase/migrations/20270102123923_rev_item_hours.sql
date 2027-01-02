-- Món bán theo giờ khách vào của một kỳ, cho Phân tích. Giờ nằm ở phần tử thứ 8 của mỗi món: {"21": [số lượng, tiền hàng]}, chỉ có ở ngày import bằng file chi tiết
-- Chạy bằng quyền người gọi nên RLS vẫn áp dụng; ngày nháp không tính
create function public.rev_item_hours(p_os text[], p_a date, p_z date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with r as (
    select i.o, i.d, e from public.rev_items i join public.rev_daily x on x.o = i.o and x.d = i.d cross join lateral jsonb_array_elements(i.items) e
    where i.o = any(p_os) and i.d between p_a and p_z and x.status <> 'draft' and jsonb_typeof(e->7) = 'object'
  ), s as (
    select r.o, max(e->>0) as code, max(e->>1) as name, e->>2 as unit, max(e->>6) as grp, h.key::int as h, sum((h.value->>0)::numeric) as qty, sum((h.value->>1)::numeric) as amt
    from r cross join lateral jsonb_each(e->7) h
    group by r.o, coalesce(nullif(e->>0,''), e->>1), e->>2, h.key
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_array(o, code, name, unit, grp, h, qty, amt)) from s), '[]'::jsonb),
    'days', coalesce((select jsonb_object_agg(o, n) from (select o, count(distinct d) n from r group by o) t), '{}'::jsonb))
$$;
revoke all on function public.rev_item_hours(text[], date, date) from public, anon;
grant execute on function public.rev_item_hours(text[], date, date) to authenticated;
