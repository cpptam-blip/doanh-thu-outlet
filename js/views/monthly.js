// Export báo cáo tháng: xem trước bộ slide, sửa phần tư vấn, tải PowerPoint, PDF hoặc ảnh
import { deck } from '../deck.js';
import { shot, pdf, zip } from '../shot.js';
import { pptx } from '../pptx.js';
import { period } from '../calc.js';
import { esc } from '../fmt.js';
import { $, $$, busy, dialog, download, toast, chip } from '../ui.js';

const key = (o, ym) => `rev-deck|${o}|${ym}`, saved = (o, ym) => { try { return JSON.parse(localStorage.getItem(key(o, ym))) || {}; } catch { return {}; } };
const FRAME = `:host{display:grid;gap:22px;justify-content:center}.fr{display:grid;gap:8px;justify-items:end}.vp{overflow:hidden;border-radius:10px;box-shadow:0 2px 14px #0a182a2e;width:var(--w);height:calc(var(--w)*.5625)}.vp>.s{transform:scale(var(--k));transform-origin:0 0}.fr>button{font:500 14px/1 'Be Vietnam Pro',system-ui,sans-serif;min-height:38px;padding:0 13px;border-radius:8px;border:1px solid var(--bd);background:var(--bt);color:var(--fg);cursor:pointer}.fr>button:disabled{opacity:.5}.fr>button:focus-visible{outline:2px solid var(--fg);outline-offset:2px}`;
// Chữ dài hơn khung (tên món dài, câu tư vấn tự sửa) thì thu nhỏ vừa đủ; đo lúc chưa thu theo màn hình
function fit(s) {
  const T = s.getBoundingClientRect().top, y = e => e.getBoundingClientRect().bottom - T, h = $('h2', s);
  if (h) for (let z = parseFloat(getComputedStyle(h).fontSize); z > 30 && h.scrollHeight > 118; z -= 2) h.style.fontSize = z - 2 + 'px';
  for (const a of $$('article', s)) for (let z = 20; z > 13 && a.scrollHeight > a.clientHeight + 1; z -= .5) for (const p of $$('p', a)) p.style.fontSize = z + 'px';
  for (const a of $$('.tri>div,.q4>div', s)) for (let z = 23; z > 14 && a.scrollHeight > a.clientHeight + 1; z--) for (const p of $$('p', a)) p.style.fontSize = z + 'px';
  const b = $('.bd', s); if (!b || $('.rc', b)) return; const low = () => Math.max(...$$('.bd>*,.op>div>*,.mx>div>*,.tl>div>*,.wf>div>*', s).map(y));
  for (let z = 23; z > 15 && low() > 832; z--) for (const p of $$('.say,.so p,.mu', b)) p.style.fontSize = z + 'px';
}
export async function open(S, os, d) {
  const ym = d.slice(0, 7), P = period('month', d), im = Object.fromEntries(S.raw.itemMap.map(m => [m.o + '|' + m.key, m.field])), R = {}, tn = `${+ym.slice(5)}/${ym.slice(0, 4)}`;
  let o = os[0], K = null, root = null, run = 0;
  const box = document.createElement('dialog'); box.className = 'mon'; box.setAttribute('aria-label', 'Báo cáo tháng ' + tn);
  box.innerHTML = `<div class="monb"><h2>Báo cáo tháng ${tn}</h2>${os.length > 1 ? `<div class="seg" role="group" aria-label="Outlet">${os.map(x => `<button type="button" data-o="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}<div class="tools"><span data-note></span><button class="btn" data-ed>Sửa tư vấn</button><button class="btn" data-zip>Tải ảnh</button><button class="btn" data-ppt>Tải PowerPoint</button><button class="btn primary" data-pdf>Tải PDF</button></div><button class="btn" data-x>Đóng</button></div><div class="monc" tabindex="-1"></div>`;
  document.body.append(box); const main = $('.monc', box), acts = $$('[data-ed],[data-zip],[data-ppt],[data-pdf]', box), file = () => `Bao_cao_thang_${ym}_${o}`;
  const size = () => { if (!root) return; const w = Math.min(1180, main.clientWidth - parseFloat(getComputedStyle(main).paddingLeft) * 2); root.host.style.setProperty('--w', w + 'px'); root.host.style.setProperty('--k', w / 1600); };
  const tip = $('#toast'), off = () => { document.body.append(tip); removeEventListener('resize', size); removeEventListener('hashchange', shut); box.remove(); document.documentElement.style.overflow = ''; }, shut = () => box.close();
  box.append(tip); /* thông báo phải nằm trong hộp thoại mới hiện lên trên */ box.onclose = off; addEventListener('resize', size); addEventListener('hashchange', shut); document.documentElement.style.overflow = 'hidden';
  const secs = () => $$('.s', root), lock = v => { for (const b of [...acts, ...$$('[data-o]', box)]) b.disabled = v; };
  const load = async () => {
    const me = ++run, at = main.scrollTop; for (const b of $$('[data-o]', box)) b.setAttribute('aria-pressed', b.dataset.o === o); for (const b of acts) b.disabled = true; $('[data-note]', box).innerHTML = '';
    if (!K) main.innerHTML = '<div class="spin" role="status" aria-label="Đang tạo báo cáo"></div>';
    try {
      const x = o, rows = await (R[x] ||= S.api.items([x], P.from, P.to).catch(e => { delete R[x]; throw e; })); await Promise.all([document.fonts.load('400 20px BC', 'Báo cáo'), document.fonts.load('700 20px BC', 'Báo cáo')]); if (me !== run || !box.isConnected) return;
      K = deck(S.D, x, ym, rows, im, { ed: saved(x, ym), viewOps: S.can('view_ops', x) });
      const host = document.createElement('div'); main.replaceChildren(host); root = host.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${K.css}${FRAME}</style>${K.html.map((h, i) => `<div class="fr"><div class="vp">${h}</div><button type="button" data-i="${i}" aria-label="Tải ảnh slide ${i + 1}">Tải ảnh này</button></div>`).join('')}`;
      const cs = getComputedStyle(box); for (const [a, b] of [['--bd', '--edge'], ['--bt', '--panel'], ['--fg', '--ink']]) host.style.setProperty(a, cs.getPropertyValue(b));
      host.style.setProperty('--w', '1600px'); host.style.setProperty('--k', 1); secs().forEach(fit); size(); main.scrollTop = at;
      if (K.items < K.days) $('[data-note]', box).innerHTML = chip(`Chi tiết món: ${K.items}/${K.days} ngày`, 'warn');
      for (const b of $$('[data-i]', root)) b.onclick = () => busy(b, async () => download(await shot(secs()[b.dataset.i], K.css), `${file()}_${String(+b.dataset.i + 1).padStart(2, '0')}.png`));
      for (const b of acts) b.disabled = false;
    } catch (e) { if (me !== run) return; console.error(e); K = root = null; main.innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
  };
  const all = async (b, type) => { const t = b.textContent, r = [], L = secs(), css = K.css; lock(true); try { for (const [i, s] of L.entries()) { b.textContent = `Đang tạo ${i + 1}/${L.length}`; r.push(await shot(s, css, type)); if (!box.isConnected) return null; } return r; } finally { b.textContent = t; lock(false); } };
  const on = (q, f) => { const b = $(q, box); b.onclick = () => busy(b, () => f(b)); };
  on('[data-pdf]', async b => { const f = file(), n = K.name, r = await all(b, 'image/jpeg'); if (r) { download(await pdf(r, `${n} - Báo cáo tháng ${tn}`), f + '.pdf'); toast('Đã tạo PDF'); } });
  on('[data-ppt]', async b => { const f = file(), n = K.name, t = b.textContent, L = secs(), css = K.css; lock(true); try { const r = await pptx(L, css, `${n} - Báo cáo tháng ${tn}`, (i, m) => { b.textContent = `Đang tạo ${i + 1}/${m}`; return box.isConnected; }); if (r) { download(r, f + '.pptx'); toast('Đã tạo PowerPoint'); } } finally { b.textContent = t; lock(false); } });
  on('[data-zip]', async b => { const f = file(), r = await all(b, 'image/png'); if (r) { download(await zip(r.map((x, i) => [`${f}_${String(i + 1).padStart(2, '0')}.png`, x])), f + '_anh.zip'); toast('Đã tạo ảnh'); } });
  on('[data-ed]', async () => {
    const v = await dialog('Sửa tư vấn', `<div class="advs">${K.rec.map((r, i) => `<fieldset class="adv"><label class="on"><input type="checkbox" name="on${i}" ${r.off ? '' : 'checked'}>Đưa việc này vào báo cáo</label><input name="t${i}" maxlength="34" value="${esc(r.my_t)}" placeholder="${esc(r.t)}" aria-label="Tên việc"><textarea name="b${i}" rows="3" maxlength="260" placeholder="${esc(r.b)}" aria-label="Vì sao cần làm">${esc(r.my_b)}</textarea><textarea name="a${i}" rows="3" maxlength="260" placeholder="${esc(r.a)}" aria-label="Làm thế nào">${esc(r.my_a)}</textarea></fieldset>`).join('')}</div>`, { ok: 'Lưu' });
    if (!v) return; const e = {};
    K.rec.forEach((r, i) => { const q = {}; for (const k of ['t', 'b', 'a']) { const s = v[k + i].replace(/\s+/g, ' ').trim(); if (s && s !== r[k]) { q[k] = s; q[k + '0'] = r[k]; } } if (!v['on' + i]) q.off = 1; if (Object.keys(q).length) e[r.id] = q; });
    try { Object.keys(e).length ? localStorage.setItem(key(o, ym), JSON.stringify(e)) : localStorage.removeItem(key(o, ym)); } catch { throw new Error('Trình duyệt đang chặn lưu, chưa sửa được tư vấn.'); }
    await load(); toast('Đã sửa tư vấn');
  });
  for (const b of $$('[data-o]', box)) b.onclick = () => { o = b.dataset.o; K = null; root = null; main.scrollTop = 0; load(); };
  $('[data-x]', box).onclick = shut; box.showModal(); await load();
}
