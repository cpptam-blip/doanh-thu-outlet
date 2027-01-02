// Số trong file này là số bịa để thử
import assert from 'node:assert/strict';
import { Data, checks } from '../js/calc.js';
import { day, month, files, explain, typo, compare } from '../js/diagnose.js';
import { parse, combine, join, guessGroup } from '../js/cukcuk.js';
const out = { id: 'AA', name: 'AA', svc_incl: true, svc_rate: .05, capacity: 100 }, ops = Object.fromEntries(['weather', 'staff', 'tech', 'show', 'complaint', 'incident', 'goods', 'event'].map(k => [k, 'x']));
// Ngày chuẩn: món 20.000.000 + VAT 2.000.000 = 22.000.000
const base = { g: { beer: 12e6, food: 7e6, other: 1e6 }, vat: 2e6, pos: 22e6, card: 12e6, trf: 6e6, cash: 4e6, pax: 40, bill: 20 };
const run = (p, a, extra = []) => { const D = new Data({ outlets: [out], daily: [{ o: 'AA', d: '2026-01-05', status: 'entered', data: { ...base, ...p } }, ...extra], ops: [{ o: 'AA', d: '2026-01-05', data: ops }], acct: a ? [{ o: 'AA', d: '2026-01-05', ...a }] : [] }); return day(D, 'AA', '2026-01-05'); };
const has = (F, t, fix) => assert.ok(F.some(f => t.test(f.t) && (!fix || fix.test(f.fix))), JSON.stringify(F));
assert.deepEqual(run({}), []);
{ const F = run({ sur: 1e6 }); has(F, /Phụ thu 1\.000\.000 ₫ đang tính 2 lần/); assert.equal(F.length, 1); assert.equal(F[0].act, 'sur'); assert.ok(F[0].sure); }
{ const F = run({ sur: 3e5, g: { beer: 12e6, food: 7.7e6, other: 1e5 } }); assert.ok(!F.some(f => f.act === 'sur' && f.sure)); }
has(run({ g: { ...base.g, beer: 21e6 } }), /cao hơn hoá đơn 9\.000\.000/, /Beer có thể gõ đảo hai chữ số: 21\.000\.000 ₫, đúng ra là 12\.000\.000/);
has(run({ g: { ...base.g, food: 14e6 } }), /cao hơn hoá đơn 7\.000\.000/, /một nửa nhóm Food/);
has(run({ pos: 20e6, vat: 2e6, card: 12e6 }), /chưa gồm VAT/);
has(run({ pos: 23.456e6 }), /DT\+\+ POS .* có thể nhập sai/, /22\.000\.000/);
{ const F = run({ g: { beer: 12e6, food: 2.5e6, other: 1e6 } }); has(F, /thấp hơn hoá đơn 4\.500\.000/, /VAT khớp với hoá đơn/); assert.equal(F.length, 1); }
has(run({ card: 21e6 }), /cao hơn DT\+\+ 9/, /Thẻ có thể gõ đảo/);
has(run({ cardtrf: 6e6 }), /cao hơn DT\+\+ 6/, /Thẻ, Chuyển khoản và Thẻ\/CK|Chuyển khoản và Thẻ\/CK/);
has(run({ exp: 1.3e6 }), /cao hơn DT\+\+ 1\.300\.000/, /Bằng đúng khoản Chi.*2\.700\.000/);
has(run({ trf: 5.6e6 }), /thấp hơn DT\+\+ 400\.000/, /chưa thu đủ/);
has(run({ trf: 5.6e6 }, { cash: 4e6, card: 12e6, trf: 6e6 }), /thấp hơn DT\+\+ 400\.000/, /Số kế toán khớp.*Chuyển khoản 6\.000\.000/);
has(run({ card: 0, trf: 0, cash: 0 }), /Chưa có thanh toán/);
has(run({}, { cash: 4e6, card: 12.5e6, trf: 5.5e6 }), /500\.000 ₫: CukCuk ghi Chuyển khoản, kế toán ghi Thẻ/);
has(run({ exp: 5e5, cash: 3.5e6 }, { cash: 4e6, card: 12e6, trf: 6e6 }), /cao hơn CukCuk 500\.000 ₫ ở Tiền mặt/, /khoản Chi/);
assert.deepEqual(run({}, { cash: 4e6, card: 12e6, trf: 6e6 }), []);
has(run({}, null, [{ o: 'AA', d: '2026-01-03', status: 'entered', data: base }]), /giống hệt ngày 03\/01\/2026/);
has(run({ pax: 15 }), /20 hoá đơn nhưng chỉ có 15 khách/); has(run({ pax: 0 }), /Thiếu Pax/);
// Cảnh báo nào của app cũng phải có ít nhất một dòng ở Tìm lỗi
for (const p of [{ sur: 7 }, { sur: 1e5 }, { vat: 3e6 }, { vat: 0 }, { pax: 150 }, { bill: 0 }, { disc: 2e6 }, { h_19: 5e6 }, { hp_19: 3, h_19: 22e6 }, { debt: 5e3 }, { pos: 0, card: 1 }]) { const k = checks({ data: { ...base, ...p } }, out, {}); if (k.err.length + k.warn.length) assert.ok(run(p).length, JSON.stringify([p, k])); }
{ const D = new Data({ outlets: [out], daily: [{ o: 'AA', d: '2026-01-03', status: 'entered', data: base }, { o: 'AA', d: '2026-01-05', status: 'entered', data: { ...base, pos: 23.1e6, card: 13.1e6 } }], ops: [] }), M = month(D, ['AA'], '2026-01-05', '2026-01-06'); assert.deepEqual(M.filter(x => x.lv > 1).map(x => x.d), ['2026-01-05', '2026-01-04']); assert.equal(month(D, ['AA'], '2025-12-05', '2026-01-06').length, 0); }
assert.equal(typo(1200, 900), 'đảo hai chữ số'); assert.equal(typo(120, 1080), 'thiếu một số 0'); assert.equal(typo(1200, -1080), 'thừa một số 0'); assert.equal(typo(1200, 100), '');

