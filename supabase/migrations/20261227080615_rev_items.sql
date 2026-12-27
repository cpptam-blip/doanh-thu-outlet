-- Chi tiết món theo ngày lấy từ báo cáo "Doanh thu theo mặt hàng" của CukCuk.
-- items: mảng [mã, tên, đơn vị, số lượng, tiền hàng, khuyến mại, nhóm]
create table public.rev_items (
  o text not null, d date not null, items jsonb not null check (jsonb_typeof(items) = 'array'),
  updated_at timestamptz not null default now(),
  primary key (o,d), foreign key (o,d) references public.rev_daily(o,d) on delete cascade
);
alter table public.rev_items enable row level security;
revoke all on public.rev_items from anon, authenticated;
grant select on public.rev_items to authenticated;
-- Xem được ngày nào thì xem được món của ngày đó
create policy r on public.rev_items for select to authenticated using (
  exists (select 1 from public.rev_daily x where x.o = rev_items.o and x.d = rev_items.d));

create function public.rev_save_items(p_rows jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare r jsonb; ro text; rd date; st text; n int := 0;
begin
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 200 then raise exception 'Dữ liệu không hợp lệ'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    ro := r->>'o'; rd := (r->>'d')::date;
    if not coalesce(rev_private.can('import', ro), false) then raise exception 'Không có quyền nhập liệu cho %', ro; end if;
    if jsonb_typeof(r->'items') is distinct from 'array' or jsonb_array_length(r->'items') > 3000 or pg_column_size(r->'items') > 1000000 then raise exception 'Dữ liệu không hợp lệ'; end if;
    select status into st from public.rev_daily where o = ro and d = rd for update;
    if not found then raise exception 'Ngày % chưa có số', to_char(rd,'DD/MM/YYYY'); end if;
    if st = 'approved' then raise exception 'Ngày % đã duyệt, cần mở khoá trước', to_char(rd,'DD/MM/YYYY'); end if;
    insert into public.rev_items(o,d,items) values (ro,rd,r->'items') on conflict (o,d) do update set items = excluded.items, updated_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.rev_save_items(jsonb) from public, anon;
grant execute on function public.rev_save_items(jsonb) to authenticated;
