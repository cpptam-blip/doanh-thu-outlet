// Dựng file PowerPoint từ các slide đang xem trước: chữ, bảng, cột đều là đối tượng sửa được; chỉ cảnh nền là ảnh. Làm ngay trên máy người dùng
import { shot, zip } from './shot.js';
const PX = 7620, E = v => Math.round(v * PX), FS = 1.09; // slide 1600 px = 12192000 EMU; phông BC phóng 109% nên cỡ chữ PowerPoint nhân theo
const x = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rgba = c => { const m = String(c).match(/^rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return a > 0 ? { h: [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase(), a } : null; };
const clr = (c, o = 1) => `<a:srgbClr val="${c.h}">${c.a * o < .995 ? `<a:alpha val="${Math.round(c.a * o * 1e5)}"/>` : ''}</a:srgbClr>`, fill = (c, o) => c ? `<a:solidFill>${clr(c, o)}</a:solidFill>` : '<a:noFill/>';
const xfrm = (b, t = 'a') => `<${t}:xfrm><a:off x="${E(b.x)}" y="${E(b.y)}"/><a:ext cx="${Math.max(0, E(b.w))}" cy="${Math.max(0, E(b.h))}"/></${t}:xfrm>`;
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"', HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

// Đường vẽ: chỉ những lệnh slide có dùng. Trả về các điểm tuyệt đối
export function path(d) {
  const T = d.match(/[a-z]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) || [], R = []; let i = 0, c = '', X = 0, Y = 0, sx = 0, sy = 0, q = null; const num = () => +T[i++];
  while (i < T.length) {
    if (/[a-z]/i.test(T[i])) c = T[i++]; const u = c.toUpperCase(), rel = c !== u, ox = rel ? X : 0, oy = rel ? Y : 0, pt = () => [num() + ox, num() + oy];
    if (u === 'Z') { R.push(['Z']); X = sx; Y = sy; q = null; continue; }
    if (u === 'M') { [X, Y] = pt(); sx = X; sy = Y; R.push(['M', X, Y]); c = rel ? 'l' : 'L'; q = null; } else if (u === 'L') { [X, Y] = pt(); R.push(['L', X, Y]); q = null; }
    else if (u === 'H') { X = num() + ox; R.push(['L', X, Y]); q = null; } else if (u === 'V') { Y = num() + oy; R.push(['L', X, Y]); q = null; }
    else if (u === 'Q' || u === 'T') { const a = u === 'Q' ? pt() : q ? [2 * X - q[0], 2 * Y - q[1]] : [X, Y], b = pt(); R.push(['Q', ...a, ...b]); q = a; [X, Y] = b; }
    else if (u === 'C') { const a = pt(), b = pt(), e = pt(); R.push(['C', ...a, ...b, ...e]); [X, Y] = e; q = null; } else throw new Error('Không đọc được hình vẽ ' + c);
  }
  return R;
}
export function slideXml(sec) {
  const S = sec.getBoundingClientRect(), K = S.width / 1600, rel = r => ({ x: (r.left - S.left) / K, y: (r.top - S.top) / K, w: r.width / K, h: r.height / K }), box = e => rel(e.getBoundingClientRect()); let id = 1, title = false;
  const nv = (n, t = 'sp', ph = '') => `<p:nv${t[0].toUpperCase() + t.slice(1)}Pr><p:cNvPr id="${++id}" name="${x(n)} ${id}"/><p:c${t === 'grpSp' ? 'NvGrpSp' : 'NvSp'}Pr/><p:nvPr>${ph}</p:nvPr></p:nv${t[0].toUpperCase() + t.slice(1)}Pr>`;
  const shape = (n, b, geom, f, ln = '<a:ln><a:noFill/></a:ln>', fx = '') => `<p:sp>${nv(n)}<p:spPr>${xfrm(b)}${geom}${f}${ln}${fx}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="vi-VN"/></a:p></p:txBody></p:sp>`;
  const rect = (b, r = 0) => { const m = Math.min(b.w, b.h); return r > .5 ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${Math.round(Math.min(.5, r / m) * 1e5)}"/></a:avLst></a:prstGeom>` : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'; };
  const free = (P, b) => { const p = (a, c) => `<a:pt x="${E(a - b.x)}" y="${E(c - b.y)}"/>`; return `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${E(b.w)}" h="${E(b.h)}">${P.map(([c, ...v]) => c === 'Z' ? '<a:close/>' : c === 'M' ? `<a:moveTo>${p(...v)}</a:moveTo>` : c === 'L' ? `<a:lnTo>${p(...v)}</a:lnTo>` : c === 'Q' ? `<a:quadBezTo>${p(v[0], v[1])}${p(v[2], v[3])}</a:quadBezTo>` : `<a:cubicBezTo>${p(v[0], v[1])}${p(v[2], v[3])}${p(v[4], v[5])}</a:cubicBezTo>`).join('')}</a:path></a:pathLst></a:custGeom>`; };
  const line = (a, b, c, w) => `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${++id}" name="Đường ${id}"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr><a:xfrm${(b[0] < a[0]) !== (b[1] < a[1]) && b[0] !== a[0] && b[1] !== a[1] ? ' flipV="1"' : ''}><a:off x="${E(Math.min(a[0], b[0]))}" y="${E(Math.min(a[1], b[1]))}"/><a:ext cx="${E(Math.abs(a[0] - b[0]))}" cy="${E(Math.abs(a[1] - b[1]))}"/></a:xfrm><a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="${E(w)}">${fill(c)}</a:ln></p:spPr></p:cxnSp>`;
  // ----- chữ -----
  const rpr = (cs, tag = 'rPr', c = cs.color, up = 0) => { const ls = parseFloat(cs.letterSpacing) || 0; return `<a:${tag} lang="vi-VN" sz="${Math.round(parseFloat(cs.fontSize) * FS * 60)}" b="${+cs.fontWeight >= 600 ? 1 : 0}" i="${cs.fontStyle === 'italic' ? 1 : 0}"${Math.abs(ls) > .05 ? ` spc="${Math.round(ls * 60)}"` : ''} dirty="0">${fill(rgba(c) || { h: '000000', a: 1 }, up || 1)}<a:latin typeface="Calibri"/><a:ea typeface="Calibri"/><a:cs typeface="Calibri"/></a:${tag}>`; };
  const nodes = ns => { const R = [], go = n => { if (n.nodeType === 3) { if (n.data) R.push(n); } else if (n.nodeType === 1) n.tagName === 'BR' ? R.push(n) : n.childNodes.forEach(go); }; ns.forEach(go); return R; };
  const rects = ns => { const R = []; for (const n of nodes(ns)) if (n.nodeType === 3 && n.data.trim()) { const g = document.createRange(); g.selectNodeContents(n); R.push(...[...g.getClientRects()].filter(r => r.width > 0).map(rel)); } return R; };
  const lines = R => { const L = []; for (const r of [...R].sort((a, b) => a.y + a.h / 2 - b.y - b.h / 2)) { const m = r.y + r.h / 2, l = L.at(-1); if (l && Math.abs(l.m - m) < Math.max(r.h, l.h) * .45) { l.h = Math.max(l.h, r.h); } else L.push({ m, h: r.h }); } return L; };
  // Chữ bị cắt bằng dấu … trên slide thì cắt đúng chỗ đó
  const clip = (e, n) => { const g = document.createRange(), max = e.getBoundingClientRect().right; let k = n.data.length; while (k > 1) { g.setStart(n, 0); g.setEnd(n, k); if (g.getBoundingClientRect().right <= max - 8 * K) break; k--; } return n.data.slice(0, k).trimEnd() + '…'; };
  // Các đoạn <a:p> của một khối chữ; brk: giữ đúng chỗ xuống dòng như trên slide
  const paras = (ns, { al = 'l', sp = '', brk = false, cut = null } = {}) => {
    let P = [[]], lead = true, prev = null; const put = (t, cs) => { if (t) P.at(-1).push([t, cs]); };
    for (const n of nodes(ns)) {
      if (n.nodeType !== 3) { P.push([]); lead = true; prev = null; continue; } const cs = getComputedStyle(n.parentElement); let t = cut ? clip(cut, n) : n.data;
      if (brk) { let o = ''; const g = document.createRange(); for (let i = 0; i < t.length; i++) { if (/\S/.test(t[i])) { g.setStart(n, i); g.setEnd(n, i + 1); const r = g.getBoundingClientRect(), y = r.top + r.height / 2; if (prev !== null && y - prev > r.height * .5) { put(o.trimEnd(), cs); o = ''; P.at(-1).push(null); } prev = y; } o += t[i]; } t = null; put(lead ? o.replace(/^[ \t\n]+/, '') : o, cs); lead = false; continue; }
      t = t.replace(/[ \t\n\r]+/g, ' '); if (lead) t = t.replace(/^ /, ''); if (t) { put(t, cs); lead = t.endsWith(' '); }
    }
    return P.map(p => `<a:p><a:pPr algn="${al}" marL="0" indent="0">${sp}<a:spcBef><a:spcPts val="0"/></a:spcBef><a:buNone/></a:pPr>${p.map((r, i) => r ? `<a:r>${rpr(r[1])}<a:t>${x(i === p.length - 1 ? r[0].replace(/ $/, '') : r[0])}</a:t></a:r>` : '<a:br/>').join('')}</a:p>`).join('');
  };
  const AL = { center: 'ctr', right: 'r', end: 'r' }, body = (wrap, anc = 'ctr') => `<a:bodyPr wrap="${wrap}" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${anc}" rtlCol="0"><a:noAutofit/></a:bodyPr><a:lstStyle/>`;
  const text = (e, ns) => {
    const R = rects(ns); if (!R.length) return ''; const cs = getComputedStyle(e), L = lines(R), cut = cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1 ? e : null, head = /^H[12]$/.test(e.tagName) && !title, eb = box(e);
    const x0 = Math.min(...R.map(r => r.x)), x1 = Math.max(...R.map(r => r.x + r.w)), y0 = Math.min(...R.map(r => r.y)), y1 = Math.max(...R.map(r => r.y + r.h)), fs = parseFloat(cs.fontSize), many = L.length > 1, br = e.tagName === 'H2', flow = many && !br;
    const lh = parseFloat(cs.lineHeight), pct = many && lh ? Math.round(Math.min(1.6, Math.max(.8, lh / (fs * FS * 1.2207))) * 1e5) : 0, al = AL[cs.textAlign] || 'l', pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, solo = ![...e.childNodes].some(n => n.nodeType === 1 && getComputedStyle(n).display !== 'inline' && n.tagName !== 'BR');
    const b = flow && solo ? { x: eb.x + pl, w: eb.w - pl - pr + 4, y: y0, h: y1 - y0 } : { x: x0, w: cut ? eb.w : x1 - x0 + (head ? 60 : flow ? 4 : 1), y: y0, h: y1 - y0 }; if (head) title = true;
    return `<p:sp>${nv(head ? 'Tiêu đề' : 'Chữ', 'sp', head ? '<p:ph type="title"/>' : '').replace('<p:cNvSpPr/>', head ? '<p:cNvSpPr/>' : '<p:cNvSpPr txBox="1"/>')}<p:spPr>${xfrm(b)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody>${body(flow || head ? 'square' : 'none')}${paras(ns, { al, brk: br && many, cut, sp: `<a:lnSpc><a:spcPct val="${pct || 100000}"/></a:lnSpc>` })}</p:txBody></p:sp>`;
  };
  // ----- bảng -----
  const table = t => {
    const rows = [...t.rows], tb = box(t), first = [...rows[0].cells].map(box), W = first.map(c => c.w), after = [], nil = s => `<a:ln${s} w="0"><a:noFill/></a:ln${s}>`;
    const tr = rows.map(r => { const h = box(r).h; return `<a:tr h="${E(h)}">${[...r.cells].map(c => {
      const cs = getComputedStyle(c), al = AL[cs.textAlign] || 'l', bw = parseFloat(cs.borderBottomWidth) || 0, bc = bw && cs.borderBottomStyle !== 'none' ? rgba(cs.borderBottomColor) : null, inl = [...c.childNodes].filter(n => n.nodeType === 3 || getComputedStyle(n).display.startsWith('inline')), txt = inl.length && c.textContent.trim(), bg = rgba(cs.backgroundColor) || rgba(getComputedStyle(r).backgroundColor), one = lines(rects(inl)).length < 2;
      for (const k of c.children) if (!inl.includes(k)) after.push(k); const m = (v, side) => one && al !== side && al !== 'ctr' ? 0 : E(parseFloat(v) || 0), va = cs.verticalAlign === 'top' ? 't' : cs.verticalAlign === 'bottom' ? 'b' : 'ctr';
      return `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${txt ? paras(inl, { al }) : `<a:p><a:endParaRPr lang="vi-VN" sz="100"/></a:p>`}</a:txBody><a:tcPr marL="${m(cs.paddingLeft, 'l')}" marR="${m(cs.paddingRight, 'r')}" marT="0" marB="${va === 'ctr' ? 0 : E(parseFloat(cs.paddingBottom) || 0)}" anchor="${va}">${nil('L')}${nil('R')}${nil('T')}${bc ? `<a:lnB w="${E(bw)}">${fill(bc)}</a:lnB>` : nil('B')}${fill(bg)}</a:tcPr></a:tc>`;
    }).join('')}</a:tr>`; }).join('');
    return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${++id}" name="Bảng ${id}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>${xfrm(tb, 'p')}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr/><a:tblGrid>${W.map(w => `<a:gridCol w="${E(w)}"/>`).join('')}</a:tblGrid>${tr}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>` + after.map(walk).join('');
  };
  // ----- biểu đồ vẽ bằng SVG: mỗi cột, mỗi nhãn là một hình, gom thành một nhóm -----
  const chart = s => {
    const go = (e, op) => {
      const cs = getComputedStyle(e), o = op * (parseFloat(cs.opacity) || 0), m = e.getScreenCTM?.(); if (!m || e.tagName === 'defs' || cs.display === 'none') return ''; if (e.tagName === 'g' || e === s) return [...e.children].map(c => go(c, o)).join('');
      const at = (a, b) => [(m.a * a + m.c * b + m.e - S.left) / K, (m.b * a + m.d * b + m.f - S.top) / K], k = m.a / K, v = n => e[n].baseVal.value, f = cs.fill === 'none' ? null : rgba(cs.fill), st = cs.stroke === 'none' ? null : rgba(cs.stroke), sw = (parseFloat(cs.strokeWidth) || 0) * k, ln = st && sw ? `<a:ln w="${E(sw)}">${fill(st, o)}</a:ln>` : undefined;
      if (e.tagName === 'text') { if (!e.textContent.trim()) return ''; const n = e.getComputedTextLength() * k, z = parseFloat(cs.fontSize) * k, [X, Y] = at(e.x.baseVal[0]?.value || 0, e.y.baseVal[0]?.value || 0), a = { middle: 'ctr', end: 'r' }[cs.textAnchor] || 'l', w = n + 8, h = z * FS * 1.2207, b = { x: a === 'ctr' ? X - w / 2 : a === 'r' ? X - w : X, y: Y - z * FS * .952, w, h };
        return `<p:sp>${nv('Nhãn').replace('<p:cNvSpPr/>', '<p:cNvSpPr txBox="1"/>')}<p:spPr>${xfrm(b)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody>${body('none', 't')}<a:p><a:pPr algn="${a}"/><a:r>${rpr(cs, 'rPr', cs.fill, o)}<a:t>${x(e.textContent)}</a:t></a:r></a:p></p:txBody></p:sp>`; }
      if (e.tagName === 'line') return st ? line(at(v('x1'), v('y1')), at(v('x2'), v('y2')), { ...st, a: st.a * o }, sw) : '';
      if (!f && !ln) return '';
      if (e.tagName === 'rect') { const [X, Y] = at(v('x'), v('y')), b = { x: X, y: Y, w: v('width') * k, h: v('height') * k }; return b.w > 0 && b.h > 0 ? shape('Cột', b, rect(b, parseFloat(cs.rx) * k || 0), fill(f, o), ln) : ''; }
      if (e.tagName === 'circle') { const r = v('r'), [X, Y] = at(v('cx') - r, v('cy') - r); return shape('Điểm', { x: X, y: Y, w: 2 * r * k, h: 2 * r * k }, '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>', fill(f, o), ln); }
      if (e.tagName === 'path') { const P = path(e.getAttribute('d')).map(([c, ...q]) => { const r = [c]; for (let i = 0; i < q.length; i += 2) r.push(...at(q[i], q[i + 1])); return r; }), xs = [], ys = []; for (const [, ...q] of P) q.forEach((n, i) => (i % 2 ? ys : xs).push(n));
        const b = { x: Math.min(...xs), y: Math.min(...ys) }; b.w = Math.max(...xs) - b.x; b.h = Math.max(...ys) - b.y; if (!f && P.length === 2 && P[1][0] === 'L') return line(P[0].slice(1), P[1].slice(1), { ...st, a: st.a * o }, sw); return shape('Hình', b, free(P, b), fill(f, o), ln); }
      throw new Error('Không đọc được hình vẽ ' + e.tagName);
    };
    const inner = go(s, 1), b = box(s), g = xfrm(b).replace('</a:xfrm>', `<a:chOff x="${E(b.x)}" y="${E(b.y)}"/><a:chExt cx="${E(b.w)}" cy="${E(b.h)}"/></a:xfrm>`); return inner && `<p:grpSp>${nv('Biểu đồ', 'grpSp')}<p:grpSpPr>${g}</p:grpSpPr>${inner}</p:grpSp>`;
  };
  function walk(e) {
    if (e.matches('.bg,.sh')) return ''; if (e.tagName === 'svg') return chart(e); if (e.tagName === 'TABLE') return table(e);
    const cs = getComputedStyle(e); if (cs.display === 'none') return ''; const b = box(e), bg = rgba(cs.backgroundColor); let r = '';
    if (bg && b.w > 0 && b.h > 0) {
      const C = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(k => { const v = cs[`border${k}Radius`], n = parseFloat(v) || 0; return Math.min(v.includes('%') ? n / 100 * b.w : n, b.w / 2, b.h / 2); }), same = C.every(v => Math.abs(v - C[0]) < .5), q = .4477;
      const [a, c, d, g] = C, { x: X, y: Y, w, h } = b, geom = same ? rect(b, C[0]) : free([['M', X + a, Y], ['L', X + w - c, Y], ['C', X + w - c * q, Y, X + w, Y + c * q, X + w, Y + c], ['L', X + w, Y + h - d], ['C', X + w, Y + h - d * q, X + w - d * q, Y + h, X + w - d, Y + h], ['L', X + g, Y + h], ['C', X + g * q, Y + h, X, Y + h - g * q, X, Y + h - g], ['L', X, Y + a], ['C', X, Y + a * q, X + a * q, Y, X + a, Y], ['Z']], b), sh = cs.boxShadow !== 'none' && rgba(cs.boxShadow);
      r += shape('Khung', b, geom, fill(bg), undefined, sh ? `<a:effectLst><a:outerShdw blurRad="${E(34)}" dist="${E(10)}" dir="5400000" algn="t" rotWithShape="0">${clr(sh)}</a:outerShdw></a:effectLst>` : '');
    }
    const bw = parseFloat(cs.borderBottomWidth) || 0, bc = bw && rgba(cs.borderBottomColor); if (bc) r += line([b.x, b.y + b.h - bw / 2], [b.x + b.w, b.y + b.h - bw / 2], bc, bw);
    let run = []; const flush = () => { if (run.length) r += text(e, run); run = []; };
    for (const n of e.childNodes) { if (n.nodeType === 3) run.push(n); else if (n.nodeType === 1) { if (n.tagName === 'BR' || getComputedStyle(n).display === 'inline') run.push(n); else { flush(); r += walk(n); } } } flush(); return r;
  }
  return [...sec.children].map(walk).join('');
}
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', rels = L => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${L.map(([t, u], i) => `<Relationship Id="rId${i + 1}" Type="${t.startsWith('http') ? t : REL + t}" Target="${u}"/>`).join('')}</Relationships>`;
const TREE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const PH = `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Tiêu đề"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm({ x: 72, y: 20, w: 1040, h: 120 })}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr anchor="ctr"/><a:lstStyle/><a:p><a:r><a:rPr lang="vi-VN"/><a:t>Tiêu đề</a:t></a:r></a:p></p:txBody></p:sp>`;
const LV = t => `<p:${t}>${Array.from({ length: 9 }, (_, i) => `<a:lvl${i + 1}pPr marL="0" algn="l" defTabSz="914400"><a:defRPr sz="${t === 'titleStyle' ? 3000 : 1400}"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl${i + 1}pPr>`).slice(0, t === 'titleStyle' ? 1 : 9).join('')}</p:${t}>`;
// C: [đậm, nền, rồi 6 màu nhấn] dạng #rrggbb, để bảng màu trong PowerPoint cùng tông với slide
const theme = C => { const c = (n, v) => `<a:${n}><a:srgbClr val="${v.replace('#', '').toUpperCase()}"/></a:${n}>`, f = '<a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/>', s = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>', l = `<a:ln w="9525">${s}</a:ln>`, e = '<a:effectStyle><a:effectLst/></a:effectStyle>';
  return `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Báo cáo tháng"><a:themeElements><a:clrScheme name="Báo cáo tháng">${c('dk1', C[0])}${c('lt1', '#ffffff')}${c('dk2', C[0])}${c('lt2', C[1])}${[2, 3, 4, 5, 6, 7].map((k, i) => c('accent' + (i + 1), C[k])).join('')}${c('hlink', C[2])}${c('folHlink', C[7])}</a:clrScheme><a:fontScheme name="Báo cáo tháng"><a:majorFont>${f}</a:majorFont><a:minorFont>${f}</a:minorFont></a:fontScheme><a:fmtScheme name="Báo cáo tháng"><a:fillStyleLst>${s.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${l.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${e.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${s.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`; };
// secs: các <section> đang hiển thị; css: kiểu của bộ slide
export async function pptx(secs, css, title, step = () => true) {
  const CT = 'application/vnd.openxmlformats-officedocument.presentationml.', n = secs.length, F = [], add = (p, s) => F.push([p, s instanceof Blob ? s : new Blob([s])]), hex = v => { const c = rgba(getComputedStyle(secs[1] || secs[0]).getPropertyValue(v)); return c ? '#' + c.h : getComputedStyle(secs[1] || secs[0]).getPropertyValue(v).trim(); };
  add('[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/ppt/presentation.xml" ContentType="${CT}presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${CT}slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${CT}slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${secs.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="${CT}slide+xml"/>`).join('')}</Types>`);
  add('_rels/.rels', rels([['officeDocument', 'ppt/presentation.xml'], ['http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml']]));
  const now = new Date().toISOString().slice(0, 19) + 'Z'; add('docProps/core.xml', `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(title)}</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`);
  add('ppt/presentation.xml', `${HEAD}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${secs.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`);
  add('ppt/_rels/presentation.xml.rels', rels([['slideMaster', 'slideMasters/slideMaster1.xml'], ['theme', 'theme/theme1.xml'], ...secs.map((_, i) => ['slide', `slides/slide${i + 1}.xml`])]));
  add('ppt/theme/theme1.xml', theme(['--ink', '--soft', '--ac', '--acd', '--bb', '--acs', '--bad', '--gr'].map(hex)));
  add('ppt/slideMasters/slideMaster1.xml', `${HEAD}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${TREE}${PH}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles>${['titleStyle', 'bodyStyle', 'otherStyle'].map(LV).join('')}</p:txStyles></p:sldMaster>`);
  add('ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['theme', '../theme/theme1.xml']]));
  add('ppt/slideLayouts/slideLayout1.xml', `${HEAD}<p:sldLayout ${NS} type="titleOnly"><p:cSld name="Tiêu đề"><p:spTree>${TREE}${PH}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`);
  add('ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([['slideMaster', '../slideMasters/slideMaster1.xml']]));
  for (const [i, s] of secs.entries()) {
    if (step(i, n) === false) return null; const g = s.cloneNode(false); for (const c of s.children) if (c.matches('.bg,.sh')) g.append(c.cloneNode(true));
    add(`ppt/media/nen${i + 1}.jpg`, await shot(g, css, 'image/jpeg', 1.5));
    add(`ppt/slides/slide${i + 1}.xml`, `${HEAD}<p:sld ${NS}><p:cSld><p:bg><p:bgPr><a:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></a:blipFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${TREE}${slideXml(s)}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`);
    add(`ppt/slides/_rels/slide${i + 1}.xml.rels`, rels([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['image', `../media/nen${i + 1}.jpg`]]));
  }
  return new Blob([await zip(F)], { type: CT + 'presentation' });
}
