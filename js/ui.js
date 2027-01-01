import { esc } from './fmt.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
let draws = [];
const cid = () => 'c' + Math.random().toString(36).slice(2, 9);
export const resetCharts = () => { draws = []; };
// Biểu đồ được vẽ sau khi biết bề rộng khung
export function chart(fn, h = 240) { const id = cid(); draws.push([id, fn]); return `<div class="chart" id="${id}" style="min-height:${h}px"></div>`; }
export function paint() { for (const [id, fn] of draws) { const e = document.getElementById(id); if (e && e.clientWidth) e.innerHTML = fn(Math.max(240, Math.floor(e.clientWidth))); } }
export function card(title, body, { cls = '', tools = '', table = '', legend = '' } = {}) {
  return `<section class="card ${cls}"><header><h2>${esc(title)}</h2><div class="tools">${tools}${table ? '<button class="btn tiny" data-tbl aria-pressed="false">Bảng</button>' : ''}</div></header>${legend}<div class="viz">${body}</div>${table ? `<div class="tbl" hidden>${table}</div>` : ''}</section>`;
}
export const legend = xs => `<div class="legend">${xs.map(x => `<span><i class="${x.cls || ''}" style="${x.color ? 'background:' + x.color : ''}"></i>${esc(x.name)}</span>`).join('')}</div>`;
export const table = (head, rows, { foot, left = 1 } = {}) => `<div class="scroll"><table><thead><tr>${head.map((h, i) => `<th class="${i < left ? 'l' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${i < left ? 'l' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody>${foot ? `<tfoot><tr>${foot.map((c, i) => `<td class="${i < left ? 'l' : ''}">${c}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
export const chip = (t, c = '') => `<span class="chip ${c}">${esc(t)}</span>`;
export function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = ''; }, bad ? 7000 : 3500); }
export async function busy(btn, fn) { if (btn?.disabled) return; if (btn) btn.disabled = true; try { return await fn(); } catch (e) { console.error(e); toast(e.message || 'Có lỗi xảy ra', true); } finally { if (btn) btn.disabled = false; } }
export function dialog(title, body, { ok = 'Lưu', cancel = 'Huỷ', danger } = {}) {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><div class="dbody">${body}</div><footer><button type="button" class="btn" data-x>${esc(cancel)}</button><button class="btn ${danger ? 'danger' : 'primary'}" value="ok">${esc(ok)}</button></footer></form>`;
    document.body.append(d); const form = $('form', d); $('[data-x]', d).onclick = () => d.close();
    d.onclose = () => { const r = d.returnValue === 'ok' ? Object.fromEntries(new FormData(form)) : null; if (r) for (const c of $$('input[type=checkbox]', form)) if (c.name) r[c.name] = c.checked; d.remove(); res(r); };
    d.showModal(); bindMoney(d);
  });
}
// Ô tiền: tự thêm dấu chấm, nhận phép cộng trừ bắt đầu bằng "="
export function parseMoney(s) {
  s = String(s ?? '').trim(); if (!s) return null;
  if (s[0] === '=') { const e = s.slice(1).replace(/[.\s]/g, ''); if (!/^\d+([+-]\d+)*$/.test(e)) return NaN; return (e.match(/[+-]?\d+/g) || []).reduce((a, x) => a + Number(x), 0); }
  const c = s.replace(/[.\s₫]/g, ''); return /^\d+$/.test(c) ? Number(c) : NaN;
}
export const money = v => v == null || v === 0 ? '' : Math.round(v).toLocaleString('vi-VN');
export function bindMoney(root, onChange) {
  for (const i of $$('input[data-money]', root)) {
    i.addEventListener('input', () => { if (i.value.trim()[0] !== '=') { const v = parseMoney(i.value); if (v !== null && !isNaN(v)) { const end = i.value.length - i.selectionEnd; i.value = v.toLocaleString('vi-VN'); const p = Math.max(0, i.value.length - end); i.setSelectionRange(p, p); } } mark(i); onChange?.(); });
    i.addEventListener('blur', () => { const v = parseMoney(i.value); if (v !== null && !isNaN(v)) i.value = v.toLocaleString('vi-VN'); mark(i); onChange?.(); });
    i.addEventListener('paste', e => { const t = e.clipboardData.getData('text'); if (!t.includes('\t')) return; e.preventDefault(); const xs = $$('input[data-money]', root), k = xs.indexOf(i); t.split(/\r?\n/)[0].split('\t').forEach((c, j) => { const q = xs[k + j]; if (!q) return; const v = parseMoney(c.replace(/,/g, '')); if (c.trim() === '') q.value = ''; else if (!isNaN(v)) q.value = money(v); mark(q); }); onChange?.(); });
  }
}
const mark = i => { const v = parseMoney(i.value); i.setAttribute('aria-invalid', Number.isNaN(v) || v < 0 ? 'true' : 'false'); };
// Khung đang cuộn: trên điện thoại là phần nội dung, trên máy tính là cả trang
export const scroller = () => { const m = $('.shell>main'); return m && getComputedStyle(m).overflowY === 'auto' ? m : document.scrollingElement; };
export function initTip() {
  const t = $('#tip'); let on = null;
  const show = e => { const x = e.target.closest?.('[data-t]'); if (!x) { t.hidden = true; on?.classList?.remove('on'); on = null; return; } if (x !== on) { on?.classList?.remove('on'); on = x; x.classList.add('on'); const [h, ...r] = x.dataset.t.split('\n'); t.innerHTML = `<b>${esc(h)}</b>` + r.map(l => { const [a, b] = l.split('|'); return `<div><span>${esc(a)}</span><strong>${esc(b ?? '')}</strong></div>`; }).join(''); } t.hidden = false; const w = t.offsetWidth, hh = t.offsetHeight; t.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX + 14)) + 'px'; t.style.top = (e.clientY + hh + 20 > innerHeight ? Math.max(8, e.clientY - hh - 12) : e.clientY + 14) + 'px'; };
  addEventListener('pointermove', show); addEventListener('pointerdown', show); addEventListener('scroll', () => { t.hidden = true; }, true);
}
const libs = {};
export const lib = src => libs[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete libs[src]; no(new Error('Không tải được thư viện, hãy thử lại.')); }; document.head.append(s); });
export function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }
