// Kiểm thử công thức bằng số giả định
import assert from 'node:assert/strict';
import { computeDay, checks, monthTargets, factor, period, prevDate, lastYear, addMonths, Data, shiftAt } from '../js/calc.js';
const incl = { id: 'A', name: 'A', svc_rate: 0.05, svc_incl: true, vat_eff: 0.1, capacity: 100, coef: [1, 1, 1, 1, 2, 2, 2] }, excl = { ...incl, svc_incl: false };
const near = (a, b, e = 1) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

let x = computeDay({ g: { beer: 1050000, cct: 1050000 }, vat: 200000 }, incl);
assert.equal(x.svc, 100000); assert.equal(x.net, 2000000); assert.equal(x.dt, 2300000); assert.equal(x.t.cct, 1050000); assert.equal(x.t.bev, 1050000);
x = computeDay({ g: { beer: 2000000 }, vat: 210000 }, excl); assert.equal(x.net, 2000000); assert.equal(x.dt, 2310000);
assert.equal(computeDay({ g: { beer: 1000 }, pos: 5000 }, incl).dt, 5000);

let k = checks({ data: { g: { beer: 1050000 }, vat: 105000, cash: 1155000, pax: 5, bill: 2 } }, incl); assert.deepEqual([k.err, k.warn], [[], []]);
k = checks({ data: { g: { beer: 1050000 }, vat: 105000, cash: 1000000, pax: 5 } }, incl); assert.equal(k.err.length, 2);
assert.ok(checks({ data: { g: {} } }, incl).empty);

// VAT: năm 2026 theo outlet, từ 01/01/2027 là 10%
{ const o8 = { ...incl, vat_eff: 0.0948, limits: { vatMin: 0.08, vatMax: 0.1 } }, rec = (d, vat) => ({ d, data: { g: { beer: 1050000 }, vat, cash: 1050000 + vat, pax: 5, bill: 2 } });
  near(factor(o8, '2026-12'), 1.05 * 1.0948, 1e-9); near(factor(o8, '2027-01'), 1.155, 1e-9); near(factor(o8, '2027-01-01'), 1.155, 1e-9);
  assert.deepEqual(checks(rec('2026-12-31', 99000), o8).warn, []); assert.deepEqual(checks(rec('2027-01-01', 105000), o8).warn, []); assert.deepEqual(checks(rec('2027-01-01', 99000), o8).warn, ['VAT 9,43%, phải là 10%']);
  assert.equal(checks({ data: rec('', 99000).data }, o8, { d: '2027-01-01' }).warn.length, 1);
  const T = new Data({ outlets: [o8], targets: [{ o: 'A', ym: '2026-12', data: { net: 31e6 } }, { o: 'A', ym: '2027-01', data: { net: 31e6 } }] }), ds = ['2026-12-31', '2027-01-01'];
  near(T.sumTargetNet(['A'], ds), T.target('A', ds[0]) / (1.05 * 1.0948) + T.target('A', ds[1]) / 1.155); near(T.sumTargetNet(['A'], Array.from({ length: 31 }, (_, i) => '2027-01-' + String(i + 1).padStart(2, '0'))), 31e6); }
// Ca cuối kết thúc 05:00 thì nhận cả hoá đơn 5–6 giờ sáng; kết thúc 03:00 thì không
{ const at = to => computeDay({ g: { beer: 1000 }, pos: 1100, h_8: 100, h_5: 600, h_3: 400 }, { ...incl, shifts: [{ id: 'a', name: 'A', from: 300, to: 900 }, { id: 'b', name: 'B', from: 1260, to }] }).ca;
  assert.equal(at(1740).b.dt, 1000); assert.equal(at(1740).a.dt, 100); assert.ok(!at(1740)._); assert.equal(at(1620)._.dt, 1000); assert.equal(shiftAt({ shifts: [{ id: 'a', from: 300, to: 900 }, { id: 'b', from: 1260, to: 1740 }] }, 300).id, 'a'); }