// Từng hoá đơn
const H = [['BẢNG KÊ HÓA ĐƠN'], ['Từ ngày 05/01/2026 đến ngày 05/01/2026'], ['Ngày', 'Giờ vào - ra', 'Số hóa đơn', 'Doanh thu', null, null, null, null, 'Số người', 'Khách hàng/đối tác thanh toán', null, null, 'Bàn', 'Ghi chú'], [null, null, null, 'Tổng (9)', 'Tiền hàng (1)', 'Tiền phí (2)', 'Tiền thuế GTGT (3)', 'Chưa trả', null, 'Tiền mặt', 'Chuyển khoản', 'VISA']];
const bill = (no, t, goods, x = {}) => [1, t, String(1000 + no), goods * 1.1, goods, 0, x.vat ?? goods * .1, 0, x.pax ?? 2, x.paid ?? goods * 1.1, 0, 0, 'B' + no, x.note || ''];
const kv = rows => ({ ...parse([...H, ...rows], 'a.xls', []), o: 'AA' }), it = rows => ({ kind: 'items', file: 'b.xls', o: 'AA', d: '2026-01-05', items: rows.map(([group, amount]) => ({ code: '', name: 'x', unit: '', qty: 1, amount, disc: 0, group })) });
const go = (b, i, saved) => { const { recs } = combine([b, i].filter(Boolean), (o, g) => guessGroup(g), () => out); return { r: recs[0], F: files(recs[0], saved, out) }; };
const R = [bill(1, '19:00 - 20:00', 1e6), bill(2, '19:30 - 21:00', 1.7e6), bill(3, '20:00 - 23:10', 2.3e6), bill(4, '22:00 - 00:20', 9e5), bill(5, '23:00 - 01:05', 1.45e6)];
{ const { F } = go(kv(R), it([['Beer', 5e6]])); assert.equal(F.length, 1); assert.ok(F[0].sure); assert.deepEqual(F[0].bills.map(b => b.no), ['1004', '1005']); assert.match(F[0].fix, /00:20.*Chi tiết doanh thu/); }
{ const { F } = go(kv(R), it([['Beer', 7.35e6]])); assert.deepEqual(F, []); }
{ const { F } = go(kv(R), it([['Beer', 5.65e6]])); assert.deepEqual(F[0].bills.map(b => b.no), ['1002']); assert.ok(!F[0].sure); }
{ const { F } = go(kv(R), it([['Beer', 3.35e6]])); assert.deepEqual(F[0].bills.map(b => b.no), ['1002', '1003']); assert.equal(F[0].sure, undefined); }
{ const { F } = go(kv(R), it([['Beer', 7.301e6]])); assert.match(F[0].fix, /Không có hoá đơn nào/); assert.ok(!F[0].bills); }
{ const { F } = go(kv([...R, bill(6, '20:00 - 21:00', 6e5, { note: 'Đã hủy (FOC)' })]), it([['Beer', 7.95e6]])); assert.match(F[0].t, /thừa 600\.000/); assert.deepEqual(F[0].bills.map(b => b.no), ['1006']); }
{ const { F } = go(kv([R[0], bill(2, '19:00 - 20:00', 1e6, { paid: 6e5 }), bill(3, '19:00 - 20:00', 1e6, { paid: 1.2e6 }), bill(5, '19:00 - 20:00', 1e6, { pax: 0 })])); assert.match(F.map(f => f.t).join('\n'), /1 hoá đơn thu thiếu, tổng 500\.000[^]*1 hoá đơn thu dư, tổng 100\.000[^]*chưa ghi số người[^]*thiếu số hoá đơn 1004/); }
{ const { r } = go(kv(R), it([['Beer', 7.35e6]])), sv = { g: { beer: 7.35e6 }, pos: 8.085e6, vat: 7.35e5, pax: 11, bill: 5, cash: 8.085e6 }; assert.deepEqual(compare(sv, join(sv, r)), [['Pax', 11, 10]]); }
assert.equal(explain([], 5), null);
// Import lại file theo món thì bỏ phụ thu đã nằm trong nhóm Khác, phụ thu khác thì giữ
{ const { r } = go(null, it([['Beer', 1e6], ['Phụ thu', 2e5]])); assert.equal(join({ g: {}, sur: 2e5 }, r).sur, undefined); assert.equal(join({ g: {}, sur: 3e5 }, r).sur, 3e5); }
{ const big = Array.from({ length: 700 }, (_, i) => bill(i, '19:00 - 20:00', 1e5 + i * 5e3)), t = Date.now(); go(kv(big), it([['Beer', 1e8]])); assert.ok(Date.now() - t < 1500); }
// File theo món bị cắt lúc 0h: gộp file ngày hôm sau khi khớp đúng phần thiếu, không khớp thì để riêng
{ const nx = m => ({ ...it([['Beer', m - 1e5], ['Food', 1e5]]), d: '2026-01-06' }), f = m => combine([nx(m), kv(R), it([['Beer', 5e6]])], (o, g) => guessGroup(g), () => out).recs, a = f(2.35e6); assert.equal(a.length, 1); assert.deepEqual([a[0].d, a[0].data.g], ['2026-01-05', { beer: 7.25e6, food: 1e5 }]); assert.deepEqual(files(a[0], null, out), []); assert.match(a[0].notes.join(), /gộp 2\.350\.000 ₫ món sau 0h từ file ngày 06\/01/); assert.equal(a[0].items.items.length, 2); assert.equal(f(2.36e6).length, 2); }
// File chi tiết theo hoá đơn và mặt hàng (số bịa)
{ const HD = ['Ngày', 'Giờ vào - ra', 'Số hóa đơn', 'Mã món', 'Tên món', 'ĐVT', 'SL bán', 'Đơn giá', 'Doanh thu', '', '', '', '', 'Nhóm thực đơn', 'Khách hàng', 'Số người', 'Bàn'], H2 = ['', '', '', '', '', '', '', '', 'Tổng', 'Tiền hàng', 'Tiền phí', 'Tiền thuế GTGT', 'Khuyến mại', '', '', '', ''];
  const one = (no, t, goods, k = 0) => { const n = goods - k; return [[1, t, String(1000 + no), '', '', '', 2, '', n * 1.1, goods, 0, n * .1, k, '', 'Khách Bí Mật 0900', 2, 'B' + no], [1, t, String(1000 + no), 'A1', 'Bia', 'Chai', 2, 0, n * 1.1, goods, 0, n * .1, k, 'Beer', 'Khách Bí Mật 0900', '', '']]; };
  const ct = (bs, { f = 'Tất cả', plus = 0, n = 'c.xls' } = {}) => ({ ...parse([['CHI TIẾT DOANH THU THEO HÓA ĐƠN VÀ MẶT HÀNG'], ['Từ ngày 05/01/2026 đến ngày 05/01/2026'], ['Hình thức PV:Tất cả; Khu vực:' + f + '; NVKD:Tất cả; '], HD, H2, ...bs.flatMap(b => one(...b)), ['', '', '', '', '', '', 0, '', bs.reduce((s, b) => s + (b[2] - (b[3] || 0)) * 1.1, plus), bs.reduce((s, b) => s + b[2], 0), 0]], n, []), o: 'AA' });
  const all = [[1, '19:00 - 20:00', 1e6], [2, '19:30 - 21:00', 1.7e6], [3, '20:00 - 23:10', 2.3e6], [4, '22:00 - 00:20', 9e5], [5, '23:00 - 01:05', 1.45e6]], c = ct(all);
  assert.deepEqual([c.kind, c.detail, c.bill, c.pax, Math.round(c.pos), c.items.length, c.items[0].amount, c.items[0].qty], ['items', true, 5, 10, 8085000, 1, 7.35e6, 10]); assert.ok(!JSON.stringify(c).includes('Bí Mật')); assert.deepEqual(c.items[0].hrs, { 19: [4, 2.7e6], 20: [2, 2.3e6], 22: [2, 9e5], 23: [2, 1.45e6] });
  { const { r, F } = go(kv(R), c); assert.deepEqual(F, []); assert.deepEqual(r.notes, []); assert.equal(r.data.g.beer, 7.35e6); assert.equal(r.data.cash, 8.085e6); }
  has(go(kv(R), ct(all.slice(0, 4))).F, /File chi tiết thiếu 1 hoá đơn, tổng 1\.595\.000/); has(go(kv(R.slice(1)), c).F, /Bảng kê thiếu 1 hoá đơn/); has(go(kv([...R.slice(1), bill(1, '19:00 - 20:00', 1e6, { note: 'Đã hủy HĐ' })]), c).F, /1 hoá đơn đã huỷ vẫn còn/); has(go(kv(R), ct([[1, '19:00 - 20:00', 1.1e6], ...all.slice(1)])).F, /1 hoá đơn có số tiền khác nhau/);
  // Có file chi tiết thì bỏ file theo món cũ, thứ tự nào cũng vậy; hai file chi tiết thì báo
  for (const L of [[c, it([['Beer', 9e6]])], [it([['Beer', 9e6]]), c]]) { const r = combine([kv(R), ...L], (o, g) => guessGroup(g), () => out).recs[0]; assert.deepEqual([r.errs, r.data.g.beer], [[], 7.35e6]); } assert.deepEqual(combine([c, c], (o, g) => guessGroup(g), () => out).recs[0].errs, ['Có 2 file chi tiết']);
  // Chưa có bảng kê: lấy được DT++, VAT, Pax, Bill, giờ; giữ thanh toán đã có
  { const { r } = go(null, c), j = join({ g: {}, cash: 5, focv: 7, hp_9: 1, pos: 1 }, r); assert.deepEqual([j.pos, j.vat, j.pax, j.bill, j.hp_19, j.hp_9, j.cash, j.focv], [8085000, 735000, 10, 5, 4, undefined, 5, 7]); }
  { const d = ct([[1, '19:00 - 20:00', 1e6, 1e5]]); assert.equal(go(null, d).r.data.disc, 1e5); }
  assert.throws(() => ct(all, { f: 'Sân' }), /đang lọc Khu vực/); assert.throws(() => ct(all, { plus: 5e3 }), /không khớp/);
}
console.log('diagnose: ok');
