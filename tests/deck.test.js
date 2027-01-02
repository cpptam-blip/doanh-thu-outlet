// Bộ slide báo cáo tháng với số liệu giả: mọi tình huống đều dựng được, không có số lỗi, tổng khớp
import assert from 'node:assert'; import * as C from '../js/calc.js'; import { path } from '../js/pptx.js'; import { deck, holiday } from '../js/deck.js';
let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const G = { beer: ['BEER', 'Chai', 100], cocktail: ['COCKTAIL', 'Ly', 250], mocktail: ['MOCKTAIL', 'Ly', 200], spirit: ['SPIRIT', 'Ly', 150], food: ['FOOD', 'Phần', 180], soft: ['SOFT DRINK', 'Lon', 60], cbeer: ['COMBO BEER', 'Combo', 1200] };
function world(ym, last, f = {}) {
  const outlets = ['KALA', '1920', 'OTR', 'MOI'].map(id => ({ id, name: 'Quán ' + id, coef: [1, 1, 1, 1, 1.3, 1.4, 1.1], svc_rate: .05, svc_incl: true, vat_eff: .08, shifts: [], active: true })), daily = [], ops = [], rows = {}, nx = C.addMonths(ym + '-01', 1).slice(0, 7);
  for (const { id: o } of outlets) { rows[o] = []; for (let k = f.from || 1; k <= last; k++) {
    const d = `${ym}-${String(k).padStart(2, '0')}`, g = {}, items = [], w = C.dow(d); if (f.skip?.includes(k)) continue;
    const put = (id, code, name, q, price, disc = 0, unit) => { if (!q) return; g[id] = (g[id] || 0) + q * price * 1e3; items.push([code, name, unit || G[id][1], q, q * price * 1e3, disc, G[id][0], ...(f.hrs && k >= f.hrs ? [Object.fromEntries([[19, .25], [21, .5], [0, .25]].map(([h, r]) => [h, [q * r, q * price * 1e3 * r]]))] : [])]); };
    for (const id in G) for (let i = 0; i < 9; i++) put(id, id + i, `${id} số ${i} <b>&`, ri(0, 9 - i) * (w > 3 ? 2 : 1), G[id][2] + i * 10);
    for (let i = 0; i < 6; i++) put('spirit', 'btl' + i, 'Rượu chai ' + i, ri(0, 1), 2000 + i * 300, 0, 'Chai');
    if (f.menu) for (let i = 0; i < 5; i++) k < f.menu ? put('cocktail', 'old' + i, 'Món cũ ' + i, ri(1, 6), 250) : put('cocktail', 'new' + i, 'Món mới ' + i, ri(1, 8), 260);
    if (f.hh && k >= f.hh) put('beer', 'HH1', 'Bia A HH', ri(8, 20), 70, 90000);
    const sum = Object.values(g).reduce((a, b) => a + b, 0), pos = Math.round(sum * 1.08), pax = Math.max(1, Math.round(sum / 4e5)), data = { g, pos, vat: pos - sum, pax, bill: Math.ceil(pax / 2.4), card: pos, disc: 0, focv: f.foc ? sum * .05 : 0, focn: f.foc ? 2 : 0 };
    if (!f.nohour) for (const [h, r] of [[19, .1], [20, .2], [21, .3], [22, .2], [23, .1], [0, .1]]) { data['h_' + h] = Math.round(pos * r); data['hp_' + h] = Math.round(pax * r); }
    daily.push({ o, d, status: 'entered', data }); ops.push({ o, d, data: { weather: 'Nắng đẹp', ...(k === 9 ? { incident: 'Có sự cố', incident_d: 'Khách bị <i>ngã</i>, đã xử lý' } : {}) } }); if (!f.noitem) rows[o].push({ o, d, items });
  } }
  const t = v => ({ dt: v, pax: 9000, g: { drink: 700, food: 300, cct: 0, other: 0, souvenir: 0 } }), T = f.target ?? 6e8;
  return { D: new C.Data({ outlets, daily, ops, targets: outlets.flatMap(o => [T && { o: o.id, ym, data: t(T) }, !f.noNext && { o: o.id, ym: nx, data: t(T * 1.1) }].filter(Boolean)) }), rows };
}
const cases = { 'món theo giờ': ['2027-03', 31, { hrs: 1 }], 'món theo giờ nửa tháng': ['2027-05', 31, { hrs: 12 }], 'món theo giờ quá ít ngày': ['2027-07', 31, { hrs: 25 }], 'đủ 31 ngày': ['2027-01', 31, { hh: 1 }], 'tháng 2': ['2027-02', 28], 'giữa tháng': ['2027-03', 16], 'có ngày trống': ['2027-04', 30, { skip: [3, 4, 17], menu: 12 }], 'giờ vàng giữa tháng': ['2027-05', 31, { hh: 17, menu: 10, foc: 1 }], 'không có giờ': ['2027-06', 30, { nohour: 1 }], 'không có món': ['2027-07', 31, { noitem: 1 }], 'chưa có mục tiêu tháng sau': ['2027-12', 31, { noNext: 1 }], 'vượt xa mục tiêu': ['2027-08', 31, { target: 5e7 }], 'thấp xa mục tiêu': ['2027-09', 30, { target: 9e9 }], 'mở giữa tháng': ['2027-10', 31, { from: 12 }] };
let n = 0; for (const [name, [ym, last, f]] of Object.entries(cases)) { const { D, rows } = world(ym, last, f); for (const o of ['KALA', '1920', 'OTR', 'MOI']) for (const viewOps of [true, false]) {
  const k = deck(D, o, ym, rows[o], {}, { viewOps }), h = k.html.join(''), at = `${name} ${o}`;
  assert(!/undefined|NaN|Infinity|null|§|\[object/.test(h), at + ': ' + h.match(/.{60}(undefined|NaN|Infinity|null|§|\[object).{20}/)?.[0]); assert(!/<i>ngã|số \d <b>/.test(h), at + ': chưa lọc thẻ'); if (!viewOps) assert(!/ngã|nhật ký/.test(h), at + ': lộ vận hành');
  const A = D.agg([o], C.range(ym + '-01', `${ym}-${last}`), { est: false }); assert(h.includes(`<b>${Math.round(A.dt + A.focv).toLocaleString('vi-VN')}</b>`), at + ': tổng gồm FOC'); assert.equal(h.includes('DT++ gồm FOC'), A.focv > 0); assert(h.includes('Tiền thu ngày nào cũng khớp DT++'), at + ': FOC không được làm lệch tiền thu'); assert.equal(D.agg([o], C.range(ym + '-01', `${ym}-${last}`), { est: false }).dt, A.dt); assert.equal((h.match(/<section/g) || []).length, k.html.length); assert(k.html.length >= (f?.noitem ? 9 : 14), at + ' chỉ có ' + k.html.length); assert.equal(h.includes('class="hg"'), f?.hrs <= 12, at + ': slide món theo giờ'); assert.equal(h.includes('Tính trên 20 ngày có số món theo giờ'), f?.hrs === 12); n++;
} }
{ const { D, rows } = world('2027-05', 31), a = deck(D, 'KALA', '2027-05', rows.KALA, {}), r = a.rec[0], ed = { [r.id]: { t: 'Tên <script>', t0: r.t, b: 'Câu cũ', b0: 'số đã đổi' }, [a.rec[1].id]: { off: 1 } }, b = deck(D, 'KALA', '2027-05', rows.KALA, {}, { ed }), h = b.html.join('');
  assert(h.includes('Tên &lt;script>') && !h.includes('Câu cũ'), 'chỉ nhận câu sửa khi số chưa đổi'); assert(!h.includes(`<h3>${a.rec[1].t}</h3>`), 'bỏ được một việc'); assert.equal(b.rec.length, a.rec.length); }
for (const [f, re] of [[{ from: 1, last: 10 }, /ít nhất 14 ngày/], [{ target: 0, last: 30, noNext: 1 }, /chưa có mục tiêu/]]) { const { D, rows } = world('2027-06', f.last, f); assert.throws(() => deck(D, 'KALA', '2027-06', rows.KALA, {}), re); }
assert.throws(() => deck(world('2027-06', 5).D, 'KALA', '2027-09', [], {}), /chưa có số liệu/); assert.equal(holiday('2027-02-06'), 'Tết'); assert.equal(holiday('2027-02-14'), 'Valentine');
assert.deepEqual(path('M1,2h3V9q1,-2 2,0t2,0Zm1,1l2,2'), [['M', 1, 2], ['L', 4, 2], ['L', 4, 9], ['Q', 5, 7, 6, 9], ['Q', 7, 11, 8, 9], ['Z'], ['M', 2, 3], ['L', 4, 5]]); assert.throws(() => path('M0,0A1,1 0 0 1 2,2'), /Không đọc được/); // hình vẽ cho PowerPoint
console.log(`deck: ${n} bộ slide đạt`);