const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
let t = monthTargets(incl, { net: 1e9, wd: 4e8, we: 6e8 }, '2027-02'); near(sum(t), 1e9 * factor(incl)); near(['01', '02', '03', '04'].reduce((s, d) => s + t['2027-02-' + d], 0) * 4, 4e8 * factor(incl));
t = monthTargets(incl, { net: 1e9, ov: { '2027-02-14': 1e8 } }, '2027-02'); assert.equal(t['2027-02-14'], 1e8); near(sum(t), 1e9 * factor(incl));

assert.deepEqual(period('week', '2027-01-01'), { from: '2026-12-28', to: '2027-01-03' }); assert.deepEqual(period('quarter', '2028-02-29'), { from: '2028-01-01', to: '2028-03-31' });
assert.equal(addMonths('2027-03-31', -1), '2027-02-28'); assert.equal(prevDate('week', '2027-01-04'), '2026-12-28'); assert.equal(lastYear('day', '2027-01-01'), '2026-01-02');

const day = (d, v, p) => ({ o: 'A', d, status: 'entered', data: { g: { beer: v }, pos: v * 1.1, pax: p, bill: 1 } });
const D = new Data({ outlets: [incl], daily: [day('2027-01-01', 1050000, 1), day('2027-01-02', 2100000, 9), { ...day('2027-01-03', 9e9, 1), status: 'draft' }], history: [{ o: 'A', ym: '2026-12', net: 31e6, pax: 310 }] });
const a = D.agg(['A'], ['2027-01-01', '2027-01-02', '2027-01-03']); assert.equal(a.n, 2); near(a.ta, 300000); // cộng tử và mẫu rồi mới chia
const e = D.agg(['A'], Array.from({ length: 31 }, (_, i) => '2026-12-' + String(i + 1).padStart(2, '0'))); assert.ok(e.isEst); near(e.net, 31e6);
const D2 = new Data({ outlets: [incl], daily: [day('2026-12-01', 1050000, 1)], history: [{ o: 'A', ym: '2026-12', net: 31e6, pax: 310 }] }), m = D2.months('A', '2026')[11];
assert.equal(m.base.net, 31e6); near(m.act.net, 1e6); // ước tính cả tháng và thực đạt tách riêng
assert.equal(D2.agg(['A'], ['2026-12-01', '2026-12-02']).nEst, 0); // tháng có số thật thì không cộng thêm ước tính
// Ca làm việc
import { build, merge, toMin } from '../js/importer.js';
const CA = [{ id: 'd1', name: 'Ca ngày', from: 300, to: 1020 }, { id: 'd2', name: 'Ca tối', from: 1020, to: 1320 }, { id: 'd3', name: 'Ca khuya', from: 1320, to: 1740 }], oc = { ...incl, id: 'KALA', name: 'KALÀ', shifts: CA };
assert.deepEqual([299, 0, 300, 1019, 1020, 1320].map(m => shiftAt(oc, m).id), ['d3', 'd3', 'd1', 'd1', 'd2', 'd3']);
assert.equal(toMin('27/12/2026 01:30'), 90); assert.equal(toMin('9:05 PM'), 1265); assert.equal(toMin(46383.75), 1080); assert.equal(toMin('27/12/2026'), null);
const sc = rows => ({ kind: 'daily', map: ['date', 'time', 'billno', 'pos', 'pax'], rows }), imp = (rows, x) => build(sc(rows), { outlet: 'KALA', outs: [oc], ...x });
let b = imp([['20/12/2026', '01:00', 'H0', 500, 1], ['20/12/2026', '16:00', 'H1', 1000, 2], ['20/12/2026', '21:00', 'H2', 3000, 4], ['21/12/2026', '02:15', 'H3', 2000, 3], ['21/12/2026', '18:00', 'H4', 700, 1]]);
assert.deepEqual(b.recs.map(r => r.d), ['2026-12-19', '2026-12-20', '2026-12-21']); assert.ok(b.recs[0].part); assert.ok(!b.recs[1].part); assert.equal(b.recs[2].notes.length, 1);
assert.deepEqual(b.recs[1].data, { g: {}, pos: 6000, pax: 9, bill: 3, c_d1: 1000, cp_d1: 2, cb_d1: 1, c_d2: 3000, cp_d2: 4, cb_d2: 1, c_d3: 2000, cp_d3: 3, cb_d3: 1 });
assert.equal(imp([['20/12/2026', '01:00', 'H0', 500, 1]], { roll: false }).recs[0].d, '2026-12-20');
b = build({ kind: 'daily', map: ['date', 'beer'], rows: [['2026-12-20 00:00:00', 5]] }, { outlet: 'KALA', outs: [oc] }); assert.equal(b.recs[0].d, '2026-12-20'); assert.ok(!b.timed);
b = build({ kind: 'daily', map: ['date', 'shift', 'pos'], rows: [['20/12/2026', 'Tối', 5], ['20/12/2026', 'Ca khuya', 7], ['20/12/2026', 'X', 7]] }, { outlet: 'KALA', outs: [oc] }); assert.equal(b.recs[0].data.c_d2, 5); assert.equal(b.errors.length, 1);
const mg = merge({ data: { g: { beer: 9 }, vat: 1, c_d1: 5, cp_d1: 1 } }, null, { data: { g: {}, pos: 7, c_d2: 7 }, ops: {} }, 'over').data; assert.deepEqual(mg, { g: { beer: 9 }, vat: 1, pos: 7, c_d2: 7 });
const cd = (d, x) => ({ o: 'KALA', d, status: 'entered', data: { g: { beer: 1000 }, pos: 1000, pax: 4, bill: 2, ...x } }), DC = new Data({ outlets: [oc], daily: [cd('2027-01-01', { c_d2: 400, c_d3: 600, cp_d3: 3, cb_d3: 1 }), cd('2027-01-02', { c_d2: 900 }), cd('2027-01-03', {})] }), ac = DC.agg(['KALA'], ['2027-01-01', '2027-01-02', '2027-01-03']);
assert.equal(ac.caN, 2); assert.equal(ac.caDt, 1900); const sr = DC.shiftRows('KALA', ac); assert.deepEqual(sr.map(r => r.dt), [0, 1300, 600]); assert.equal(sr[2].perPax, 200); assert.equal(sr[1].perPax, null);
// Báo cáo CukCuk (số giả định)
import { parse, combine, join, guessGroup, groupOf } from '../js/cukcuk.js';
import { clean } from '../js/importer.js';
const ok2 = { ...oc, address: '1 Đường Thử, Đà Nẵng', shifts: [{ id: 'd2', name: 'Ca tối', from: 1080, to: 1350 }, { id: 'd3', name: 'Ca khuya', from: 1350, to: 1620 }] };
const head = (t, by, a = '05/12/2026', z = a) => [['NHÀ HÀNG'], ['Địa chỉ: 1 Đường Thử, Phường X'], ['SĐT: '], [t], [`Từ ngày ${a} đến ngày ${z}`], ['Thống kê theo: ' + by], []];
const HF = [...head('DOANH THU THEO THỜI GIAN', 'Giờ trong ngày'), ['Giờ', 'Doanh thu', 'Trong đó', '', ''], ['', '', 'Doanh thu trước thuế', 'Tiền thuế', 'Chiết khấu ĐTGH'], ['7', 0, 0, 0, 0], ['17', 110, 100, 10, 0], ['22', 2200, 2000, 200, 0], ['0', 3300, 3000, 300, 0], ['6', 0, 0, 0, 0], ['']];
const MF2 = [...head('DOANH THU THEO MẶT HÀNG', 'Tên món'), ['STT', 'Mã món', 'Tên món', 'ĐVT', 'SL bán', 'Đơn giá trung bình', 'Doanh thu', '', '', 'Tỷ trọng', 'Loại mặt hàng', 'Nhóm thực đơn'], ['', '', '', '', '', '', 'Tổng', 'Tiền hàng', 'Khuyến mại', '', '', ''], [1, 'A1', 'Bia/ Beer', 'Chai', 2, 2000, 4000, 4000, 0, 0, 'Đồ uống', '26-BEER'], [2, 'S1', 'X (Cocktail SS)', 'Bình', 1, 1200, 1100, 1200, 100, 0, 'Đồ uống', '26-SS COCKTAIL'], ['', '', '', '', 3]];
const pf = [parse(HF, 'a.xls', [ok2]), parse(MF2, 'b.xls', [ok2])]; assert.deepEqual(pf.map(f => [f.kind, f.o, f.d]), [['hours', 'KALA', '2026-12-05'], ['items', 'KALA', '2026-12-05']]);
const cb = combine(pf, (o, g) => guessGroup(g), () => ok2); assert.equal(cb.lost.length, 0); assert.deepEqual(cb.recs[0].notes.length, 1);
const jd = join({ g: { beer: 1 }, pax: 9, cash: 5, c_d2: 7, cp_d2: 3, h_9: 4 }, cb.recs[0]); assert.deepEqual(jd, { g: { beer: 4000, cct: 1200 }, pax: 9, cash: 5, cp_d2: 3, pos: 5610, vat: 510, disc: 100, h_17: 110, h_22: 2200, h_0: 3300 });
const cx = computeDay(jd, ok2); assert.deepEqual([cx.ca.d2.dt, cx.ca.d3.dt, cx.ca._.dt, cx.caDt], [1100, 4400, 110, 5610]); // 22h chia đôi ở 22:30, 17h ngoài ca
assert.throws(() => parse([...head('DOANH THU THEO THỜI GIAN', 'Giờ trong ngày', '01/12/2026', '05/12/2026')], 'c.xls', [ok2]), /nhiều ngày/); assert.equal(parse([['Ngày', 'Bia']], 'd.xls', [ok2]), null);
assert.deepEqual(['26-SS COCKTAIL', '26-COCKTAIL', '26-MOCKTAIL', '26-SPIRITZ', '26-SPARKLING/CHAMPAGE', '26-COFFEE/JUICE', '26-Towels', 'Nhóm khác', 'COMBO BEER', 'ABC'].map(guessGroup), ['cct', 'cocktail', 'mocktail', 'spirit', 'sparkling', 'coffee', 'other', 'other', 'cbeer', '']);
assert.deepEqual([['1920', 'Rượu Pha Chế/ AB X', 'BÌNH'], ['1920', 'Rượu Pha Chế/ AB X', 'Ly'], ['1920', 'Cocktail X/Rượu pha chế', 'BÌNH'], ['OTR', 'Rượu Pha Chế X', 'BÌNH'], ['KALA', 'Rượu Pha Chế X', 'BÌNH']].map(([o, name, unit]) => groupOf(o, { name, unit, group: 'G' })), ['Combo Cocktail', 'G', 'G', 'Combo Cocktail', 'G']);
assert.deepEqual([['26-SHI09', 'Bình'], ['SHI1', 'BÌNH'], ['26-SHI09', 'Ly'], ['26-TROP08', 'Bình']].map(([code, unit]) => groupOf('KALA', { code, unit, name: 'X', group: 'G' })), ['Combo Cocktail', 'Combo Cocktail', 'G', 'G']);
assert.deepEqual(['CB BIA', 'CB RƯỢU', 'CBMT', 'BAR SNACKS', 'KHĂN LẠNH', 'FRUIT JUICE', 'Jug Cocktail SS', 'RƯỢU › Rượu Jagermeister', 'RƯỢU › Rượu Veuve Du Vernay', 'RƯỢU › Tên lạ', 'RED WINE', 'BIA SINH NHẬT'].map(guessGroup), ['cbeer', 'crum', 'cct', 'food', 'other', 'coffee', 'cct', 'spirit', 'sparkling', '', 'wine', 'beer']);
assert.deepEqual(['Shisha', 'SS cocktail', 'Combo Cocktail', 'Cocktail SS', 'Cocktail', 'Glass'].map(clean), ['Combo Cocktail', 'Combo Cocktail', 'Combo Cocktail', 'Combo Cocktail', 'Cocktail', 'Glass']);
// Bảng kê hoá đơn: hoá đơn huỷ không tính, giờ lấy theo lúc khách vào (số giả định)
const bl = (t, no, v, p, m, note = '') => [t, `${Math.floor(t % 1 * 24)}:05 - 23:50`, no, v, v / 1.1, 0, v / 11, 0, 0, 0, '', p, 'Ngồi tại bàn', 'A', ...m, 'A1', '', '', '', note];
const BF = (f = 'Tất cả', sum = 4400) => [['NHÀ HÀNG'], ['Địa chỉ: 1 Đường Thử, Phường X'], [], ['BẢNG KÊ HÓA ĐƠN'], ['Từ ngày 05/12/2026 đến ngày 05/12/2026'], ['Hình thức PV: Tất cả', 'Khu vực: ' + f], [], ['Ngày', 'Giờ vào - ra', 'Số hóa đơn', 'Doanh thu', '', '', '', '', 'Chiết khấu ĐTGH \r\n (8) = (6) + (7)', '', 'Khách hàng', 'Số người', 'Hình thức PV', 'Khu vực', 'Khách hàng/đối tác thanh toán', '', '', '', '', 'Bàn', 'Thu ngân', 'Phục vụ', 'Đối tác giao hàng', 'Ghi chú'],
  ['', '', '', 'Tổng \r\n (9)', 'Tiền hàng \r\n (1)', 'Tiền phí \r\n (2)', 'Tiền thuế GTGT \r\n (3)', 'Khuyến mại \r\n (4)', 'Đã trả', 'Chưa trả', '', '', '', '', 'Tiền mặt', 'Chuyển khoản', 'VISA', 'Voucher', 'Khách nợ'],
  bl(46361.75, '01', 1100, 3, [1100, 0, 0, 0, 0]), bl(46361.9375, '02', 2200, 2, [0, 200, 2100, 0, 0]), bl(46361.94, '03', 9900, 9, [0, 0, 0, 0, 0], 'Đã hủy HĐ (Lý do: FOC BQL)'), bl(46362.01, '04', 1100, 4, [0, 0, 1100, 0, 0]), ['', '', '', sum]];
