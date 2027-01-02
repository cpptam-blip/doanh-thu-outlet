// Món bán của một kỳ: Top 10 món, Doanh thu theo nhóm món (Tổng quan) và danh sách món mở từ bảng Nhóm hàng (Phân tích)
import { GROUPS, WINES, range } from '../calc.js';
import { fieldOf } from '../cukcuk.js';
import { esc, num, pct } from '../fmt.js';
import { chip, $, $$ } from '../ui.js';

let by = 'qty'; // cách xếp hạng đang chọn
// "Corona/ Bia Corona" → "Corona"; "Rượu Pha Chế/ AB X" và "Rượu X/ Rượu mạnh" → phần tên riêng
const GEN = /^(rượu pha chế|rượu mạnh|rượu mùi|đồ uống không cồn)$/i;
export const shortName = s => { const [a, b] = s.split('/').map(x => x.trim()); return a && !(b && GEN.test(a)) ? a : b || a; };
const load = (S, os, a, z) => (S.itemCache ||= {})[[os, a, z].join('|')] ||= S.api.itemSum(os, a, z).catch(e => { S.itemCache = {}; throw e; });
// Outlet nào còn ngày chưa có file theo món thì ghi rõ
const cover = (S, os, a, z, R) => { const L = os.map(o => [o, R.days[o] || 0, range(a, z).filter(d => S.D.calc(o, d)).length]).filter(x => x[1] < x[2]); return L.length ? `<div class="tools">${L.map(([o, n, t]) => chip(os.length > 1 ? `${o}: ${n}/${t} ngày` : `Chi tiết món: ${n}/${t} ngày`, 'warn')).join('')}</div>` : ''; };
// Đang xem DT thuần thì doanh thu từng món quy theo tỷ lệ của nhóm món đó ở outlet đó
export const grouped = (S, L, os, a, z) => { const net = S.q.m === 'net', G = net && Object.fromEntries(os.map(o => [o, S.D.agg([o], range(a, z), { est: false })])), k = (o, f) => { const x = G[o]; return x.g[f] > 0 ? x.nv.g[f] / x.g[f] : x.gross ? x.nv.gross / x.gross : 0; }, im = Object.fromEntries(S.raw.itemMap.map(m => [m.o + '|' + m.key, m.field])); return L.map(i => ({ ...i, f: fieldOf(im, i.o, i) })).filter(i => i.f !== '-').map(i => net ? { ...i, amt: i.amt * k(i.o, i.f) } : i); };
const rowsOf = (S, R, os, a, z) => grouped(S, R.items.map(([o, code, name, unit, qty, amt, disc, group]) => ({ o, code, name, unit, qty, amt, disc, group })), os, a, z);

