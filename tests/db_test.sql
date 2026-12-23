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
-- management team: sửa outlet của mình, chỉ xem outlet khác
reset role; set request.jwt.claims='{"email":"a@x.vn"}'; insert into rev_outlets(id,name) values ('1920','L');
insert into rev_members(email,role_id) values ('mk@x.vn','mgmt'),('ml@x.vn','mgmt_1920'),('mo@x.vn','mgmt_otr');
insert into rev_debts(o,d,debtor,amount) values ('KALA','2026-12-01','X',100),('OTR','2026-12-01','Y',100);
insert into rev_targets(o,ym,data) values ('OTR','2027-01','{"net":5}'),('KALA','2027-01','{"net":5}');
insert into rev_daily(o,d,status,data) values ('OTR','2026-12-05','entered','{"g":{"beer":7}}');
set role authenticated; set request.jwt.claims='{"email":"mo@x.vn"}';
select pg_temp.eq((select count(distinct o) from rev_daily),2::bigint,'team OTR xem được Kala');
select pg_temp.eq((select count(*) from rev_debts),2::bigint,'team OTR xem được công nợ Kala');
select rev_save_days('[{"o":"OTR","d":"2026-12-06","status":"entered","data":{"g":{"beer":1}}}]');
select rev_save_days('[{"o":"OTR","d":"2026-12-07","status":"entered","data":{"g":{"beer":1}}}]','otr.xlsx');
select pg_temp.fails($$select rev_save_days('[{"o":"KALA","d":"2026-12-06","data":{"g":{}}}]')$$,'quyền');
select pg_temp.fails($$select rev_save_days('[{"o":"OTR","d":"2026-12-08","data":{"g":{}}},{"o":"KALA","d":"2026-12-06","data":{"g":{}}}]','x.xlsx')$$,'quyền');
select pg_temp.fails($$select rev_set_status('KALA','{2026-12-01}','approved')$$,'duyệt');
select pg_temp.fails($$select rev_set_status('OTR','{2026-12-05}','approved')$$,'duyệt');
with x as (update rev_debts set amount=1 where o='KALA' returning 1) select pg_temp.eq((select count(*) from x),0::bigint,'không sửa công nợ Kala');
with x as (delete from rev_debts where o='KALA' returning 1) select pg_temp.eq((select count(*) from x),0::bigint,'không xoá công nợ Kala');
with x as (update rev_debts set amount=1 where o='OTR' returning 1) select pg_temp.eq((select count(*) from x),1::bigint,'sửa công nợ của mình');
with x as (update rev_targets set data='{}' returning 1) select pg_temp.eq((select count(*) from x),0::bigint,'không sửa mục tiêu');
with x as (update rev_roles set write_outlets='{*}' returning 1) select pg_temp.eq((select count(*) from x),0::bigint,'không tự mở rộng quyền');
with x as (update rev_outlets set name='z' returning 1) select pg_temp.eq((select count(*) from x),0::bigint,'không sửa outlet');
select pg_temp.fails($$insert into rev_debts(o,d,debtor,amount) values ('KALA','2026-12-01','Z',1)$$,'row-level');
select pg_temp.fails($$insert into rev_item_map values ('KALA','k','beer')$$,'row-level');
set request.jwt.claims='{"email":"mk@x.vn"}';
select pg_temp.fails($$select rev_undo_import((select id from rev_imports where file='otr.xlsx'))$$,'hoàn tác');
select rev_save_days('[{"o":"KALA","d":"2026-12-09","status":"entered","data":{"g":{"beer":1}}}]');
set request.jwt.claims='{"email":"ml@x.vn"}';
select rev_save_days('[{"o":"1920","d":"2026-12-09","status":"entered","data":{"g":{"beer":1}}}]');
select pg_temp.fails($$select rev_save_days('[{"o":"OTR","d":"2026-12-09","data":{"g":{}}}]')$$,'quyền');
