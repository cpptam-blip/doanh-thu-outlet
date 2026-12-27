import { ctx, delta, forecastAll, buckets, PREV, mk, caBar, caTable, hourChart } from './common.js';
import { hasHours, inKey } from '../calc.js';
import { esc, short, vnd, num, pct, dec, dm, dmy, axis } from '../fmt.js';
import { card, chart, table, legend, chip, paint, $, $$ } from '../ui.js';
import { fillTop, fillGroups } from './items.js';
import { columns, lines, spark } from '../charts.js';

const SEL = { top: 'ALL', time: 'ALL', grp: 'ALL' }; // outlet đang chọn ở từng phần
export default function (el, S) {
  const c = ctx(S), { D, os, key } = c, V = a => inKey(a, key), A = V(c.A), prev = c.prev && { cur: V(c.prev.cur), base: V(c.prev.base) }, est = A.isEst, un = S.q.m === 'net' ? 'DT thuần' : 'DT++', bs = buckets(c.kind, c.d);
  const ser = f => bs.map(b => { const a = V(D.agg(os, b.dates)); return a.empty ? null : f(a); });
  const kpi = (l, v, k, f) => `<div class="kpi"><span class="l">${l}</span><span class="v">${v}</span><div class="r">${delta(prev, k, '')}</div>${spark(ser(f))}</div>`;
  const pw = c.whole ? c.v / c.whole : null, pt = c.toDate ? c.v / c.toDate : null, done = !c.last || c.last >= c.P.to;
  const hero = `<div class="kpi hero"><span class="l">${un} · ${S.label(c.kind, c.d)} ${est ? chip(A.n ? 'Gồm ước tính' : 'Ước tính') : ''}</span><span class="v">${c.v == null ? '–' : short(c.v)}${c.whole ? ` <small>trên ${short(c.whole)}</small>` : ''}</span><div class="r">${delta(c.prev, key, 'so với ' + PREV[c.kind])}${c.kind === 'year' ? '' : delta(c.yoy, key, 'so với cùng kỳ')}</div>
    ${c.whole ? `<div class="meter"><i style="width:${Math.min(100, (pw || 0) * 100)}%"></i>${!done && c.toDate ? `<u style="left:${c.toDate / c.whole * 100}%"></u>` : ''}</div><div class="r" style="justify-content:space-between"><span><b>${pct(pw)}</b> mục tiêu</span>${!done && pt != null ? chip(pct(pt) + ' so với tiến độ', pt >= 1 ? 'good' : pt >= 0.9 ? 'warn' : 'bad') : ''}</div>` : ''}</div>`;
  let h = `<div class="kpis">${hero}${kpi('Pax', num(A.empty ? null : A.pax), 'pax', a => a.pax)}${kpi('Bill', num(A.isEst ? null : A.bill), 'bill', a => a.isEst ? null : a.bill)}${kpi('TA / khách', num(A.ta), 'ta', a => a.ta)}${kpi((key === 'net' ? 'DT thuần' : 'DT') + ' / Bill', num(A.isEst ? null : A.perBill), 'perBill', a => a.isEst ? null : a.perBill)}</div><div class="grid">`;
  if (c.kind === 'year') h += year(S, c);

  // Tiến độ lũy kế
  const pk = c.kind === 'day' || c.kind === 'week' ? 'month' : c.kind, pc = pk === c.kind ? c : ctx(S, os, pk, c.d), fc = forecastAll(pc), ds = pc.dates;
  let s = 0, t = 0; const act = [], tg = [], fcL = []; const li = pc.last ? ds.indexOf(pc.last) : -1;
  ds.forEach((d, i) => { const a = D.agg(os, [d]); s += a.empty ? 0 : a[key]; act.push(i <= li ? s : null); const q = pc.T([d]); t += q || 0; tg.push(pc.whole ? t : null); });
  if (fc != null && li >= 0 && li < ds.length - 1) ds.forEach((_, i) => fcL.push(i < li ? null : act[li] + (fc - act[li]) * (i - li) / (ds.length - 1 - li)));
  const left = pc.last ? ds.filter(d => d > pc.last).length : ds.length, need = pc.whole && left ? Math.max(0, pc.whole - (pc.v || 0)) / left : null, avg = pc.A.days ? pc.v / pc.A.days : null;
  h += `<div class="s8">${card('Lũy kế ' + S.label(pk, c.d).toLowerCase(), chart(w => lines([{ pts: tg, color: 'var(--mute)', dash: '6 4', nodot: 1 }, ...(fcL.length ? [{ pts: fcL, color: 'var(--accent)', dash: '2 5', nodot: 1 }] : []), { pts: act, color: 'var(--accent)' }], ds.map(d => pk === 'month' ? String(+d.slice(8)) : dm(d)), { w, label: 'Lũy kế', tips: ds.map((d, i) => `${dmy(d)}\nThực đạt|${mk(act[i])}\nMục tiêu|${mk(tg[i])}${fcL[i] != null && i > li ? '\nDự báo|' + mk(fcL[i]) : ''}`) })), {
    legend: legend([{ name: pc.A.isEst ? 'Lũy kế gồm ước tính' : 'Thực đạt', color: 'var(--accent)' }, ...(pc.whole ? [{ name: 'Mục tiêu', cls: 'dash' }] : []), ...(fcL.length ? [{ name: 'Dự báo', cls: 'dash' }] : [])]),
    table: table(['Ngày', 'Thực đạt', 'Mục tiêu', 'Chênh lệch'], ds.map((d, i) => [dmy(d), vnd(act[i]), vnd(tg[i]), act[i] == null || tg[i] == null ? '–' : vnd(act[i] - tg[i])]))
  })}</div>`;
  h += `<div class="s4">${card('Về đích ' + S.label(pk, c.d).toLowerCase(), `<div class="big"><div><span>Mục tiêu</span><b>${short(pc.whole)}</b></div><div><span>Đã đạt</span><b>${pct(pc.whole ? pc.v / pc.whole : null)}</b></div><div><span>Dự báo cuối kỳ</span><b>${short(fc)} ${pc.whole && fc ? chip(pct(fc / pc.whole, 0), fc >= pc.whole ? 'good' : fc >= pc.whole * .9 ? 'warn' : 'bad') : ''}</b></div><div><span>Bình quân/ngày</span><b>${short(avg)}</b></div><div><span>Cần đạt/ngày</span><b>${short(need)}</b></div><div><span>Ngày còn lại</span><b>${left}</b></div></div>`)}</div>`;


  // Tất cả: so sánh outlet. Một outlet: theo ca và theo giờ khách vào
  if (os.length > 1) {
    const rows = D.ids.map(o => { const x = ctx(S, [o]); return { o, x, p: x.whole ? x.v / x.whole : null, q: x.toDate ? x.v / x.toDate : null }; }).filter(r => r.x.v != null).sort((a, b) => (b.q ?? -1) - (a.q ?? -1) || b.x.v - a.x.v);
    h += `<div class="s6">${card(rows.some(r => r.p != null) ? 'Outlet so với mục tiêu' : 'Doanh thu theo outlet', rows.length ? `<div class="rows">${rows.map(r => `<div class="row"><div class="h"><span><i style="background:${esc(D.out[r.o].color)}"></i>${esc(D.out[r.o].name)}</span><span>${short(r.x.v)}</span></div><div class="meter"><i style="width:${Math.min(100, (r.p ?? r.x.v / Math.max(...rows.map(y => y.x.v))) * 100)}%;background:${esc(D.out[r.o].color)}"></i>${r.x.whole && r.x.last < r.x.P.to ? `<u style="left:${r.x.toDate / r.x.whole * 100}%"></u>` : ''}</div><div class="f"><span>${r.p == null ? pct(r.x.v / rows.reduce((s, y) => s + y.x.v, 0)) + ' tổng' : `${pct(r.p)} / ${short(r.x.whole)}`}</span><span>${r.q == null ? '' : chip(pct(r.q) + ' so với tiến độ', r.q >= 1 ? 'good' : r.q >= .9 ? 'warn' : 'bad')}</span></div></div>`).join('')}</div>` : '<p class="empty">Chưa có số liệu</p>')}</div>`;
  } else h += `<div class="s6">${shifts(c, A, un)}</div>`;
  h += '<div class="s6" data-sec="top"></div>';
  if (c.kind === 'month' || c.kind === 'quarter') h += year(S, c);

  h += '<div class="s6" data-sec="time"></div><div class="s6" data-sec="grp"></div></div>';
  el.innerHTML = h;
  // Ba phần này chọn outlet riêng khi đang xem Tất cả
  const DRAW = {
    top: (box, x, tools) => { box.innerHTML = card('Top 10 món bán chạy ' + S.label(pk, c.d).toLowerCase(), '<div data-in><p class="empty">…</p></div>', { tools }); return fillTop($('[data-in]', box), S, x, pc.P.from, pc.P.to); },
    grp: (box, x, tools) => { const a = x === os ? A : V(D.agg(x, c.dates)), has = a.isEst && a.gross ? c.dates.filter(d => x.some(o => D.calc(o, d))) : []; box.innerHTML = card('Doanh thu theo nhóm món', '<div data-in></div>', { tools: (has.length ? chip(dm(has[0]) + ' – ' + dm(has.at(-1))) : '') + tools }); return fillGroups($('[data-in]', box), S, x, c.P.from, c.P.to, a); },
    time: (box, x, tools) => { box.innerHTML = overTime(S, x === os ? c : ctx(S, x), bs, un, tools); paint(); }
  };
  const drawSec = k => {
    const box = $(`[data-sec="${k}"]`, el), v = os.length > 1 && os.includes(SEL[k]) ? SEL[k] : 'ALL', tools = os.length > 1 ? `<div class="seg pick" role="group" aria-label="Chọn outlet">${['ALL', ...os].map(o => `<button type="button" data-pick="${esc(o)}" aria-pressed="${o === v}">${o === 'ALL' ? 'Tất cả' : `<i style="background:${esc(D.out[o].color)}"></i>${esc(o)}`}</button>`).join('')}</div>` : '';
    const p = DRAW[k](box, v === 'ALL' ? os : [v], tools), inn = $('[data-in]', box); p?.catch(e => { if (inn.isConnected) inn.innerHTML = `<p class="empty">${esc(e.message)}</p>`; });
    for (const b of $$('[data-pick]', box)) b.onclick = () => { SEL[k] = b.dataset.pick; drawSec(k); $(`[data-pick="${SEL[k]}"]`, box).focus({ preventScroll: true }); };
  };
  for (const k in DRAW) drawSec(k);
}
function overTime(S, c, bs, un, tools) {
  const { D, os, key } = c, one = os.length === 1 ? { o: os[0] } : {}, H = innerWidth > 760 ? 400 : 240;
  const it = bs.map(b => { const a = inKey(D.agg(os, b.dates), key), tt = c.T(b.dates), v = a.empty ? null : a[key]; return { label: b.label, v, target: tt, est: a.isEst && !a.n, hl: c.kind === 'day' && b.d === c.d, dim: c.kind === 'day' && b.d !== c.d, go: b.dates.length === 1 && a.n ? S.link('daily', { ...one, d: b.d }) : c.kind === 'year' ? S.link('overview', { ...one, p: 'month', d: b.d }) : '', name: b.name, a, tip: `${b.name}\n${un}|${mk(v)}${tt ? `\nMục tiêu|${mk(tt)}\nĐạt|${pct(v == null ? null : v / tt)}` : ''}\nPax|${num(a.empty ? null : a.pax)}` }; });
  return card(c.kind === 'day' ? '14 ngày gần nhất' : 'Doanh thu theo ' + ({ week: 'ngày', month: 'ngày', quarter: 'tuần', year: 'tháng' })[c.kind], chart(w => columns(it, { w, h: H, label: 'Doanh thu' }), H), { tools, legend: legend([{ name: un, color: 'var(--accent)' }, { name: 'Mục tiêu', cls: 'tgl' }, ...(it.some(x => x.est) ? [{ name: 'Ước tính', cls: 'est' }] : [])]), table: table(['Kỳ', un, 'Mục tiêu', '% đạt', 'Pax', 'Bill', 'TA'], it.map(i => [esc(i.name), vnd(i.v), vnd(i.target), pct(i.v && i.target ? i.v / i.target : null), num(i.a.empty ? null : i.a.pax), num(i.a.bill), num(i.a.ta)])) });
}
function shifts({ D, os: [o], dates, key }, A, un) {
  const rs = D.shiftRows(o, A), has = rs.some(r => r.dt), L = dates.filter(d => D.calc(o, d)).map(d => ({ ...D.calc(o, d), data: D.rec(o, d).data })).filter(x => hasHours(x.data, 'hp_')), hc = hourChart(D.out[o], L, 170, key), part = (k, t) => k < A.n ? chip(`${t} ${k}/${A.n} ngày`, 'warn') : '';
  return card('Doanh thu theo ca', has ? `<div class="cam">${caBar(rs)}${caTable(rs, { un })}</div>` : '<p class="empty">Chưa có số theo ca</p>', { tools: has ? part(A.caN, 'Có số') : '' }).replace('</section>', `<div class="hrs"><header><h2>Doanh thu theo giờ khách vào</h2>${hc && L.length !== A.caN ? part(L.length, 'Có số') : ''}</header>${hc || '<p class="empty">Chưa có số theo giờ</p>'}</div></section>`);
}
// Bảng 12 tháng của năm đang xem
function year(S, { D, os, key, d }) {
  const y = d.slice(0, 4), b = v => v == null ? '–' : dec(v / 1e9, 2), M = os.map(o => D.months(o, y)); if (!M.some(m => m.some(x => x.base || x.act))) return '';
  const est = M.some(m => m.some(x => x.est)), nm = est ? 'Ước tính cả tháng' : 'Mục tiêu', add = (k, i) => { const v = M.map(m => m[i][k]?.[key]).filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) : null; };
  const last = xs => xs.map(x => x.act?.last).filter(Boolean).sort().at(-1), sum = v => v.some(x => x != null) ? v.reduce((s, x) => s + (x || 0), 0) : null;
  const pair = (name, color, base, act, to, cls = '') => `<tr class="${cls}"><td class="l" rowspan="2"><i style="background:${esc(color)}"></i>${esc(name)}</td><td class="l">${nm}</td>${base.map(v => `<td>${b(v)}</td>`).join('')}<td><b>${b(sum(base))}</b></td></tr><tr class="act ${cls}"><td class="l">Thực đạt${to ? ' đến ' + dm(to) : ''}</td>${act.map(v => `<td>${b(v)}</td>`).join('')}<td><b>${b(sum(act))}</b></td></tr>`;
  const I = [...Array(12).keys()], body = os.map((o, k) => pair(o, D.out[o].color, M[k].map(x => x.base?.[key]), M[k].map(x => x.act?.[key]), last(M[k]))).join('') + (os.length > 1 ? pair('Tổng', 'transparent', I.map(i => add('base', i)), I.map(i => add('act', i)), last(M.flat()), 'tot') : '');
  return `<div>${card(`${key === 'net' ? 'DT thuần' : 'DT++'} 12 tháng năm ${y} (tỷ ₫)`, `<div class="scroll"><table class="yr"><thead><tr><th class="l">Outlet</th><th class="l"></th>${I.map(i => `<th><a href="${S.link('overview', { p: 'month', d: `${y}-${String(i + 1).padStart(2, '0')}-01` })}">T${i + 1}</a></th>`).join('')}<th>Cả năm</th></tr></thead><tbody>${body}</tbody></table></div>`)}</div>`;
}
export function urgents(S, os) { const r = []; for (const [k, x] of S.D.ops) { const [o, d] = k.split('|'); if (os.includes(o) && x.urgent) r.push({ o, d, ...x }); } return r.sort((a, b) => b.d.localeCompare(a.d)); }
