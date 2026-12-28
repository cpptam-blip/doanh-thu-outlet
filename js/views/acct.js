// Kế toán nhập số thực thu từng ngày, app so ngay với CukCuk
import { ACCT, period, range, reconcile, dow, todayVN, gross } from '../calc.js';
import { esc, num, dm, dmy, DOW } from '../fmt.js';
import { $, $$, card, chip, toast, busy, bindMoney, parseMoney } from '../ui.js';
const ST = { ok: ['Khớp', 'good'], off: ['Lệch', 'bad'], part: ['Chưa đủ', 'warn'], wait: ['Chờ số CukCuk', 'info'], none: ['Chưa nhập', ''] };
export default function (el, S, [o]) {
  if (!S.can('acct', o)) { el.innerHTML = '<div class="card"><p class="empty">Outlet này chỉ được xem</p></div>'; return; }
  const D = S.D, P = period('month', S.q.d), T = todayVN(), ds = range(P.from, P.to < T ? P.to : T).reverse();
  const cuk = d => { const r = D.rec(o, d); return r && gross(r.data.g) > 0 ? r.data : null; }, old = d => D.acct.get(o + '|' + d) || {}, show = v => typeof v === 'number' ? v.toLocaleString('vi-VN') : '';
  el.innerHTML = ds.length ? card(D.out[o].name, `<div class="acct"><div class="ah"><span>Ngày</span>${ACCT.map(([, l]) => `<span>${l}</span>`).join('')}<span>Trạng thái</span></div>${ds.map(d => `<div class="ar" data-d="${d}"><a href="${S.link('daily', { o, d })}"><b>${dm(d)}</b> ${DOW[dow(d)]}</a>${ACCT.map(([k, l]) => `<label><span>${l}</span><input name="${k}" value="${show(old(d)[k])}" class="cell" data-money inputmode="numeric" autocomplete="off" aria-label="${esc(l + ' ngày ' + dmy(d))}"><small></small></label>`).join('')}<div class="as"></div></div>`).join('')}</div>`, { tools: '<span data-sum></span><button class="btn primary" data-save disabled>Lưu</button>' }) : '<div class="card"><p class="empty">Chưa đến tháng này</p></div>';
  if (!ds.length) return;
  const rows = $$('.ar', el).map(e => ({ e, d: e.dataset.d, i: Object.fromEntries(ACCT.map(([k]) => [k, $(`[name=${k}]`, e)])) }));
  const read = r => Object.fromEntries(ACCT.map(([k]) => [k, parseMoney(r.i[k].value)])), changed = r => { const v = read(r), p = old(r.d); return ACCT.some(([k]) => v[k] !== (p[k] ?? null)); };
  const draw = r => {
    const v = read(r), p = cuk(r.d), x = reconcile(p, v), s = ST[x.st];
    for (const [k] of ACCT) { const q = x.r[k], t = r.i[k].nextElementSibling, on = p && v[k] != null && q.st; t.textContent = on === 'ok' ? 'Khớp' : on === 'off' ? `CukCuk${q === x.r.cardtrf ? ' thẻ + CK' : ''} ${num(q.cuk)}` : ''; t.className = on === 'ok' ? 'up' : on === 'off' ? 'down' : ''; }
    $('.as', r.e).innerHTML = p || x.st !== 'none' ? chip(...s) : '<span class="muted">Chưa có số CukCuk</span>'; return x.st;
  };
  const sum = () => { const c = rows.map(r => r.st), k = t => c.filter(x => x === t).length, n = rows.filter(changed).length; S.dirty = n > 0; $('[data-save]', el).disabled = !n; $('[data-save]', el).textContent = n ? `Lưu ${n} ngày` : 'Lưu'; $('[data-sum]', el).innerHTML = [k('ok') && chip(`Khớp ${k('ok')} ngày`, 'good'), k('off') && chip(`Lệch ${k('off')} ngày`, 'bad')].filter(Boolean).join(' '); };
  for (const r of rows) { r.st = draw(r); bindMoney(r.e, () => { r.st = draw(r); sum(); }); } sum();
  $('[data-save]', el).onclick = e => busy(e.target, async () => {
    const L = rows.filter(changed).map(r => ({ o, d: r.d, ...read(r) })), bad = L.find(x => ACCT.some(([k]) => Number.isNaN(x[k]) || x[k] < 0)); if (bad) throw new Error(`Ngày ${dmy(bad.d)} có ô chưa đúng`);
    await S.api.upsert('rev_acct', L); S.dirty = false; toast(`Đã lưu ${L.length} ngày`); await S.refresh();
  });
}
