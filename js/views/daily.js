import { ctx, delta, mixBars, mk, caBar, caTable, hourChart, sName } from './common.js';
import { hasHours, inKey, GROUPS, WINES, OPS, range, period, daysIn, ymOf, addDays } from '../calc.js';
import { esc, vnd, num, pct, dec, short, dmy, DOWL } from '../fmt.js';
import { chart, paint, chip, lib, busy, download, $, $$, toast } from '../ui.js';
import { columns, ring } from '../charts.js';
import { dow } from '../calc.js';

const kv = xs => `<div class="kv">${xs.filter(Boolean).map(([a, b, t]) => `<div class="${t ? 'tt' : ''}"><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;
const z = v => v ? num(v) : '–';
// Thanh toán theo CukCuk, kèm trạng thái đối chiếu với số kế toán nhập
function pays(D, os, d, y, sum) {
  const R = os.map(o => D.recon(o, d)).filter(Boolean), any = k => R.some(x => x.r[k]?.acc != null), split = y.card || y.trf || !y.cardtrf && (any('card') || any('trf'));
  const st = k => {
    const L = R.map(x => x.r[k]).filter(x => x?.st), off = L.filter(x => x.st === 'off'), ok = L.filter(x => x.st === 'ok').length; if (!L.length) return '';
    if (off.length) return chip(os.length > 1 ? `Lệch ${off.length} outlet` : `Lệch ${off[0].diff > 0 ? '+' : ''}${(Math.abs(off[0].diff) < 1e8 ? num : short)(off[0].diff)}`, 'bad');
    return ok === L.length ? chip('Khớp', 'good') : ok ? chip(`Khớp ${ok}/${L.length}`, 'warn') : '<em>Chưa nhập</em>';
  };
  // Có số gộp Thẻ/CK thì trạng thái nằm ở dòng gộp
  const rows = [split && ['Thẻ', z(y.card), y.cardtrf ? '' : st('card')], split && ['Chuyển khoản', z(y.trf), y.cardtrf ? '' : st('trf')], (y.cardtrf || !split) && ['Thẻ/CK', z(y.cardtrf), y.cardtrf ? st('cardtrf') : ''], ['Tiền mặt', z(y.cash), st('cash')], ['Công nợ', z(y.debt), ''], ['Chi', z(y.exp), ''], ['Tổng', num(sum), '', 1]];
  return `<div class="kv pay">${rows.filter(Boolean).map(([a, b, c, t]) => `<div class="${t ? 'tt' : ''}"><span>${a}</span><b>${b}</b><span class="st">${c}</span></div>`).join('')}</div>`;
}
export function sheet(S, os, d) {
  const D = S.D, key = S.q.m === 'net' ? 'net' : 'dt', un = key === 'net' ? 'DT thuần' : 'DT++', V = a => inKey(a, key), T = (xs, ds) => key === 'net' ? D.sumTargetNet(xs, ds) : D.sumTarget(xs, ds), all = os.length > 1, c = ctx(S, os, 'day', d), m = ctx(S, os, 'month', d), A = c.A, W = V(A), out = all ? { name: 'Toàn hệ thống', color: '#14233a' } : D.out[os[0]];
  const head = st => `<div class="hd"><div><h1>${esc(out.name)}</h1><p>${DOWL[dow(d)]}, ${dmy(d)}</p></div><div>${st}</div></div>`;
  if (!A.n) return `<article class="sheet" style="--oc:${esc(out.color)}">${head('')}<p class="empty" style="padding:60px 0">Chưa có số liệu</p></article>`;
  const rec = !all && D.rec(os[0], d), O = !all && D.ops.get(os[0] + '|' + d), can = os.every(o => S.can('view_ops', o));
  const upto = range(m.P.from, d), M = D.agg(os, upto), md = range(m.P.from, m.P.to), left = md.filter(x => x > d).length, whole = m.whole, need = whole && left ? Math.max(0, whole - M[key]) / left : null;
  let fc = 0; for (const o of os) { const f = D.forecast(o, 'month', m.P.from, m.P.to, d, key); fc = f == null || fc == null ? null : fc + f; }
  const tot = upto.map(x => { const a = D.agg(os, [x]); return a.n === os.length ? [x, a[key]] : null; }).filter(Boolean), lo = tot.reduce((a, b) => b[1] < a[1] ? b : a, tot[0] || [d, A[key]]), hi = tot.reduce((a, b) => b[1] > a[1] ? b : a, tot[0] || [d, A[key]]);
  const items = md.map(x => { const a = x <= d ? D.agg(os, [x]) : { empty: true }, t = T(os, [x]); return { label: String(+x.slice(8)), v: a.empty ? null : a[key], target: t, dim: x !== d, color: 'var(--accent)', hl: x === d, mark: x === d || x === lo[0] || x === hi[0] ? (a.empty ? '' : short(a[key]).replace(' tr', '').replace(' tỷ', ' tỷ')) : '', tip: `${dmy(x)}\n${un}|${mk(a.empty ? null : a[key])}\nMục tiêu|${mk(t)}` }; });
  const p = c.whole ? A[key] / c.whole : null, st = all ? `${A.n}/${os.length} outlet` : ({ approved: 'Đã duyệt', entered: 'Đã nhập', draft: 'Nháp' })[rec.status];
  let h = `<article class="sheet" style="--oc:${esc(out.color)}" data-name="${all ? 'TONG_HOP' : os[0]}">${head(chip(st, all ? A.n === os.length ? 'good' : 'warn' : rec.status === 'approved' ? 'good' : 'info') + (O?.weather ? ' ' + chip(O.weather) : ''))}
  <div class="top1"><div class="hero"><span>Doanh thu ${key === 'net' ? 'thuần' : un}</span><b>${num(A[key])}</b><div class="r"><span>Mục tiêu ngày ${short(c.whole)}</span>${delta(c.prev, key, 'so với cùng thứ tuần trước')}</div></div>${ring(p, { text: pct(p), sub: 'mục tiêu' })}</div>
  <div class="strip">${[['Pax', num(A.pax)], ['Bill', num(A.bill || null)], ['Khách/Bill', dec(A.kb)], ['TA/khách', num(W.ta)], [key === 'net' ? 'DT thuần/Bill' : 'DT/Bill', num(W.perBill)], ['Đồ uống/Bill', num(W.bevBill)], ['Đồ ăn/Bill', num(W.foodBill)]].map(x => `<div><span>${x[0]}</span><b>${x[1]}</b></div>`).join('')}</div>
  <div class="two a"><div><h3>Tháng ${+d.slice(5, 7)}/${d.slice(0, 4)}</h3>${chart(w => columns(items, { w, h: 158, label: 'Doanh thu theo ngày trong tháng' }), 158)}</div>
  ${kv([['Lũy kế tháng', num(M[key]), 1], ['Mục tiêu tháng', num(whole)], ['Hoàn thành', pct(whole ? M[key] / whole : null), 1], ['Ngày còn lại', left], ['Cần đạt/ngày', num(need)], ['Dự báo cuối tháng', num(fc)], ['So với đáy tháng', pct(lo[1] ? A[key] / lo[1] : null, 0)], ['So với đỉnh tháng', pct(hi[1] ? A[key] / hi[1] : null, 0)]])}</div>`;
  if (all) h += `<div style="padding:12px 0;border-bottom:1px solid var(--line)"><h3>Outlet</h3><div class="scroll"><table><thead><tr><th class="l">Outlet</th><th>${un}</th><th>% ngày</th><th>Pax</th><th>Bill</th><th>TA</th><th>Lũy kế tháng</th><th>% tháng</th></tr></thead><tbody>${os.map(o => { const a = V(D.agg([o], [d])), t = T([o], [d]), ma = D.agg([o], upto), mt = T([o], md); return `<tr><td class="l">${esc(D.out[o].name)}</td><td>${a.n ? num(a[key]) : '–'}</td><td>${pct(a.n && t ? a[key] / t : null)}</td><td>${a.n ? num(a.pax) : '–'}</td><td>${num(a.bill || null)}</td><td>${num(a.ta)}</td><td>${num(ma[key])}</td><td>${pct(mt ? ma[key] / mt : null)}</td></tr>`; }).join('')}</tbody></table></div></div>`;
  const CA = os.map(o => [o, D.shiftRows(o, V(D.agg([o], [d])))]).filter(x => x[1].some(r => r.dt));
  if (CA.length) h += `<div class="cas"><h3>Doanh thu theo ca</h3>${CA.map(([o, rs]) => { const x = D.calc(o, d), ca = rs.reduce((s, r) => s + r.dt, 0), df = ca - x[key]; return all ? `<h4>${esc(D.out[o].name)}</h4>${caBar(rs)}<div class="casum">${rs.filter(r => r.dt).map(r => `<span>${sName(r.s)} <b>${num(r.dt)}</b> ${pct(r.dt / ca)}</span>`).join('')}</div>` : `${caBar(rs)}${caTable(rs, { un })}${Math.abs(df) > 1000 ? `<p class="nt">Tổng các ca ${df > 0 ? 'cao' : 'thấp'} hơn ${un} ngày ${num(Math.abs(df))}</p>` : ''}`; }).join('')}</div>`;
  else if (!all && D.out[os[0]].shifts?.length) h += `<div class="cas noprint"><h3>Doanh thu theo ca</h3><p class="nt">Chưa nhập số theo ca</p></div>`;
  const hc = !all && hourChart(out, [{ ...D.calc(os[0], d), data: rec.data }], 132, key); if (hc) h += `<div class="cas"><h3>Doanh thu theo giờ${hasHours(rec.data, 'hp_') ? ' khách vào' : ''}</h3>${hc}</div>`;
  const y = A.pays;
  h += `<div class="two a"><div><h3>Cơ cấu doanh thu</h3>${mixBars(W, all ? null : out, { groups: GROUPS, wines: WINES, amount: num })}</div><div><h3>Doanh thu</h3>${kv([['DT+', num(A.gross), 1], ['Giảm giá', z(A.disc)], A.foc || !A.focn ? ['FOC', z(A.foc)] : 0, ['Phụ thu', z(A.sur)], ['Phí dịch vụ trong giá', z(A.svc)], ['VAT', z(A.vat)], ['DT thuần', num(A.net), key === 'net'], ['DT++', num(A.dt), key === 'dt'], A.focn ? [`FOC (${num(A.focn)} hoá đơn huỷ)`, num(A.focv)] : 0])}
  <h3 class="payh">Thanh toán<span>Kế toán</span></h3>${pays(D, os, d, y, A.pay)}</div></div>`;
  if (!all && can && O) {
    const iss = (o, v) => v && !o.neutral && o.opts.indexOf(v) >= (o.okN || 1);
    h += `<div style="padding-top:12px"><h3>Vận hành</h3><div class="opsg">${OPS.map(o => `<div class="${iss(o, O[o.id]) ? 'iss' : ''}"><span>${o.name}</span><b>${esc(O[o.id] || '–')}</b></div>`).join('')}</div>${OPS.filter(o => O[o.id + '_d']).map(o => `<p class="nt"><b>${o.name}:</b> ${esc(O[o.id + '_d'])}</p>`).join('')}${O.note ? `<p class="nt"><b>Diễn biến:</b> ${esc(O.note)}</p>` : ''}${O.urgent ? `<p class="nt u"><b>Đề xuất khẩn:</b> ${esc(O.urgent)}${O.owner ? ` · ${esc(O.owner)}` : ''}${O.due ? ` · ${dmy(O.due)}` : ''}${O.ustatus ? ` · ${esc(O.ustatus)}` : ''}</p>` : ''}</div>`;
  }
  if (all && can) { const u = os.map(o => [o, D.ops.get(o + '|' + d)]).filter(x => x[1]?.urgent); if (u.length) h += `<div style="padding-top:12px"><h3>Đề xuất khẩn</h3>${u.map(([o, x]) => `<p class="nt u"><b>${o}:</b> ${esc(x.urgent)}</p>`).join('')}</div>`; }
  return h + '</article>';
}
// Ảnh luôn xuất theo khổ máy tính (rộng 794px), không phụ thuộc cỡ cửa sổ, để bảng không bị cắt
async function asDesktop(fn) {
  const M = [...document.styleSheets].flatMap(s => [...s.cssRules]).filter(r => r.media && /max-width/.test(r.media.mediaText)).map(r => [r.media, r.media.mediaText]), root = document.documentElement, y = scrollY, cover = document.createElement('div');
  cover.className = 'shotcover'; cover.textContent = 'Đang tạo ảnh…'; document.body.append(cover);
  try { for (const [m] of M) m.mediaText = 'not all'; root.classList.add('shot'); paint(); await document.fonts.ready; await fn(); }
  finally { for (const [m, t] of M) m.mediaText = t; root.classList.remove('shot'); paint(); scrollTo(0, y); cover.remove(); }
}
export default function (el, S) {
  const os = S.sel(), d = S.q.d, suf = S.q.m === 'net' ? '_DT_thuan' : '', all = os.length > 1, r = !all && S.D.rec(os[0], d), ok = r && S.D.counted(r), k = ok && S.can('view_draft', os[0]) && S.D.check(os[0], d);
  el.innerHTML = `<div class="tools noprint" style="justify-content:flex-end;margin-bottom:14px">${k ? [...k.err.map(x => chip(x, 'bad')), ...k.warn.map(x => chip(x, 'warn'))].join('') : ''}${ok && r.status === 'entered' && S.can('approve', os[0]) ? '<button class="btn" data-ap="approved">Duyệt</button>' : ''}${ok && r.status === 'approved' && S.can('approve', os[0]) ? '<button class="btn" data-ap="entered">Mở khoá</button>' : ''}${!all && S.can('edit', os[0]) && r?.status !== 'approved' ? `<a class="btn" href="${S.link('entry', { tab: 'form' })}">Nhập / sửa</a>` : ''}${S.can('export') ? '<button class="btn" data-png>Ảnh PNG</button><button class="btn primary" data-pdf>In / PDF</button>' : ''}</div>` + sheet(S, os, d) + (all ? os.map(o => sheet(S, [o], d)).join('') : '');
  const on = (q, f) => { const b = $(q, el); if (b) b.onclick = () => busy(b, () => f(b)); };
  on('[data-ap]', async b => { await S.api.setStatus(os[0], [d], b.dataset.ap); toast(b.dataset.ap === 'approved' ? 'Đã duyệt' : 'Đã mở khoá'); await S.refresh(); });
  const fit = () => { for (const s of $$('.sheet', el)) s.style.setProperty('--pz', innerWidth > 820 ? Math.min(1, 1015 / (s.scrollHeight - 60) * (734 / 726)).toFixed(3) : s.dataset.name === 'TONG_HOP' ? .74 : hasHours(S.D.rec(s.dataset.name, d)?.data || {}) ? .66 : .86); }; onbeforeprint = fit;
  on('[data-pdf]', () => { const t = document.title; document.title = `Bao_cao_ngay_${all ? 'TONG_HOP' : os[0]}_${d}${suf}`; print(); document.title = t; });
  on('[data-png]', async () => { if (!$('.sheet[data-name]', el)) throw new Error('Chưa có số liệu'); await lib('vendor/html-to-image.js'); await asDesktop(async () => { for (const s of $$('.sheet[data-name]', el)) { const b = await window.htmlToImage.toBlob(s, { pixelRatio: 2, backgroundColor: '#fff', style: { margin: '0', border: '0' } }); download(b, `Bao_cao_ngay_${s.dataset.name}_${d}${suf}.png`); } }); });
}
