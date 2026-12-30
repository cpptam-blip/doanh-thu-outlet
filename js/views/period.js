// Báo cáo tuần, tháng, năm. Chỉ cộng số thật đã nhập; số ước tính chỉ xuất hiện ở kỳ đem so sánh
import { ctx, delta, mixBars, mk, caBar, caTable, hourChart, sName, buckets, forecastAll, PREV } from './common.js';
import { hasHours, inKey, GROUPS, WINES, OPS, dow } from '../calc.js';
import { esc, num, pct, dec, short, dm, dmy, DOW } from '../fmt.js';
import { chart, chip } from '../ui.js';
import { columns, ring } from '../charts.js';

export const kv = xs => `<div class="kv">${xs.filter(Boolean).map(([a, b, t]) => `<div class="${t ? 'tt' : ''}"><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;
const z = v => v ? num(v) : '–';
// Thanh toán theo CukCuk, kèm trạng thái đối chiếu với số kế toán nhập
function pays(D, os, dates, y, sum) {
  const many = dates.length > 1, R = dates.flatMap(d => os.map(o => D.recon(o, d))).filter(Boolean), any = k => R.some(x => !x.r.cardtrf && x.r[k]?.acc != null), split = y.card || y.trf || !y.cardtrf && (any('card') || any('trf'));
  const st = k => {
    const L = R.filter(x => k === 'cash' || !x.r.cardtrf === (k !== 'cardtrf')).map(x => x.r[k]).filter(x => x?.st), off = L.filter(x => x.st === 'off'), ok = L.filter(x => x.st === 'ok').length; if (!L.length) return '';
    if (off.length) return chip(many ? `Lệch ${off.length} ngày` : os.length > 1 ? `Lệch ${off.length} outlet` : `Lệch ${off[0].diff > 0 ? '+' : ''}${(Math.abs(off[0].diff) < 1e8 ? num : short)(off[0].diff)}`, 'bad');
    return ok === L.length ? chip('Khớp', 'good') : ok ? chip(`Khớp ${ok}/${L.length}`, 'warn') : '<em>Chưa nhập</em>';
  };
  // Có số gộp Thẻ/CK thì trạng thái nằm ở dòng gộp
  const rows = [split && ['Thẻ', z(y.card), st('card')], split && ['Chuyển khoản', z(y.trf), st('trf')], (y.cardtrf || !split) && ['Thẻ/CK', z(y.cardtrf), st('cardtrf')], ['Tiền mặt', z(y.cash), st('cash')], ['Công nợ', z(y.debt), ''], ['Chi', z(y.exp), ''], ['Tổng', num(sum), '', 1]];
  return `<div class="kv pay">${rows.filter(Boolean).map(([a, b, c, t]) => `<div class="${t ? 'tt' : ''}"><span>${a}</span><b>${b}</b><span class="st">${c}</span></div>`).join('')}</div>`;
}
// Dải chỉ số và khối cơ cấu, doanh thu, thanh toán: dùng chung cho báo cáo ngày và báo cáo kỳ
export const strip = (A, W, key) => `<div class="strip">${[['Pax', num(A.pax)], ['Bill', num(A.bill || null)], ['Khách/Bill', dec(A.kb)], ['TA/khách', num(W.ta)], [key === 'net' ? 'DT thuần/Bill' : 'DT/Bill', num(W.perBill)], ['Đồ uống/Bill', num(W.bevBill)], ['Đồ ăn/Bill', num(W.foodBill)]].map(x => `<div><span>${x[0]}</span><b>${x[1]}</b></div>`).join('')}</div>`;
export const money = (D, os, dates, A, W, key, out) => `<div class="two a"><div><h3>Cơ cấu doanh thu</h3>${mixBars(W, out, { groups: GROUPS, wines: WINES, amount: num })}</div><div><h3>Doanh thu</h3>${kv([['DT+', num(A.gross), 1], ['Giảm giá', z(A.disc)], A.foc || !A.focn ? ['FOC', z(A.foc)] : 0, ['Phụ thu', z(A.sur)], Math.abs(A.gap) >= 1000 ? ['Chênh so với bảng kê', num(A.gap)] : 0, ['Phí dịch vụ trong giá', z(A.svc)], ['VAT', z(A.vat)], ['DT thuần', num(A.net), key === 'net'], ['DT++', num(A.dt), key === 'dt'], A.focn ? [`FOC (${num(A.focn)} hoá đơn huỷ)`, num(A.focv)] : 0])}
  <h3 class="payh">Thanh toán<span>Kế toán</span></h3>${pays(D, os, dates, A.pays, A.pay)}</div></div>`;
export const bad = (o, v) => v && !o.neutral && o.opts.indexOf(v) >= (o.okN || 1);

