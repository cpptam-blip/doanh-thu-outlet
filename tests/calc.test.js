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
console.log('calc: ok');
