import { period, range, prevDate, lastYear, daysIn, dow, addDays, ymOf, TYPES, hours, n, hourAt, shiftAt, OUT } from '../calc.js';
import { pct, short, vnd, num, dm, dmy, DOW, esc } from '../fmt.js';
import { chip, chart } from '../ui.js';
import { columns } from '../charts.js';
export const TC = { bev: '#257de0', combo: '#f47230', cct: '#00b894', food: '#f2a600', souvenir: '#ee7fac', other: '#6a4ce2' };
export const SC = ['#d98a00', '#257de0', '#0a9b6c', '#7a3fb5', '#d9482b'];
export const sColor = s => s.c < 0 ? '#8a94a3' : SC[(s.c || 0) % SC.length];
export const sName = s => `<i class="sq" style="background:${sColor(s)}"></i>${esc(s.name)}`;
export const caBar = rs => `<div class="cabar" aria-hidden="true">${rs.filter(r => r.dt > 0).map(r => `<i style="flex:${r.dt};background:${sColor(r.s)}"></i>`).join('')}</div>`;
// Bảng doanh thu theo ca, dùng cho báo cáo ngày và phân tích
export function caTable(rs, { days, un = 'DT++' } = {}) {
  const sh = un === 'DT++' ? un : 'DT', t = rs.reduce((a, r) => ({ dt: a.dt + r.dt, pax: a.pax + r.pax, bill: a.bill + r.bill }), { dt: 0, pax: 0, bill: 0 }), v = x => x ? num(x) : '–', px = t.pax > 0, bl = t.bill > 0, on = (c, s) => c ? s : '';
  return `<div class="scroll"><table class="catb"><thead><tr><th class="l">Ca</th><th class="l">Khung giờ</th><th>${un}</th><th>Tỷ trọng</th>${days ? `<th>${sh}/ngày</th>` : ''}${on(px, '<th>Pax</th>')}${on(bl, '<th>Bill</th>')}${on(px, `<th>${sh}/khách</th>`)}${on(bl, `<th>${sh}/Bill</th>`)}</tr></thead><tbody>${rs.map(r => `<tr><td class="l">${sName(r.s)}</td><td class="l">${hours(r.s)}</td><td>${v(r.dt)}</td><td>${r.dt ? pct(r.dt / t.dt) : '–'}</td>${days ? `<td>${v(r.dt / days)}</td>` : ''}${on(px, `<td>${v(r.pax)}</td>`)}${on(bl, `<td>${v(r.bill)}</td>`)}${on(px, `<td>${num(r.perPax)}</td>`)}${on(bl, `<td>${num(r.perBill)}</td>`)}</tr>`).join('')}</tbody><tfoot><tr><td class="l">Tổng</td><td></td><td>${num(t.dt)}</td><td>100%</td>${days ? `<td>${num(t.dt / days)}</td>` : ''}${on(px, `<td>${v(t.pax)}</td>`)}${on(bl, `<td>${v(t.bill)}</td>`)}${on(px, '<td></td>')}${on(bl, '<td></td>')}</tr></tfoot></table></div>`;
}
// Biểu đồ doanh thu theo giờ của một outlet, cộng các ngày trong L (kết quả D.calc kèm data); '' nếu không có số theo giờ
export function hourChart(out, L, h = 132, key = 'dt') {
  const un = key === 'net' ? 'DT thuần' : 'DT++', sum = p => k => L.reduce((s, x) => s + n(x.data[p + k]) * (p === 'h_' && key === 'net' && x.dt ? x.net / x.dt : 1), 0), H = [...Array(24)].map((_, i) => (i + 7) % 24).map(k => ({ k, v: sum('h_')(k), b: sum('hb_')(k), x: sum('hp_')(k) })), a = H.findIndex(x => x.v), z = H.findLastIndex(x => x.v), top = Math.max(...H.map(x => x.v)), tot = H.reduce((s, x) => s + x.v, 0), ca = k => shiftAt(out, hourAt(k)) || OUT; if (a < 0) return '';
  return chart(w => columns(H.slice(a, z + 1).map(x => ({ label: x.k + 'h', v: x.v || null, color: sColor(ca(x.k)), mark: x.v === top ? short(x.v).replace(' tr', '') : '', tip: `${x.k}:00 – ${x.k}:59\n${un}|${num(x.v)}\nTỷ trọng|${pct(x.v / tot)}${x.b ? `\nBill|${num(x.b)}\nPax|${num(x.x)}` : ''}\nCa|${ca(x.k).name}` })), { w, h, label: 'Doanh thu theo giờ' }), h);
}
export const PREV = { day: 'tuần trước', week: 'tuần trước', month: 'tháng trước', quarter: 'quý trước', year: 'năm trước' };
// Bối cảnh tính toán của một kỳ
export function ctx(S, os = S.sel(), kind = S.kind, d = S.q.d, m = S.q.m) {
  const D = S.D, P = period(kind, d), dates = range(P.from, P.to), asof = {}, key = m === 'net' ? 'net' : 'dt';
  for (const o of os) { let a = null; for (const x of dates) if (D.calc(o, x) || D.est(o, x)) a = x; asof[o] = a; }
  const only = (o, x) => asof[o] && x <= asof[o], ends = Object.values(asof).filter(Boolean).sort(), last = ends.at(-1) || null;
  const T = (ds, f, oo = os) => key === 'net' ? D.sumTargetNet(oo, ds, f) : D.sumTarget(oo, ds, f);
  const A = D.agg(os, dates), full = os.every(o => dates.every(x => D.target(o, x) !== null)), whole = full ? T(dates) : null, toDate = full ? T(dates, only) : null;
  return { D, os, kind, d, P, dates, asof, only, last, key, T, A, v: A.empty ? null : A[key], whole, toDate, prev: D.compare(os, dates, kind, prevDate), yoy: D.compare(os, dates, kind, lastYear) };
}
export const forecastAll = (c, os = c.os) => { let s = 0; for (const o of os) { if (!c.asof[o]) return null; const f = c.D.forecast(o, c.kind, c.P.from, c.P.to, c.asof[o], c.key); if (f === null) return null; s += f; } return s; };
export function delta(cmp, key, label) {
  if (!cmp) return ''; const a = cmp.cur[key], b = cmp.base[key]; if (a == null || !(b > 0)) return ''; const r = a / b - 1, up = r >= 0;
  return `<span class="delta"><b class="${up ? 'up' : 'down'}">${up ? '+' : '−'}${pct(Math.abs(r))}</b> ${label}${cmp.base.isEst ? ' ' + chip('Ước tính') : ''}</span>`;
}
export function buckets(kind, d) {
  const P = period(kind, d), ds = range(P.from, P.to);
  if (kind === 'day') { const a = addDays(d, -13); return range(a, d).map(x => ({ label: dm(x), name: `${DOW[dow(x)]} ${dmy(x)}`, dates: [x], d: x })); }
  if (kind === 'week' || kind === 'month') return ds.map(x => ({ label: kind === 'week' ? DOW[dow(x)] + ' ' + dm(x) : String(+x.slice(8)), name: `${DOW[dow(x)]} ${dmy(x)}`, dates: [x], d: x }));
  if (kind === 'quarter') { const r = []; for (const x of ds) { if (!r.length || dow(x) === 0) r.push({ dates: [], d: x }); r.at(-1).dates.push(x); } return r.map(b => ({ ...b, label: dm(b.dates[0]), name: `${dm(b.dates[0])} – ${dm(b.dates.at(-1))}` })); }
  const y = d.slice(0, 4); return Array.from({ length: 12 }, (_, i) => { const ym = y + '-' + String(i + 1).padStart(2, '0'); return { label: 'T' + (i + 1), name: `Tháng ${i + 1}/${y}`, dates: range(ym + '-01', ym + '-' + daysIn(ym)), d: ym + '-01' }; });
}
export function mixBars(A, out, { subs = true, groups, wines, amount = vnd } = {}) {
  const max = Math.max(...TYPES.map(t => A.t[t.id] || 0), 1), row = (n, v, sub) => `<div class="hb ${sub ? 'sub' : ''}"><span>${esc(n)}</span><div><div class="b" style="width:${Math.max(0, v / max * 100)}%"></div></div><span>${v ? amount(v) : '–'}</span><span>${v ? pct(v / A.gross) : '–'}</span></div>`;
  return TYPES.map(t => { const v = A.t[t.id] || 0, gs = groups.filter(g => g.type === t.id); return row(t.name, v) + (subs && gs.length > 1 ? gs.map(g => row(g.name, A.g[g.id] || 0, 1) + (g.id === 'wine' && out?.wine_detail && wines ? wines.map(w => row('– ' + w.name, A.g[w.id] || 0, 1)).join('') : '')).join('') : ''); }).join('');
}
export const mk = v => v == null ? '–' : short(v);
export { ymOf };