const NAME = { week: 'tuần', month: 'tháng', year: 'năm' };
export function periodSheet(S, os, kind, d) {
  const key = S.q.m === 'net' ? 'net' : 'dt', un = key === 'net' ? 'DT thuần' : 'DT++', all = os.length > 1, c = ctx(S, os, kind, d), { D, P, dates } = c, V = a => inKey(a, key), agg = (xs, ds) => D.agg(xs, ds, { est: false });
  const A = agg(os, dates), W = V(A), out = all ? { name: 'Toàn hệ thống', color: '#14233a' } : D.out[os[0]], nm = NAME[kind], has = dates.filter(x => os.some(o => D.calc(o, x))), last = has.at(-1);
  const head = st => `<div class="hd"><div><h1>${esc(out.name)}</h1><p>${kind === 'week' ? 'Tuần ' : ''}${S.label(kind, d)}</p></div><div>${st}</div></div>`;
  if (!A.n) return `<article class="sheet" style="--oc:${esc(out.color)}">${head('')}<p class="empty" style="padding:60px 0">Chưa có số liệu</p></article>`;
  // Mục tiêu chỉ tính những ngày đã có mục tiêu; tiến độ tính đến ngày cuối có số của từng outlet
  const upto = Object.fromEntries(os.map(o => [o, has.filter(x => D.calc(o, x)).at(-1)])), v = A[key], whole = c.T(dates), pace = c.T(dates, (o, x) => upto[o] && x <= upto[o]), t0 = dates.find(x => c.T([x]) !== null), mt = t0 > P.from ? `Mục tiêu từ ${dm(t0)}` : `Mục tiêu ${nm}`, p = whole ? v / whole : null, q = pace ? v / pace : null, left = dates.filter(x => x > last).length, fc = left && !c.A.isEst ? forecastAll(c) : null;
  const bs = buckets(kind, d), Bs = bs.map(b => ({ ...b, a: V(agg(os, b.dates)), t: c.T(b.dates) })), days = has.map(x => ({ x, v: agg(os, [x]) })).filter(x => x.v.n === os.length).map(x => ({ x: x.x, v: x.v[key] })), full = Bs.filter(b => b.a.n), top = (L, f) => L.reduce((a, b) => f(b.v, a.v) ? b : a, L[0]);
  const hi = days.length > 1 ? top(days, (a, b) => a > b) : null, lo = hi && top(days, (a, b) => a < b), best = Math.max(...full.map(b => b.a[key]));
  const items = Bs.map(b => { const x = b.a.n ? b.a[key] : null; return { label: b.label, v: x, target: b.t, mark: x != null && (kind !== 'month' || x === best) ? short(x).replace(' tr', '') : '', tip: `${b.name}\n${un}|${mk(x)}\nMục tiêu|${mk(b.t)}\nPax|${num(b.a.n ? b.a.pax : null)}` }; });
  const from = has[0] > P.from ? has[0] : P.from, st = has.length === dates.length ? chip('Đủ ngày', 'good') : chip(`${has.length}/${dates.length} ngày có số`, left ? 'info' : 'warn');
  let h = `<article class="sheet" style="--oc:${esc(out.color)}" data-name="${all ? 'TONG_HOP' : os[0]}">${head(st + (has.length < dates.length ? ' ' + chip(from === last ? dmy(last) : `${dm(from)} – ${dmy(last)}`) : ''))}
  <div class="top1"><div class="hero"><span>Doanh thu ${key === 'net' ? 'thuần' : un}</span><b>${num(v)}</b><div class="r">${whole ? `<span>${mt}: ${short(whole)}</span>` : ''}${delta(c.prev, key, 'so với ' + PREV[kind])}${kind === 'year' ? '' : delta(c.yoy, key, 'so với cùng kỳ')}</div></div>${ring(p, { text: pct(p), sub: 'mục tiêu' })}</div>
  ${strip(A, W, key)}
  <div class="two a"><div><h3>${un} theo ${kind === 'year' ? 'tháng' : 'ngày'}</h3>${chart(w => columns(items, { w, h: 170, label: 'Doanh thu trong kỳ' }), 170)}</div>
  ${kv([[mt, num(whole)], ['Hoàn thành', pct(p), 1], left ? ['So với tiến độ', pct(q)] : ['Chênh lệch', whole ? `${v >= whole ? '+' : ''}${num(v - whole)}` : '–'], ['Bình quân/ngày', num(v / A.days), 1], left ? ['Ngày còn lại', left] : 0, left ? ['Cần đạt/ngày', num(whole ? Math.max(0, whole - v) / left : null)] : 0, fc ? [`Dự báo cuối ${nm}`, num(fc)] : 0, hi ? [`Cao nhất (${DOW[dow(hi.x)]} ${dm(hi.x)})`, num(hi.v)] : 0, lo ? [`Thấp nhất (${DOW[dow(lo.x)]} ${dm(lo.x)})`, num(lo.v)] : 0])}</div>`;
  const tb = (title, hd, rows, foot) => `<div class="cas"><h3>${title}</h3><div class="scroll"><table class="catb"><thead><tr>${hd.map((x, i) => `<th class="${i ? '' : 'l'}">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((x, i) => `<td class="${i ? '' : 'l'}">${x}</td>`).join('')}</tr>`).join('')}</tbody>${foot ? `<tfoot><tr>${foot.map((x, i) => `<td class="${i ? '' : 'l'}">${x}</td>`).join('')}</tr></tfoot>` : ''}</table></div></div>`;
  const line = (name, a, t) => [name, a.n ? num(a[key]) : '–', num(t), pct(a.n && t ? a[key] / t : null), a.n ? num(a.pax) : '–', num(a.bill || null), num(a.ta), num(a.perBill)], hd = t => [t, un, 'Mục tiêu', '% đạt', 'Pax', 'Bill', 'TA', 'DT/Bill'];
  if (all) h += tb('Outlet', [...hd('Outlet').slice(0, 7), 'Tỷ trọng'], os.map(o => { const a = V(agg([o], dates)); return [...line(esc(D.out[o].name), a, c.T(dates, null, [o])).slice(0, 7), pct(a.n ? a[key] / v : null)]; }), [...line('Tổng', W, whole).slice(0, 7), '100%']);
  // Tháng thì gộp theo tuần để vừa một trang
  const G = kind === 'month' ? dates.reduce((r, x) => { if (!r.length || dow(x) === 0) r.push([]); r.at(-1).push(x); return r; }, []).map(ds => ({ name: `${dm(ds[0])} – ${dm(ds.at(-1))}`, a: V(agg(os, ds)), t: c.T(ds) })) : kind === 'week' ? Bs : full;
  h += tb(kind === 'year' ? 'Theo tháng' : kind === 'month' ? 'Theo tuần' : 'Theo ngày', hd(kind === 'year' ? 'Tháng' : kind === 'month' ? 'Tuần' : 'Ngày'), G.map(b => line(b.name, b.a, b.t)), all ? null : line('Tổng', W, whole));
  const CA = os.map(o => { const a = V(agg([o], dates)); return [o, D.shiftRows(o, a), a]; }).filter(x => x[1].some(r => r.dt));
  if (CA.length) h += `<div class="cas"><h3>Doanh thu theo ca</h3>${CA.map(([o, rs, a]) => { const ca = rs.reduce((s, r) => s + r.dt, 0), nt = a.caN < a.n ? `<p class="nt">${all ? '' : 'Có số theo ca '}${a.caN}/${a.n} ngày</p>` : ''; return all ? `<h4>${esc(D.out[o].name)}</h4>${caBar(rs)}<div class="casum">${rs.filter(r => r.dt).map(r => `<span>${sName(r.s)} <b>${num(r.dt)}</b> ${pct(r.dt / ca)}</span>`).join('')}</div>${nt}` : `${caBar(rs)}${caTable(rs, { un })}${nt}`; }).join('')}</div>`;
  if (!all) { const L = has.map(x => ({ ...D.calc(os[0], x), data: D.rec(os[0], x).data })).filter(x => hasHours(x.data, 'hp_')), hc = hourChart(out, L, 132, key); if (hc) h += `<div class="cas"><h3>Doanh thu theo giờ khách vào${L.length < A.n ? ` (${L.length}/${A.n} ngày)` : ''}</h3>${hc}</div>`; }
  h += money(D, os, dates, A, W, key, all ? null : out);
  if (os.every(o => S.can('view_ops', o))) {
    const L = dates.flatMap(x => os.map(o => ({ o, d: x, x: D.ops.get(o + '|' + x) }))).filter(r => r.x), box = OPS.map(o => { const by = {}; let k = 0; for (const r of L) { const s = r.x[o.id]; if (s && (o.neutral ? s !== o.opts[0] : bad(o, s))) { by[s] = (by[s] || 0) + 1; k++; } } return { o, k, t: k ? Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([s, n]) => `${s}: ${n}`).join(', ') : o.id === 'weather' ? 'Khô ráo' : o.opts[0] }; });
    if (L.length) h += `<div style="padding-top:12px"><h3>Vận hành (${all ? 'lượt outlet' : 'số ngày'})</h3><div class="opsg">${box.map(b => `<div class="${b.k && !b.o.neutral ? 'iss' : ''}"><span>${b.o.name}</span><b>${esc(b.t)}</b></div>`).join('')}</div>`;
    const U = L.filter(r => r.x.urgent && r.x.ustatus !== 'Hoàn thành').reverse(), show = kind === 'year' ? 3 : 5;
    if (L.length) h += `${U.slice(0, show).map(r => `<p class="nt u"><b>${all ? r.o + ' ' : ''}${dm(r.d)}:</b> ${esc(r.x.urgent)}</p>`).join('')}${U.length > show ? `<p class="nt">Còn ${U.length - show} đề xuất khẩn chưa xong</p>` : ''}</div>`;
  }
  return h + '</article>';
}
