import { esc, axis } from './fmt.js';
const tick = max => { if (!(max > 0)) return { top: 1, step: 1 }; const p = 10 ** Math.floor(Math.log10(max / 4)), s = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k * 4 >= max * 0.999); return { top: Math.ceil(max / s) * s, step: s }; };
const tip = t => t ? ` data-t="${esc(t)}"` : '';
function frame(w, h, max, fmt = axis) {
  const { top, step } = tick(max), L = 46, R = 8, T = 14, B = 22, y = v => T + (h - T - B) * (1 - v / top); let g = '';
  for (let v = 0; v <= top + step / 2; v += step) g += `<line x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}" class="grid${v ? '' : ' base'}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="ax">${fmt(v)}</text>`;
  return { L, R, T, B, y, g, iw: w - L - R };
}
const bar = (x, y, w, h, c) => { const r = Math.min(4, w / 2, h); return h <= 0 ? '' : `<path d="M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z" class="${c.startsWith('var') || c[0] === '#' ? '' : c}" ${c.startsWith('var') || c[0] === '#' ? `fill="${c}"` : ''}/>`; };
const svg = (w, h, label, b) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${b}</svg>`;

// Cột theo thời gian, vạch mục tiêu, cột đối chiếu tuỳ chọn
export function columns(items, { w, h = 240, label = '', color = 'var(--accent)' }) {
  const max = Math.max(...items.map(i => Math.max(i.v || 0, i.target || 0, i.cmp || 0)), 0), F = frame(w, h, max), bw = F.iw / items.length, two = items.some(i => i.cmp != null);
  const cw = Math.min(24, Math.max(2, two ? bw * 0.36 : bw * 0.66)), every = Math.ceil(items.length / Math.floor(F.iw / 44)); let s = F.g;
  items.forEach((it, i) => {
    const cx = F.L + bw * (i + 0.5), x = two ? cx + 1 : cx - cw / 2;
    if (two && it.cmp) s += bar(cx - cw - 1, F.y(it.cmp), cw, F.y(0) - F.y(it.cmp), 'b-cmp');
    if (it.v) s += bar(x, F.y(it.v), cw, F.y(0) - F.y(it.v), it.est ? 'b-est' : it.dim ? 'b-dim' : it.color || color);
    if (it.target) s += `<line x1="${x - 3}" x2="${x + cw + 3}" y1="${F.y(it.target)}" y2="${F.y(it.target)}" class="tg"/>`;
    if (it.mark) s += `<text x="${cx}" y="${Math.max(10, F.y(it.v) - 5)}" text-anchor="middle" class="lb">${esc(it.mark)}</text>`;
    if (i % every === 0) s += `<text x="${cx}" y="${h - 6}" text-anchor="middle" class="ax${it.hl ? ' hl' : ''}">${esc(it.label)}</text>`;
    s += `<rect x="${F.L + bw * i}" y="${F.T}" width="${bw}" height="${h - F.T - F.B}" class="hit"${tip(it.tip)}${it.go ? ` data-go="${esc(it.go)}"` : ''}/>`;
  });
  return svg(w, h, label, s);
}
export function lines(series, labels, { w, h = 240, label = '', tips = [] }) {
  const max = Math.max(...series.flatMap(s => s.pts.map(v => v || 0)), 0), F = frame(w, h, max), k = labels.length, x = i => F.L + F.iw * (k < 2 ? 0.5 : (i + 0.5) / k), every = Math.ceil(k / Math.floor(F.iw / 44)); let s = F.g;
  labels.forEach((l, i) => { if (i % every === 0) s += `<text x="${x(i)}" y="${h - 6}" text-anchor="middle" class="ax">${esc(l)}</text>`; });
  for (const q of series) {
    let d = '', pen = false, last = -1; q.pts.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ',' + F.y(v).toFixed(1); pen = true; last = i; });
    s += `<path d="${d}" fill="none" stroke="${q.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"${q.dash ? ` stroke-dasharray="${q.dash}"` : ''}/>`;
    if (last >= 0 && !q.nodot) s += `<circle cx="${x(last)}" cy="${F.y(q.pts[last])}" r="4.5" fill="${q.color}" class="ring"/>`;
  }
  labels.forEach((_, i) => { s += `<rect x="${F.L + F.iw * i / k}" y="${F.T}" width="${F.iw / k}" height="${h - F.T - F.B}" class="hit"${tip(tips[i])}/>`; });
  return svg(w, h, label, s);
}
// Cột chồng 100%
export function stack(items, keys, { w, h = 240, label = '' }) {
  const F = frame(w, h, 1, v => Math.round(v * 100) + '%'), bw = F.iw / items.length, cw = Math.min(24, bw * 0.66), every = Math.ceil(items.length / Math.floor(F.iw / 44)); let s = F.g;
  items.forEach((it, i) => {
    const tot = keys.reduce((a, k) => a + (it.v[k.id] || 0), 0); let acc = 0; const cx = F.L + bw * (i + 0.5);
    if (tot) for (const k of keys) { const p = (it.v[k.id] || 0) / tot; if (p > 0) { const y = F.y(acc + p), hh = F.y(acc) - y; s += `<rect x="${cx - cw / 2}" y="${y + 1}" width="${cw}" height="${Math.max(0.5, hh - 2)}" fill="${k.color}"/>`; acc += p; } }
    if (i % every === 0) s += `<text x="${cx}" y="${h - 6}" text-anchor="middle" class="ax">${esc(it.label)}</text>`;
    s += `<rect x="${F.L + bw * i}" y="${F.T}" width="${bw}" height="${h - F.T - F.B}" class="hit"${tip(it.tip)}/>`;
  });
  return svg(w, h, label, s);
}
export function spark(v, { w = 96, h = 28 } = {}) {
  const p = v.filter(x => x != null); if (p.length < 2) return ''; const a = Math.min(...p), b = Math.max(...p), y = q => 4 + (h - 8) * (1 - (b > a ? (q - a) / (b - a) : 0.5)), x = i => 4 + (w - 8) * i / (p.length - 1);
  return `<svg class="spark" width="${w}" height="${h}" aria-hidden="true"><path d="${p.map((q, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(q).toFixed(1)).join('')}" fill="none" stroke="var(--mute)" stroke-width="1.5"/><circle cx="${x(p.length - 1)}" cy="${y(p.at(-1))}" r="3" fill="var(--accent)"/></svg>`;
}
export function ring(p, { size = 116, text, sub = '' }) {
  const r = size / 2 - 7, c = 2 * Math.PI * r, q = Math.max(0, Math.min(1, p || 0)), m = size / 2;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(text + ' ' + sub)}"><circle cx="${m}" cy="${m}" r="${r}" fill="none" stroke="var(--track)" stroke-width="9"/><circle cx="${m}" cy="${m}" r="${r}" fill="none" ${p > 0 ? '' : 'visibility="hidden"'} stroke="${p >= 1 ? 'var(--good)' : p >= 0.85 ? 'var(--accent)' : 'var(--warn)'}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c * q} ${c}" transform="rotate(-90 ${m} ${m})"/><text x="${m}" y="${m + 2}" text-anchor="middle" class="ring-v">${esc(text)}</text><text x="${m}" y="${m + 19}" text-anchor="middle" class="ax">${esc(sub)}</text></svg>`;
}
