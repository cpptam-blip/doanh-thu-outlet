// Kiểm thử công thức bằng số giả định
import assert from 'node:assert/strict';
import { computeDay, checks, monthTargets, factor, period, prevDate, lastYear, addMonths, Data } from '../js/calc.js';
const incl = { id: 'A', name: 'A', svc_rate: 0.05, svc_incl: true, vat_eff: 0.1, capacity: 100, coef: [1, 1, 1, 1, 2, 2, 2] }, excl = { ...incl, svc_incl: false };
const near = (a, b, e = 1) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

let x = computeDay({ g: { beer: 1050000, cct: 1050000 }, vat: 200000 }, incl);
assert.equal(x.svc, 100000); assert.equal(x.net, 2000000); assert.equal(x.dt, 2300000); assert.equal(x.t.cct, 1050000); assert.equal(x.t.bev, 1050000);
x = computeDay({ g: { beer: 2000000 }, vat: 210000 }, excl); assert.equal(x.net, 2000000); assert.equal(x.dt, 2310000);
assert.equal(computeDay({ g: { beer: 1000 }, pos: 5000 }, incl).dt, 5000);

let k = checks({ data: { g: { beer: 1050000 }, vat: 105000, cash: 1155000, pax: 5, bill: 2 } }, incl); assert.deepEqual([k.err, k.warn], [[], []]);
k = checks({ data: { g: { beer: 1050000 }, vat: 105000, cash: 1000000, pax: 5 } }, incl); assert.equal(k.err.length, 2);
assert.ok(checks({ data: { g: {} } }, incl).empty);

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
import { shiftAt } from '../js/calc.js';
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
import { parse, combine, join, guessGroup } from '../js/cukcuk.js';
import { clean } from '../js/importer.js';
const ok2 = { ...oc, address: '1 Đường Thử, Đà Nẵng', shifts: [{ id: 'd2', name: 'Ca tối', from: 1080, to: 1350 }, { id: 'd3', name: 'Ca khuya', from: 1350, to: 1620 }] };
const head = (t, by, a = '05/12/2026', z = a) => [['NHÀ HÀNG'], ['Địa chỉ: 1 Đường Thử, Phường X'], ['SĐT: '], [t], [`Từ ngày ${a} đến ngày ${z}`], ['Thống kê theo: ' + by], []];
const HF = [...head('DOANH THU THEO THỜI GIAN', 'Giờ trong ngày'), ['Giờ', 'Doanh thu', 'Trong đó', '', ''], ['', '', 'Doanh thu trước thuế', 'Tiền thuế', 'Chiết khấu ĐTGH'], ['7', 0, 0, 0, 0], ['17', 110, 100, 10, 0], ['22', 2200, 2000, 200, 0], ['0', 3300, 3000, 300, 0], ['6', 0, 0, 0, 0], ['']];
const MF2 = [...head('DOANH THU THEO MẶT HÀNG', 'Tên món'), ['STT', 'Mã món', 'Tên món', 'ĐVT', 'SL bán', 'Đơn giá trung bình', 'Doanh thu', '', '', 'Tỷ trọng', 'Loại mặt hàng', 'Nhóm thực đơn'], ['', '', '', '', '', '', 'Tổng', 'Tiền hàng', 'Khuyến mại', '', '', ''], [1, 'A1', 'Bia/ Beer', 'Chai', 2, 2000, 4000, 4000, 0, 0, 'Đồ uống', '26-BEER'], [2, 'S1', 'X (Cocktail SS)', 'Bình', 1, 1200, 1100, 1200, 100, 0, 'Đồ uống', '26-SS COCKTAIL'], ['', '', '', '', 3]];
const pf = [parse(HF, 'a.xls', [ok2]), parse(MF2, 'b.xls', [ok2])]; assert.deepEqual(pf.map(f => [f.kind, f.o, f.d]), [['hours', 'KALA', '2026-12-05'], ['items', 'KALA', '2026-12-05']]);
const cb = combine(pf, (o, g) => guessGroup(g), () => ok2); assert.equal(cb.lost.length, 0); assert.deepEqual(cb.recs[0].notes, []);
const jd = join({ g: { beer: 1 }, pax: 9, cash: 5, c_d2: 7, cp_d2: 3, h_9: 4 }, cb.recs[0]); assert.deepEqual(jd, { g: { beer: 4000, cct: 1200 }, pax: 9, cash: 5, cp_d2: 3, pos: 5610, vat: 510, disc: 100, h_17: 110, h_22: 2200, h_0: 3300 });
const cx = computeDay(jd, ok2); assert.deepEqual([cx.ca.d2.dt, cx.ca.d3.dt, cx.ca._.dt, cx.caDt], [1100, 4400, 110, 5610]); // 22h chia đôi ở 22:30, 17h ngoài ca
assert.throws(() => parse([...head('DOANH THU THEO THỜI GIAN', 'Giờ trong ngày', '01/12/2026', '05/12/2026')], 'c.xls', [ok2]), /nhiều ngày/); assert.equal(parse([['Ngày', 'Bia']], 'd.xls', [ok2]), null);
assert.deepEqual(['26-SS COCKTAIL', '26-COCKTAIL', '26-MOCKTAIL', '26-SPIRITZ', '26-SPARKLING/CHAMPAGE', '26-COFFEE/JUICE', '26-Towels', 'Nhóm khác', 'COMBO BEER', 'ABC'].map(guessGroup), ['cct', 'cocktail', 'mocktail', 'spirit', 'sparkling', 'coffee', 'other', 'other', 'cbeer', '']);
assert.deepEqual(['Shisha', 'SS cocktail', 'Combo Cocktail', 'Cocktail SS', 'Cocktail', 'Glass'].map(clean), ['SS Cocktail', 'SS Cocktail', 'SS Cocktail', 'SS Cocktail', 'Cocktail', 'Glass']);
console.log('calc: ok');