const pb = parse(BF(), 'e.xls', [ok2]); assert.deepEqual([pb.kind, pb.o, pb.d, pb.pos, pb.vat, pb.pax, pb.bill, pb.voids, pb.foc.n], ['bills', 'KALA', '2026-12-05', 4400, 400, 9, 3, 1, 1]);
const c2 = combine([pb, pf[1]], (o, g) => guessGroup(g), () => ok2).recs[0]; assert.ok(c2.notes.some(t => /02 thu dư 100/.test(t)));
const j2 = join({ g: {}, pax: 1, cardtrf: 9, cash: 9, exp: 100, cp_d2: 3, c_d2: 1, h_9: 5 }, c2); assert.deepEqual([j2.pax, j2.bill, j2.cash, j2.trf, j2.card, j2.exp, j2.cardtrf, j2.cp_d2, j2.h_9, j2.hp_22], [9, 3, 1000, 200, 3200, 100, undefined, undefined, undefined, 2]);
const x2 = computeDay(j2, ok2); assert.deepEqual([x2.focv, x2.focn, x2.dt], [9900, 1, 4400]); assert.deepEqual([x2.ca.d2, x2.ca.d3, x2.caPax, x2.caBill], [{ dt: 2200, pax: 4, bill: 2 }, { dt: 2200, pax: 5, bill: 1 }, 9, 3]); // 22h chia đôi, tổng Pax và Bill giữ nguyên
const j3 = join(j2, cb.recs[0]); assert.deepEqual([j3.h_18, j3.h_17, j3.hp_22], [1100, undefined, 2]);
assert.throws(() => parse(BF('A'), 'f.xls', [ok2]), /đang lọc/); assert.throws(() => parse(BF('Tất cả', 5), 'g.xls', [ok2]), /không khớp/);
// DT thuần lấy từ bảng kê: file theo món thiếu hay thừa thì DT thuần vẫn đúng; nhóm món chỉ có phần trong file (số giả định)
for (const g of [2100, 1050, 3150]) { const x = computeDay({ g: { beer: g }, pos: 2310, vat: 210, pax: 1 }, ok2), A = new Data({ outlets: [ok2], daily: [{ o: ok2.id, d: '2026-12-05', status: 'entered', data: { g: { beer: g }, pos: 2310, vat: 210, pax: 1 } }] }).agg([ok2.id], ['2026-12-05']); assert.deepEqual([x.net, x.svc, x.gap, x.calc], [2000, 100, 2100 - g, g + 210]); assert.deepEqual([A.net, A.nv.gross, A.gap], [2000, g / 1.05, 2100 - g]); }
{ const x = computeDay({ g: { beer: 1000 }, sur: 100, pos: 2310, vat: 210 }, { ...ok2, svc_incl: false }); assert.deepEqual([x.net, x.svc], [2000, 100]); assert.equal(computeDay({ g: { beer: 2100 }, pos: 2310 }, ok2).net, 2000); }
console.log('calc: ok');
// Xem theo DT thuần: nhóm món, ca, DT/Bill quy đủ về DT thuần; Pax, Bill giữ nguyên
import { inKey } from '../js/calc.js';
const rv = DC.agg(['KALA'], [...DC.day.keys()].map(k => k.slice(-10))), nv = inKey(rv, 'net'), add = o => Object.values(o).reduce((s, v) => s + v, 0), same = (a, b) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, b), a + ' ≠ ' + b);
assert.ok(rv.n && rv.net !== rv.dt); assert.equal(inKey(rv, 'dt').net, rv.net); same(inKey(rv, 'dt').ta, rv.pDt / rv.pPax); same(nv.ta, rv.pNet / rv.pPax); assert.ok(nv.ta < inKey(rv, 'dt').ta); same(add(nv.t), rv.net); same(nv.gross, rv.net); same(add(DC.shiftRows('KALA', nv).map(r => r.dt)), nv.caDt); assert.ok(nv.caDt < rv.caDt); assert.equal(nv.pax, rv.pax); assert.deepEqual(DC.shiftRows('KALA', nv).map(r => r.pax), DC.shiftRows('KALA', rv).map(r => r.pax));
// Đối chiếu thanh toán với kế toán
import { reconcile } from '../js/calc.js';
const rk = (p, a) => { const x = reconcile(p, a); return [x.st, x.r.cash.st, x.r.card.st, x.r.trf.st]; }, pc = { cash: 100, card: 50 };
assert.deepEqual(rk(pc, null), ['none', 'none', 'none', '']); assert.deepEqual(rk(pc, { cash: 100, card: null, trf: null }), ['part', 'ok', 'none', '']);
assert.deepEqual(rk(pc, { cash: 100, card: 50 }), ['ok', 'ok', 'ok', '']); assert.deepEqual(rk(pc, { cash: 100, card: 50, trf: 1 }), ['off', 'ok', 'ok', 'off']); assert.equal(reconcile(pc, { cash: 90 }).r.cash.diff, -10);
assert.deepEqual(rk({ cash: 0, cardtrf: 80 }, { cash: 0, card: 30, trf: 50 }), ['ok', 'ok', 'ok', 'ok']); assert.equal(rk(null, { cash: 5 })[0], 'wait');
assert.deepEqual([rk({ cash: 5, cardtrf: 80 }, { cash: 5, card: 30 }), rk({ cash: 5, cardtrf: 80 }, { card: 80 })].map(x => x.join()), ['part,ok,none,none', 'part,none,ok,ok']);
