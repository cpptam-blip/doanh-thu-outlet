import { ctx, delta, mixBars, mk, caBar, caTable, sName, sColor } from './common.js';
import { gross, n, hasHours, hourAt, shiftAt, OUT, shiftsOf, GROUPS, WINES, OPS, range, period, daysIn, ymOf, addDays } from '../calc.js';
import { esc, vnd, num, pct, dec, short, dmy, DOWL } from '../fmt.js';
import { chart, paint, chip, card, lib, busy, download, $, $$, toast } from '../ui.js';
import { columns, ring } from '../charts.js';
import { dow } from '../calc.js';

const kv = xs => `<div class="kv">${xs.filter(Boolean).map(([a, b, t]) => `<div class="${t ? 'tt' : ''}"><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;
const z = v => v ? num(v) : '–';
export function sheet(S, os, d) {
  const D = S.D, all = os.length > 1, c = ctx(S, os, 'day', d, 'dt'), m = ctx(S, os, 'month', d, 'dt'), A = c.A, out = all ? { name: 'Toàn hệ thống', color: '#14233a' } : D.out[os[0]];
  const head = st => `<div class="hd"><div><h1>${esc(out.name)}</h1><p>${DOWL[dow(d)]}, ${dmy(d)}</p></div><div>${st}</div></div>`;
  if (!A.n) return `<article class="sheet" style="--oc:${esc(out.color)}">${head('')}<p class="empty" style="padding:60px 0">Chưa có số liệu</p></article>`;
  const rec = !all && D.rec(os[0], d), O = !all && D.ops.get(os[0] + '|' + d), can = os.every(o => S.can('view_ops', o));
  const upto = range(m.P.from, d), M = D.agg(os, upto), md = range(m.P.from, m.P.to), left = md.filter(x => x > d).length, whole = m.whole, need = whole && left ? Math.max(0, whole - M.dt) / left : null;
  let fc = 0; for (const o of os) { const f = D.forecast(o, 'month', m.P.from, m.P.to, d); fc = f == null || fc == null ? null : fc + f; }
  const tot = upto.map(x => { const a = D.agg(os, [x]); return a.n === os.length ? [x, a.dt] : null; }).filter(Boolean), lo = tot.reduce((a, b) => b[1] < a[1] ? b : a, tot[0] || [d, A.dt]), hi = tot.reduce((a, b) => b[1] > a[1] ? b : a, tot[0] || [d, A.dt]);
  const items = md.map(x => { const a = x <= d ? D.agg(os, [x]) : { empty: true }, t = D.sumTarget(os, [x]); return { label: String(+x.slice(8)), v: a.empty ? null : a.dt, target: t, dim: x !== d, color: 'var(--accent)', hl: x === d, mark: x === d || x === lo[0] || x === hi[0] ? (a.empty ? '' : short(a.dt).replace(' tr', '').replace(' tỷ', ' tỷ')) : '', tip: `${dmy(x)}\nDT++|${mk(a.empty ? null : a.dt)}\nMục tiêu|${mk(t)}` }; });
  const p = c.whole ? A.dt / c.whole : null, st = all ? `${A.n}/${os.length} outlet` : ({ approved: 'Đã duyệt', entered: 'Đã nhập', draft: 'Nháp' })[rec.status];
  let h = `<article class="sheet" style="--oc:${esc(out.color)}" data-name="${all ? 'TONG_HOP' : os[0]}">${head(chip(st, all ? A.n === os.length ? 'good' : 'warn' : rec.status === 'approved' ? 'good' : 'info') + (O?.weather ? ' ' + chip(O.weather) : ''))}
  <div class="top1"><div class="hero"><span>Doanh thu DT++</span><b>${num(A.dt)}</b><div class="r"><span>Mục tiêu ngày ${short(c.whole)}</span>${delta(c.prev, 'dt', 'so với cùng thứ tuần trước')}</div></div>${ring(p, { text: pct(p), sub: 'mục tiêu' })}</div>
  <div class="strip">${[['Pax', num(A.pax)], ['Bill', num(A.bill || null)], ['Khách/Bill', dec(A.kb)], ['TA/khách', num(A.ta)], ['DT/Bill', num(A.perBill)], ['Đồ uống/Bill', num(A.bevBill)], ['Đồ ăn/Bill', num(A.foodBill)]].map(x => `<div><span>${x[0]}</span><b>${x[1]}</b></div>`).join('')}</div>
  <div class="two a"><div><h3>Tháng ${+d.slice(5, 7)}/${d.slice(0, 4)}</h3>${chart(w => columns(items, { w, h: 158, label: 'Doanh thu theo ngày trong tháng' }), 158)}</div>
  ${kv([['Lũy kế tháng', num(M.dt), 1], ['Mục tiêu tháng', num(whole)], ['Hoàn thành', pct(whole ? M.dt / whole : null), 1], ['Ngày còn lại', left], ['Cần đạt/ngày', num(need)], ['Dự báo cuối tháng', num(fc)], ['So với đáy tháng', pct(lo[1] ? A.dt / lo[1] : null, 0)], ['So với đỉnh tháng', pct(hi[1] ? A.dt / hi[1] : null, 0)]])}</div>`;
  if (all) h += `<div style="padding:12px 0;border-bottom:1px solid var(--line)"><h3>Outlet</h3><div class="scroll"><table><thead><tr><th class="l">Outlet</th><th>DT++</th><th>% ngày</th><th>Pax</th><th>Bill</th><th>TA</th><th>Lũy kế tháng</th><th>% tháng</th></tr></thead><tbody>${os.map(o => { const a = D.agg([o], [d]), t = D.sumTarget([o], [d]), ma = D.agg([o], upto), mt = D.sumTarget([o], md); return `<tr><td class="l">${esc(D.out[o].name)}</td><td>${a.n ? num(a.dt) : '–'}</td><td>${pct(a.n && t ? a.dt / t : null)}</td><td>${a.n ? num(a.pax) : '–'}</td><td>${num(a.bill || null)}</td><td>${num(a.ta)}</td><td>${num(ma.dt)}</td><td>${pct(mt ? ma.dt / mt : null)}</td></tr>`; }).join('')}</tbody></table></div></div>`;
  const CA = os.map(o => [o, D.shiftRows(o, D.agg([o], [d]))]).filter(x => x[1].some(r => r.dt));
  if (CA.length) h += `<div class="cas"><h3>Doanh thu theo ca</h3>${CA.map(([o, rs]) => { const x = D.calc(o, d), df = x.caDt - x.dt; return all ? `<h4>${esc(D.out[o].name)}</h4>${caBar(rs)}<div class="casum">${rs.filter(r => r.dt).map(r => `<span>${sName(r.s)} <b>${num(r.dt)}</b> ${pct(r.dt / x.caDt)}</span>`).join('')}</div>` : `${caBar(rs)}${caTable(rs)}${Math.abs(df) > 1000 ? `<p class="nt">Tổng các ca ${df > 0 ? 'cao' : 'thấp'} hơn DT++ ngày ${num(Math.abs(df))}</p>` : ''}`; }).join('')}</div>`;
  else if (!all && D.out[os[0]].shifts?.length) h += `<div class="cas noprint"><h3>Doanh thu theo ca</h3><p class="nt">Chưa nhập số theo ca</p></div>`;
  if (!all && hasHours(rec.data)) {
    const H = [...Array(24)].map((_, i) => (i + 7) % 24).map(k => ({ k, v: n(rec.data['h_' + k]) })), a = H.findIndex(x => x.v), z = H.findLastIndex(x => x.v), top = Math.max(...H.map(x => x.v)), S0 = k => shiftAt(D.out[os[0]], hourAt(k)) || OUT;
    if (a >= 0) h += `<div class="cas"><h3>Doanh thu theo giờ${hasHours(rec.data, 'hp_') ? ' khách vào' : ''}</h3>${chart(w => columns(H.slice(a, z + 1).map(x => ({ label: x.k + 'h', v: x.v || null, color: sColor(S0(x.k)), mark: x.v === top ? short(x.v).replace(' tr', '') : '', tip: `${x.k}:00 – ${x.k}:59\nDT++|${num(x.v)}\nTỷ trọng|${pct(x.v / A.dt)}${rec.data['hb_' + x.k] ? `\nBill|${num(rec.data['hb_' + x.k])}\nPax|${num(rec.data['hp_' + x.k])}` : ''}\nCa|${S0(x.k).name}` })), { w, h: 132, label: 'Doanh thu theo giờ' }), 132)}</div>`;
  }
  const y = A.pays;
  h += `<div class="two a"><div><h3>Cơ cấu doanh thu</h3>${mixBars(A, all ? null : out, { groups: GROUPS, wines: WINES, amount: num })}</div><div><h3>Doanh thu</h3>${kv([['Tổng DT', num(A.gross), 1], ['Giảm giá', z(A.disc)], A.foc || !A.focn ? ['FOC', z(A.foc)] : 0, ['Phụ thu', z(A.sur)], ['Phí dịch vụ trong giá', z(A.svc)], ['VAT', z(A.vat)], ['DT thuần', num(A.net)], ['DT++', num(A.dt), 1], A.focn ? [`FOC (${num(A.focn)} hoá đơn huỷ)`, num(A.focv)] : 0])}
  <h3 style="margin-top:13px">Thanh toán</h3>${kv([y.card ? ['Thẻ', num(y.card)] : 0, y.trf ? ['Chuyển khoản', num(y.trf)] : 0, y.cardtrf || !(y.card || y.trf) ? ['Thẻ/CK', z(y.cardtrf)] : 0, ['Tiền mặt', z(y.cash)], ['Công nợ', z(y.debt)], ['Chi', z(y.exp)], ['Tổng', num(A.pay), 1]])}</div></div>`;
  if (!all) h += `<div data-items="${os[0]}"></div>`;
  if (!all && can && O) {
    const iss = (o, v) => v && !o.neutral && o.opts.indexOf(v) >= (o.okN || 1);
    h += `<div style="padding-top:12px"><h3>Vận hành</h3><div class="opsg">${OPS.map(o => `<div class="${iss(o, O[o.id]) ? 'iss' : ''}"><span>${o.name}</span><b>${esc(O[o.id] || '–')}</b></div>`).join('')}</div>${OPS.filter(o => O[o.id + '_d']).map(o => `<p class="nt"><b>${o.name}:</b> ${esc(O[o.id + '_d'])}</p>`).join('')}${O.note ? `<p class="nt"><b>Diễn biến:</b> ${esc(O.note)}</p>` : ''}${O.urgent ? `<p class="nt u"><b>Đề xuất khẩn:</b> ${esc(O.urgent)}${O.owner ? ` · ${esc(O.owner)}` : ''}${O.due ? ` · ${dmy(O.due)}` : ''}${O.ustatus ? ` · ${esc(O.ustatus)}` : ''}</p>` : ''}</div>`;
  }
  if (all && can) { const u = os.map(o => [o, D.ops.get(o + '|' + d)]).filter(x => x[1]?.urgent); if (u.length) h += `<div style="padding-top:12px"><h3>Đề xuất khẩn</h3>${u.map(([o, x]) => `<p class="nt u"><b>${o}:</b> ${esc(x.urgent)}</p>`).join('')}</div>`; }
  return h + '</article>';
}
// Món bán trong ngày. Chỉ hiện khi tổng món khớp Tổng DT đang có của ngày
const MAIN = s => { const [a, b] = s.split('/').map(x => x.trim()); return a || b; };
async function fillItems(el, S, os, d) {
  const C = S.itemCache ||= {}, k = o => o + '|' + d, need = os.filter(o => C[k(o)] === undefined && S.D.rec(o, d)); if (need.length) { const r = await S.api.items(need, d); for (const o of need) C[k(o)] = r.find(x => x.o === o)?.items || null; }
  if (!el.isConnected) return; const few = os.length === 1;
  for (const o of os) {
    const L = C[k(o)], box = $(`[data-items="${o}"]`, el); if (!L || !box) continue; const T = gross(S.D.rec(o, d).data.g), sum = L.reduce((s, i) => s + i[4], 0);
    if (Math.abs(sum - T) > 1000) { box.innerHTML = '<p class="nt noprint">Chi tiết món không khớp Tổng DT của ngày. Hãy import lại file theo món.</p>'; continue; }
    const top = [...L].sort((a, b) => b[4] - a[4]).slice(0, 10), col = xs => `<table class="catb"><thead><tr><th class="l">Món</th><th>SL</th><th>Doanh thu</th><th>%</th></tr></thead><tbody>${xs.map(i => `<tr><td class="l wrap">${esc(MAIN(i[1]))}</td><td>${num(i[3])}</td><td>${num(i[4])}</td><td>${pct(i[4] / T)}</td></tr>`).join('')}</tbody></table>`;
    box.innerHTML = `<div class="cas"><h3>10 món doanh thu cao nhất</h3><div class="two tops">${col(top.slice(0, 5))}${top.length > 5 ? col(top.slice(5)) : ''}</div></div>`;
    if (few) {
      const G = {}; for (const i of L) (G[i[6]] ||= []).push(i); const gs = Object.entries(G).map(([g, xs]) => [g, xs.sort((a, b) => b[4] - a[4]), xs.reduce((s, i) => s + i[4], 0)]).sort((a, b) => b[2] - a[2]), all = document.createElement('div'); all.className = 'noprint allit';
      all.innerHTML = card('Doanh thu theo nhóm món', gs.map(([g, xs, v]) => `<details><summary><span>${esc(g.replace(/^\d+\s*-\s*/, ''))}</span><span>${xs.length} món</span><b>${num(v)}</b><span>${pct(v / T)}</span></summary><div class="scroll"><table><thead><tr><th class="l">Tên món</th><th class="l">ĐVT</th><th>SL bán</th><th>Tiền hàng</th><th>Khuyến mại</th></tr></thead><tbody>${xs.map(i => `<tr><td class="l wrap">${esc(i[1])}</td><td class="l">${esc(i[2])}</td><td>${num(i[3])}</td><td>${num(i[4])}</td><td>${i[5] ? num(i[5]) : '–'}</td></tr>`).join('')}</tbody></table></div></details>`).join('')); $('.allit', el)?.remove(); el.append(all);
    }
  }
}
// Ảnh luôn xuất theo khổ máy tính (rộng 794px), không phụ thuộc cỡ cửa sổ, để bảng không bị cắt
async function asDesktop(fn) {
  const M = [...document.styleSheets].flatMap(s => [...s.cssRules]).filter(r => r.media && /max-width/.test(r.media.mediaText)).map(r => [r.media, r.media.mediaText]), root = document.documentElement, y = scrollY, cover = document.createElement('div');
  cover.className = 'shotcover'; cover.textContent = 'Đang tạo ảnh…'; document.body.append(cover);
  try { for (const [m] of M) m.mediaText = 'not all'; root.classList.add('shot'); paint(); await document.fonts.ready; await fn(); }
  finally { for (const [m, t] of M) m.mediaText = t; root.classList.remove('shot'); paint(); scrollTo(0, y); cover.remove(); }
}
export default function (el, S) {
  const os = S.sel(), d = S.q.d, all = os.length > 1, r = !all && S.D.rec(os[0], d), ok = r && S.D.counted(r), k = ok && S.can('view_draft', os[0]) && S.D.check(os[0], d);
  el.innerHTML = `<div class="tools noprint" style="justify-content:flex-end;margin-bottom:14px">${k ? [...k.err.map(x => chip(x, 'bad')), ...k.warn.map(x => chip(x, 'warn'))].join('') : ''}${ok && r.status === 'entered' && S.can('approve', os[0]) ? '<button class="btn" data-ap="approved">Duyệt</button>' : ''}${ok && r.status === 'approved' && S.can('approve', os[0]) ? '<button class="btn" data-ap="entered">Mở khoá</button>' : ''}${!all && S.can('edit', os[0]) && r?.status !== 'approved' ? `<a class="btn" href="${S.link('entry', { tab: 'form' })}">Nhập / sửa</a>` : ''}${S.can('export') ? '<button class="btn" data-png>Ảnh PNG</button><button class="btn primary" data-pdf>In / PDF</button>' : ''}</div>` + sheet(S, os, d) + (all ? os.map(o => sheet(S, [o], d)).join('') : '');
  fillItems(el, S, os, d).catch(e => toast(e.message, true));
  const on = (q, f) => { const b = $(q, el); if (b) b.onclick = () => busy(b, () => f(b)); };
  on('[data-ap]', async b => { await S.api.setStatus(os[0], [d], b.dataset.ap); toast(b.dataset.ap === 'approved' ? 'Đã duyệt' : 'Đã mở khoá'); await S.refresh(); });
  const fit = () => { for (const s of $$('.sheet', el)) s.style.setProperty('--pz', innerWidth > 820 ? Math.min(1, 1015 / (s.scrollHeight - 60) * (734 / 726)).toFixed(3) : $('.tops', s) ? .62 : .86); }; onbeforeprint = fit;
  on('[data-pdf]', () => { const t = document.title; document.title = `Bao_cao_ngay_${all ? 'TONG_HOP' : os[0]}_${d}`; print(); document.title = t; });
  on('[data-png]', async () => { if (!$('.sheet[data-name]', el)) throw new Error('Chưa có số liệu'); await lib('vendor/html-to-image.js'); await asDesktop(async () => { for (const s of $$('.sheet[data-name]', el)) { const b = await window.htmlToImage.toBlob(s, { pixelRatio: 2, backgroundColor: '#fff', style: { margin: '0', border: '0' } }); download(b, `Bao_cao_ngay_${s.dataset.name}_${d}.png`); } }); });
}
