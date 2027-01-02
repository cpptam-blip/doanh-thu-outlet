// Nhóm món theo giờ khách vào: khách đến giờ nào thường gọi gì. Chỉ có ở ngày import bằng file chi tiết theo hoá đơn và mặt hàng
import { GROUPS, range } from '../calc.js';
import { esc, num, pct, short } from '../fmt.js';
import { card, chip, $, $$ } from '../ui.js';
import { grouped, shortName } from './items.js';

let by = 'qty', at = null; // cách xem và giờ đang chọn
const ord = h => (h + 17) % 24, TOP = 20; // ngày CukCuk chạy từ 7h sáng
export async function fillHours(box, S, os, a, z) {
  const T = 'Nhóm món theo giờ khách vào', k = [os, a, z].join('|'), wait = t => { box.innerHTML = card(T, `<p class="empty">${t}</p>`); }; wait('…'); let R;
  try { R = await ((S.itemCache ||= {})['h' + k] ||= S.api.itemHours(os, a, z)); } catch (e) { S.itemCache = {}; if (box.isConnected) wait(esc(e.message)); return; } if (!box.isConnected) return;
  const L = grouped(S, R.items.map(([o, code, name, unit, group, h, qty, amt]) => ({ o, code, name, unit, group, h: +h, qty, amt })), os, a, z).filter(i => (i.qty || i.amt) && GROUPS.some(g => g.id === i.f)), many = os.length > 1, net = S.q.m === 'net';
  if (!L.length) return wait('Kỳ này chưa có số theo giờ. Ngày nào import bằng file Chi tiết doanh thu theo hoá đơn và mặt hàng thì sẽ có.');
  const days = os.map(o => [o, R.days[o] || 0, range(a, z).filter(d => S.D.calc(o, d)).length]).filter(x => x[1] < x[2]), note = days.map(([o, n, t]) => chip(many ? `${o}: ${n}/${t} ngày` : `Có giờ: ${n}/${t} ngày`, 'warn')).join('');
  const H0 = [...new Set(L.map(i => ord(i.h)))], H = range24(Math.min(...H0), Math.max(...H0)), add = (m, i) => { const c = m.c[i.h] ||= { qty: 0, amt: 0 }; for (const k of ['qty', 'amt']) { c[k] += i[k]; m[k] += i[k]; } return m; }, mk = x => ({ ...x, c: {}, qty: 0, amt: 0 });
  const G = new Map(), all = mk({}); for (const i of L) { add(all, i); const g = G.get(i.f) || G.set(i.f, mk({ id: i.f, name: GROUPS.find(x => x.id === i.f)?.name || i.f, it: new Map() })).get(i.f); add(g, i); const q = [i.o, i.code || i.name, i.unit].join('|'); add(g.it.get(q) || g.it.set(q, mk({ o: i.o, name: shortName(i.name), unit: i.unit, f: i.f })).get(q), i); }
  const gs = [...G.values()].sort((p, q) => q.amt - p.amt), open = new Set(), full = new Set(); const food = h => (all.c[h]?.amt || 0) - (G.get('other')?.c[h]?.amt || 0); if (!H.includes(at)) at = H.reduce((m, h) => food(h) > food(m) ? h : m, H[0]); // giờ bán nhiều nhất, không kể vé và phụ thu
  const key = () => by === 'share' ? 'amt' : by, val = (m, h) => { const c = m.c[h]; return !c ? 0 : by === 'share' ? all.c[h].amt ? c.amt / all.c[h].amt : 0 : c[by]; }, fm = v => by === 'share' ? pct(v, v < .01 ? 1 : 0) : by === 'qty' ? num(v) : short(v), tot = m => by === 'share' ? all.amt ? m.amt / all.amt : 0 : m[by], DT = net ? 'DT thuần' : 'Doanh thu';
  const cells = (m, mx) => H.map(h => { const v = val(m, h), c = m.c[h]; return v ? `<td class="${h === at ? 'cur' : ''}" style="background:color-mix(in srgb,var(--accent) ${Math.round(4 + 38 * Math.min(1, v / mx))}%,var(--panel))" data-t="${esc(`${m.name}, khách vào ${h}h\nSố lượng|${num(c.qty)}\n${DT}|${num(c.amt)}\nTrong giờ này|${pct(all.c[h].amt ? c.amt / all.c[h].amt : 0)}`)}">${fm(v)}</td>` : '<td class="muted">–</td>'; }).join('');
  const peak = m => Math.max(...H.map(h => val(m, h)), 1e-9);
  const draw = focus => {
    const top = gs.filter(g => g.id !== 'other').flatMap(g => [...g.it.values()]).filter(i => i.c[at]?.amt > 0).sort((p, q) => q.c[at][key()] - p.c[at][key()] || q.c[at].amt - p.c[at].amt).slice(0, 10), m1 = top[0]?.c[at][key()] || 1, gm = by === 'share' ? Math.max(...gs.map(peak)) : 0, left = $('.hmx', box)?.scrollLeft;
    box.innerHTML = `<div class="grid"><div>${card(T, `<div class="scroll hmx"><table class="heat hm"><thead><tr><th class="l">Nhóm</th>${H.map(h => `<th><button type="button" data-h="${h}" aria-pressed="${h === at}">${h}h</button></th>`).join('')}<th>${by === 'share' ? 'Cả kỳ' : 'Tổng'}</th></tr></thead><tbody>${gs.map(g => { const xs = open.has(g.id) ? [...g.it.values()].sort((p, q) => q[key()] - p[key()]) : [], sh = full.has(g.id) ? xs : xs.slice(0, TOP);
      return `<tr class="${xs.length ? 'on' : ''}"><td class="l"><button type="button" class="gb" data-g="${g.id}" aria-expanded="${open.has(g.id)}">${esc(g.name)}</button></td>${cells(g, gm || peak(g))}<td>${fm(tot(g))}</td></tr>${sh.map(i => `<tr class="it"><td class="l">${esc(i.name)}${many ? ` <small>${esc(i.o)}</small>` : ''}</td>${cells(i, peak(i))}<td>${fm(tot(i))}</td></tr>`).join('')}${xs.length > sh.length ? `<tr class="it"><td class="l" colspan="${H.length + 2}"><button type="button" class="btn tiny" data-all="${g.id}">Xem đủ ${xs.length} món</button></td></tr>` : ''}`; }).join('')}</tbody></table></div>`, { tools: `${note}<div class="seg" role="group" aria-label="Xem theo">${[['qty', 'Số lượng'], ['amt', DT], ['share', 'Tỷ trọng']].map(([q, t]) => `<button type="button" data-v="${q}" aria-pressed="${by === q}">${t}</button>`).join('')}</div>` })}</div>
    <div>${card('Khách vào lúc ' + at + 'h gọi nhiều nhất', top.length ? `<ol class="top10">${top.map((i, n) => `<li><b>${n + 1}</b><div><div class="n"><span>${many ? `<i style="background:${esc(S.D.out[i.o].color)}"></i>` : ''}${esc(i.name)}</span><small>${esc(G.get(i.f).name)}${many ? ', ' + esc(i.o) : ''}</small></div><div class="meter"><i style="width:${i.c[at][key()] / m1 * 100}%"></i></div></div><span>${num(i.c[at].qty)} <small>${esc(i.unit.toLowerCase())}</small></span><span>${num(i.c[at].amt)}</span></li>`).join('')}</ol>` : '<p class="empty">Giờ này chưa có món nào</p>', { tools: `<label class="hsel">Giờ khách vào<select data-sel>${H.map(h => `<option value="${h}" ${h === at ? 'selected' : ''}>${h}h – ${(h + 1) % 24}h</option>`).join('')}</select></label>` })}</div></div>`;
    const sc = $('.hmx', box); if (left == null) { const e = $(`[data-h="${at}"]`, box); sc.scrollLeft = Math.max(0, e.closest('th').offsetLeft - sc.clientWidth / 2); } else sc.scrollLeft = left;
    const on = (q, f) => { for (const b of $$(`[data-${q}]`, box)) b.onclick = () => { f(b.dataset[q]); draw(`[data-${q}="${b.dataset[q]}"]`); }; };
    on('v', v => { by = v; }); on('h', h => { at = +h; }); on('g', g => { open.has(g) ? open.delete(g) : open.add(g); }); on('all', g => full.add(g)); $('[data-sel]', box).onchange = e => { at = +e.target.value; draw('[data-sel]'); };
    if (focus) $(focus, box)?.focus({ preventScroll: true });
  };
  draw();
}
const range24 = (a, z) => Array.from({ length: z - a + 1 }, (_, i) => (i + a + 7) % 24);