export async function fillTop(box, S, os, a, z) {
  const R = await load(S, os, a, z); if (!box.isConnected) return;
  // Món tặng và nhóm Khác (khăn lạnh, phụ thu) không xếp hạng
  const L = rowsOf(S, R, os, a, z).filter(i => i.amt > 0 && i.f !== 'other'), many = os.length > 1;
  const draw = () => {
    const X = [...L].sort((p, q) => q[by] - p[by] || q.amt - p.amt).slice(0, 10), mx = X[0]?.[by] || 1;
    box.innerHTML = X.length ? `<div class="tools topt"><div class="seg" role="group" aria-label="Xếp theo">${[['qty', 'Số lượng'], ['amt', S.q.m === 'net' ? 'DT thuần' : 'Doanh thu']].map(([k, t]) => `<button type="button" data-by="${k}" aria-pressed="${by === k}">${t}</button>`).join('')}</div>${cover(S, os, a, z, R)}</div>
    <ol class="top10">${X.map((i, k) => `<li><b>${k + 1}</b><div><div class="n"><span>${many ? `<i style="background:${esc(S.D.out[i.o].color)}"></i>` : ''}${esc(shortName(i.name))}</span>${many ? `<small>${esc(i.o)}</small>` : ''}</div><div class="meter"><i style="width:${i[by] / mx * 100}%${many ? ';background:' + esc(S.D.out[i.o].color) : ''}"></i></div></div><span>${num(i.qty)} <small>${esc(i.unit.toLowerCase())}</small></span><span>${num(i.amt)}</span></li>`).join('')}</ol>` : '<p class="empty">Chưa có chi tiết món</p>';
    for (const b of $$('[data-by]', box)) b.onclick = () => { by = b.dataset.by; draw(); $(`[data-by="${by}"]`, box).focus(); };
  };
  draw();
}
const inGroup = (L, g) => L.filter(i => i.f === g && (i.amt || i.qty)).sort((p, q) => q.amt - p.amt);
const wines = (A, g) => { const w = g === 'wine' ? WINES.filter(x => A.g[x.id] > 0) : []; return w.length ? `<p class="muted">${w.map(x => `${x.name} ${num(A.g[x.id])}`).join(' · ')}</p>` : ''; };
const list = (S, xs, many) => `<div class="scroll"><table><thead><tr>${many ? '<th class="l">Outlet</th>' : ''}<th class="l">Tên món</th><th class="l">ĐVT</th><th>SL</th><th>${S.q.m === 'net' ? 'DT thuần' : 'Doanh thu'}</th></tr></thead><tbody>${xs.map(i => `<tr>${many ? `<td class="l">${esc(i.o)}</td>` : ''}<td class="l wrap">${esc(shortName(i.name))}</td><td class="l">${esc(i.unit)}</td><td>${num(i.qty)}</td><td>${num(i.amt)}</td></tr>`).join('')}</tbody></table></div>`;
// Tổng nhóm lấy từ số liệu ngày (đủ mọi ngày); mở từng nhóm để xem các món
export async function fillGroups(box, S, os, a, z, A) {
  const T = A.gross, many = os.length > 1, gs = GROUPS.map(g => ({ ...g, v: A.g[g.id] || 0 })).filter(g => g.v > 0).sort((p, q) => q.v - p.v); if (!gs.length) { box.innerHTML = '<p class="empty">Chưa có số liệu</p>'; return; }
  const draw = (L, note = '') => {
    box.innerHTML = `${note ? `<div class="tools topt">${note}</div>` : ''}<div class="grp">${gs.map(g => {
      const xs = inGroup(L, g.id), line = `<span>${esc(g.name).replace('/', '/<wbr>')}</span><span>${xs.length ? xs.length + ' món' : ''}</span><b>${num(g.v)}</b><span>${pct(g.v / T)}</span><u style="width:${g.v / gs[0].v * 100}%"></u>`;
      return xs.length ? `<details><summary>${line}</summary>${wines(A, g.id)}${list(S, xs, many)}</details>` : `<div class="g0">${line}</div>`;
    }).join('')}</div>`;
  };
  draw([]); const R = await load(S, os, a, z); if (box.isConnected) draw(rowsOf(S, R, os, a, z), cover(S, os, a, z, R));
}
// Bảng có các dòng nhóm hàng (ô tên mang data-grp): bấm vào dòng thì hiện các món của nhóm ngay bên dưới
export async function openRows(box, S, os, a, z, A) {
  const names = $$('[data-grp]', box); if (!names.length) return; const note = $('[data-cover]', box); let R;
  try { R = await load(S, os, a, z); } catch (e) { if (box.isConnected && note) note.innerHTML = chip('Chưa tải được chi tiết món', 'warn'); return; } if (!box.isConnected) return;
  const L = rowsOf(S, R, os, a, z); if (note) note.innerHTML = cover(S, os, a, z, R);
  for (const e of names) {
    const xs = inGroup(L, e.dataset.grp), tr = e.closest('tr'); if (!xs.length) continue;
    e.innerHTML = `<button type="button" class="gb" aria-expanded="false">${e.innerHTML}<small>${xs.length} món</small></button>`; const b = $('button', e); tr.classList.add('go');
    tr.onclick = () => {
      const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); tr.classList.toggle('on', on); if (!on) return tr.nextElementSibling.remove();
      const d = document.createElement('tr'); d.className = 'gd'; /* bảng ngoài cuộn ngang trên điện thoại thì danh sách món vẫn vừa màn hình */ d.style.setProperty('--gw', tr.closest('.scroll').clientWidth + 'px'); d.innerHTML = `<td colspan="${tr.cells.length}"><div>${wines(A, e.dataset.grp)}${list(S, xs, os.length > 1)}</div></td>`; tr.after(d);
    };
  }
}
