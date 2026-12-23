\set ON_ERROR_STOP 1
insert into rev_outlets(id,name) values ('KALA','K'),('OTR','O');
insert into rev_roles values ('kho','Quản lý outlet','{view,view_draft,view_ops,edit,import,export}',5),('ndt','NĐT','{view,export}',6);
insert into rev_members(email,role_id,outlets) values ('a@x.vn','admin','{*}'),('k@x.vn','kho','{KALA}'),('i@x.vn','ndt','{*}');
create function pg_temp.fails(q text, pat text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then if sqlerrm ilike '%'||pat||'%' then return; end if; raise exception 'SAI LỖI: % <- %', sqlerrm, q; end;
  raise exception 'ĐÁNG LẼ PHẢI CHẶN: %', q; end $$;
create function pg_temp.eq(a anyelement, b anyelement, m text) returns void language plpgsql as $$ begin if a is distinct from b then raise exception 'FAIL %: % <> %', m,a,b; end if; raise notice 'ok %', m; end $$;
set role authenticated;
-- người lạ đã đăng nhập
set request.jwt.claims='{"email":"la@x.vn"}';
select pg_temp.eq((select count(*) from rev_outlets),0::bigint,'người lạ không thấy outlet');
select pg_temp.eq((select count(*) from rev_roles),0::bigint,'người lạ không thấy vai trò');
select pg_temp.fails($$select rev_save_days('[{"o":"KALA","d":"2026-12-01","data":{"g":{}}}]')$$,'quyền');
-- không có email
set request.jwt.claims='{}';
select pg_temp.fails($$select rev_save_days('[{"o":"KALA","d":"2026-12-01","data":{"g":{}}}]')$$,'quyền');
-- quản lý Kala
set request.jwt.claims='{"email":"K@x.vn"}';
select rev_save_days('[{"o":"KALA","d":"2026-12-01","status":"entered","data":{"g":{"beer":100},"pax":2},"ops":{"weather":"Bão"}}]');
select pg_temp.fails($$select rev_save_days('[{"o":"OTR","d":"2026-12-01","data":{"g":{}}}]')$$,'quyền');
select pg_temp.fails($$select rev_save_days('[{"o":"KALA","d":"2026-12-01","data":{"g":{}}}]')$$,'người khác');
select pg_temp.fails($$select rev_save_days('[{"o":"KALA","d":"2036-12-01","data":{"g":{}}}]')$$,'không hợp lệ');
select pg_temp.fails($$select rev_save_days('[{"o":"KALA","d":"2026-12-02","data":{"g":{"beer":"x"}}}]')$$,'không phải số');
select pg_temp.fails($$select rev_save_days('[{"o":"KALA","d":"2026-12-02","data":{"g":{"beer":-1}}}]')$$,'âm');
select pg_temp.fails($$select rev_save_days('[{"o":"KALA","d":"2026-12-02","status":"approved","data":{"g":{}}}]')$$,'Trạng thái');
select pg_temp.fails($$select rev_set_status('KALA','{2026-12-01}','approved')$$,'duyệt');
select pg_temp.fails($$update rev_daily set status='approved'$$,'permission denied');
select pg_temp.fails($$insert into rev_members(email,role_id) values ('z@x.vn','admin')$$,'row-level');
update rev_roles set perms='{users}' ; select pg_temp.eq((select count(*) from rev_roles where perms='{users}'),0::bigint,'không tự nâng quyền');
select pg_temp.eq((select count(*) from rev_outlets),1::bigint,'chỉ thấy outlet được giao');
-- nhà đầu tư
set request.jwt.claims='{"email":"i@x.vn"}';
select pg_temp.eq((select count(*) from rev_daily),0::bigint,'NĐT không thấy ngày chưa duyệt');
set request.jwt.claims='{"email":"a@x.vn"}';
select pg_temp.eq(rev_set_status('KALA','{2026-12-01}','approved'),1,'duyệt');
select pg_temp.fails($$select rev_save_days('[{"o":"KALA","d":"2026-12-01","v":2,"data":{"g":{}}}]')$$,'đã duyệt');
set request.jwt.claims='{"email":"i@x.vn"}';
select pg_temp.eq((select count(*) from rev_daily),1::bigint,'NĐT thấy ngày đã duyệt');
select pg_temp.eq((select count(*) from rev_ops),0::bigint,'NĐT không thấy vận hành');
select pg_temp.eq((select count(*) from rev_audit),0::bigint,'NĐT không thấy nhật ký');
-- import + hoàn tác
set request.jwt.claims='{"email":"a@x.vn"}';
select rev_set_status('KALA','{2026-12-01}','entered');
select rev_save_days('[{"o":"KALA","d":"2026-12-01","v":3,"status":"entered","data":{"g":{"beer":999}}},{"o":"OTR","d":"2026-12-01","status":"entered","data":{"g":{"beer":5}}}]','f.xlsx');
select pg_temp.eq((select count(*) from rev_daily),2::bigint,'import 2 ngày');
select rev_undo_import((select id from rev_imports));
select pg_temp.eq((select data->'g'->>'beer' from rev_daily where o='KALA'),'100','hoàn tác về số cũ');
select pg_temp.eq((select count(*) from rev_daily),1::bigint,'hoàn tác xoá ngày mới');
select pg_temp.eq((select data->>'weather' from rev_ops where o='KALA'),'Bão','vận hành còn nguyên');
select pg_temp.fails($$delete from rev_members where email='a@x.vn'$$,'ít nhất một');
select pg_temp.fails($$update rev_roles set perms='{view}' where id='admin'$$,'ít nhất một');
select pg_temp.eq((select count(*)>5 from rev_audit),true,'có nhật ký');
set role anon; set request.jwt.claims='';
select pg_temp.fails('select * from rev_daily','permission denied');
select pg_temp.fails($$select rev_set_status('KALA','{2026-12-01}','approved')$$,'permission denied');
