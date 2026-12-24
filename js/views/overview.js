import { ctx, delta, forecastAll, buckets, mixBars, PREV, mk } from './common.js';
import { range, addDays, GROUPS, todayVN, period, daysIn, ymOf } from '../calc.js';
import { esc, short, vnd, num, pct, dec, dm, dmy, axis } from '../fmt.js';
import { card, chart, table, legend, chip } from '../ui.js';
import { columns, lines, spark } from '../charts.js';

export default function (el, S) {
  const c = ctx(S), { D, os, A, key } = c, est = A.isEst, un = S.q.m === 'net' ? 'DT thuần' : 'DT++', bs = buckets(c.kind, c.d);
  const ser = f => bs.map(b => { const a = D.agg(os, b.dates); return a.empty ? null : f(a); });
  const kpi = (l, v, k, f) => `<div class="kpi"><span class="l">${l}</span><span class="v">${v}</span><div class="r">${delta(c.prev, k, '')}</div>${spark(ser(f))}</div>`;
  const pw = c.whole ? c.v / c.whole : null, pt = c.toDate ? c.v / c.toDate : null, done = !c.last || c.last >= c.P.to;
  const hero = `<div class="kpi hero"><span class="l">${un} · ${S.label(c.kind, c.d)} ${est ? chip(A.n ? 'Gồm ước tính' : 'Ước tính') : ''}</span><span class="v">${c.v == null ? '–' : short(c.v)}${c.whole ? ` <small>trên ${short(c.whole)}</small>` : ''}</span><div class="r">${delta(c.prev, key, 'so với ' + PREV[c.kind])}${c.kind === 'year' ? '' : delta(c.yoy, key, 'so với cùng kỳ')}</div>
    ${c.whole ? `<div class="meter"><i style="width:${Math.min(100, (pw || 0) * 100)}%"></i>${!done && c.toDate ? `<u style="left:${c.toDate / c.whole * 100}%"></u>` : ''}</div><div class="r" style="justify-content:space-between"><span><b>${pct(pw)}</b> mục tiêu</span>${!done && pt != null ? chip(pct(pt) + ' so với tiến độ', pt >= 1 ? 'good' : pt >= 0.9 ? 'warn' : 'bad') : ''}</div>` : ''}</div>`;
  let h = `<div class="kpis">${hero}${kpi('Pax', num(A.empty ? null : A.pax), 'pax', a => a.pax)}${kpi('Bill', num(A.isEst ? null : A.bill), 'bill', a => a.isEst ? null : a.bill)}${kpi('TA / khách', num(A.ta), 'ta', a => a.ta)}${kpi('DT / Bill', num(A.isEst ? null : A.perBill), 'perBill', a => a.isEst ? null : a.perBill)}</div><div class="grid">`;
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


  // So sánh outlet
  const rows = D.ids.map(o => { const x = os.length === 1 && c.os[0] !== o ? ctx(S, [o]) : ctx(S, [o]); return { o, x, p: x.whole ? x.v / x.whole : null, q: x.toDate ? x.v / x.toDate : null }; }).filter(r => r.x.v != null).sort((a, b) => (b.q ?? -1) - (a.q ?? -1) || b.x.v - a.x.v);
  h += `<div class="s6">${card(rows.some(r => r.p != null) ? 'Outlet so với mục tiêu' : 'Doanh thu theo outlet', rows.length ? `<div class="rows">${rows.map(r => `<div class="row"><div class="h"><span><i style="background:${esc(D.out[r.o].color)}"></i>${esc(D.out[r.o].name)}</span><span>${short(r.x.v)}</span></div><div class="meter"><i style="width:${Math.min(100, (r.p ?? r.x.v / Math.max(...rows.map(y => y.x.v))) * 100)}%;background:${esc(D.out[r.o].color)}"></i>${r.x.whole && r.x.last < r.x.P.to ? `<u style="left:${r.x.toDate / r.x.whole * 100}%"></u>` : ''}</div><div class="f"><span>${r.p == null ? pct(r.x.v / rows.reduce((s, y) => s + y.x.v, 0)) + ' tổng' : `${pct(r.p)} / ${short(r.x.whole)}`}</span><span>${r.q == null ? '' : chip(pct(r.q) + ' so với tiến độ', r.q >= 1 ? 'good' : r.q >= .9 ? 'warn' : 'bad')}</span></div></div>`).join('')}</div>` : '<p class="empty">Chưa có số liệu</p>')}</div>`;

  h += `<div class="s6">${card('Cần xử lý', todo(S, os))}</div>`;
  if (c.kind === 'month' || c.kind === 'quarter') h += year(S, c);

  // Theo thời gian
  const it = bs.map(b => { const a = D.agg(os, b.dates), tt = c.T(b.dates), v = a.empty ? null : a[key]; return { label: b.label, v, target: tt, est: a.isEst && !a.n, hl: c.kind === 'day' && b.d === c.d, dim: c.kind === 'day' && b.d !== c.d, go: b.dates.length === 1 && a.n ? S.link('daily', { d: b.d }) : c.kind === 'year' ? S.link('overview', { p: 'month', d: b.d }) : '', name: b.name, a, tip: `${b.name}\n${un}|${mk(v)}${tt ? `\nMục tiêu|${mk(tt)}\nĐạt|${pct(v == null ? null : v / tt)}` : ''}\nPax|${num(a.empty ? null : a.pax)}` }; });
  h += `<div class="s6">${card(c.kind === 'day' ? '14 ngày gần nhất' : 'Doanh thu theo ' + ({ week: 'ngày', month: 'ngày', quarter: 'tuần', year: 'tháng' })[c.kind], chart(w => columns(it, { w, label: 'Doanh thu' })), { legend: legend([{ name: un, color: 'var(--accent)' }, { name: 'Mục tiêu', cls: 'tgl' }, ...(it.some(x => x.est) ? [{ name: 'Ước tính', cls: 'est' }] : [])]), table: table(['Kỳ', un, 'Mục tiêu', '% đạt', 'Pax', 'Bill', 'TA'], it.map(i => [esc(i.name), vnd(i.v), vnd(i.target), pct(i.v && i.target ? i.v / i.target : null), num(i.a.empty ? null : i.a.pax), num(i.a.bill), num(i.a.ta)])) })}</div>`;
  h += `<div class="s6">${card('Cơ cấu doanh thu', A.gross ? mixBars(A, os.length === 1 ? D.out[os[0]] : null, { groups: GROUPS, subs: false, amount: short }) : '<p class="empty">Chưa có số liệu</p>', { tools: A.isEst && A.gross ? chip((x => dm(x[0]) + ' – ' + dm(x.at(-1)))(c.dates.filter(d => os.some(o => D.calc(o, d))))) : '' })}</div>`;
  h += '</div>';
  el.innerHTML = h;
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
function todo(S, os) {
  const D = S.D, L = [], ym = ymOf(S.q.d), today = todayVN(), end = [addDays(today, -1), ym + '-' + daysIn(ym)].sort()[0], show = (o, d) => S.link('daily', { o, d }), ent = (o, d) => S.can('edit', o) ? S.link('entry', { o, d, tab: 'form' }) : show(o, d);
  for (const u of urgents(S, os)) if (u.ustatus !== 'Hoàn thành') L.push([u.due && u.due < today ? 0 : 1, 'Đề xuất', u.due && u.due < today ? 'bad' : 'info', u.o, u.d, u.urgent, S.link('entry', { o: u.o, tab: 'urgent' })]);
  for (const o of os) if (S.can('view_draft', o)) {
    const miss = range(ym + '-01', end).filter(d => !D.calc(o, d)); if (miss.length && miss.length < 28) L.push([2, 'Chưa nhập', 'warn', o, '', miss.map(dm).join(', '), ent(o, miss[0])]);
    for (const d of range(ym + '-01', ym + '-' + daysIn(ym))) { const k = D.calc(o, d) && D.check(o, d); if (k?.err.length) L.push([3, 'Lỗi số liệu', 'bad', o, d, k.err.join('; '), ent(o, d)]); }
  }
  for (const b of S.raw.debts) { const r = b.amount - b.payments.reduce((s, p) => s + p.amount, 0); if (os.includes(b.o) && r > 0 && addDays(b.d, 30) < today) L.push([1, 'Nợ quá 30 ngày', 'bad', b.o, b.d, `${b.debtor}: ${vnd(r)}`, S.link('entry', { o: b.o, tab: 'debt' })]); }
  L.sort((a, b) => a[0] - b[0] || b[4].localeCompare(a[4])); const X = L.slice(0, 8);
  return X.length ? `<ul class="todo">${X.map(x => `<li><a href="${x[6]}">${chip(x[1], x[2])}<p><b>${x[3]} ${x[4] && dm(x[4])}</b> ${esc(x[5].length > 150 ? x[5].slice(0, 148) + '…' : x[5])}</p></a></li>`).join('')}</ul>${L.length > 8 ? `<p class="muted" style="padding-top:8px">Còn ${L.length - 8} mục nữa</p>` : ''}` : '<p class="empty">Không có mục nào</p>';
}
