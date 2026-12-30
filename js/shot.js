// Chụp slide thành ảnh rồi đóng gói PDF, ZIP ngay trên máy người dùng, không gửi số liệu đi đâu
const enc = new TextEncoder(), wait = ms => new Promise(r => setTimeout(r, ms));
const b64 = async u => { const r = await fetch(u); if (!r.ok) throw new Error('Không tải được phông chữ, hãy thử lại.'); const a = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };
let font = null;
const fontCss = () => font ||= Promise.all([400, 700].map(async w => `@font-face{font-family:'BC';font-weight:${w === 400 ? '100 500' : '501 900'};size-adjust:109%;src:${w === 400 ? "local('Calibri')" : "local('Calibri Bold'),local('Calibri-Bold')"},url(data:font/woff2;base64,${await b64(`vendor/fonts/baocao-${w}.woff2`)}) format('woff2')}`)).then(x => x.join('')).catch(e => { font = null; throw e; });
const safari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent) || /iP(hone|ad|od)/.test(navigator.userAgent);
// el: một <section> 1600 × 900; css: kiểu của bộ slide
export async function shot(el, css, type = 'image/png', k = 2) {
  const W = 1600 * k, H = 900 * k, c = el.cloneNode(true); c.style.zoom = k; c.style.transform = 'none';
  const box = document.createElement('div'), st = document.createElement('style'); st.textContent = await fontCss() + css; box.append(st, c);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">${new XMLSerializer().serializeToString(box)}</foreignObject></svg>`;
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode().catch(() => new Promise((ok, no) => { if (img.complete && img.naturalWidth) return ok(); img.onload = ok; img.onerror = () => no(new Error('Trình duyệt này không tạo được ảnh. Hãy thử bằng Chrome.')); }));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), draw = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0); };
  draw(); if (safari) for (const t of [120, 240]) { await wait(t); draw(); } // Safari nạp phông trong ảnh SVG chậm một nhịp
  const b = await new Promise(r => cv.toBlob(r, type, .92)); cv.width = cv.height = 0; if (!b) throw new Error('Máy không đủ bộ nhớ để tạo ảnh.'); return b;
}
// Mỗi ảnh JPEG là một trang 16:9
export async function pdf(jpgs, title, k = 2) {
  const P = [], at = []; let n = 0; const add = x => { const a = typeof x === 'string' ? enc.encode(x) : x; P.push(a); n += a.length; }, obj = (i, ...b) => { at[i] = n; add(`${i} 0 obj\n`); b.forEach(add); add('\nendobj\n'); };
  const hex = s => '<FEFF' + [...s].map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>', id = i => 4 + i * 3;
  add('%PDF-1.4\n'); add(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj(1, '<</Type/Catalog/Pages 2 0 R/PageLayout/SinglePage>>'); obj(2, `<</Type/Pages/Count ${jpgs.length}/Kids[${jpgs.map((_, i) => id(i) + ' 0 R').join(' ')}]>>`); obj(3, `<</Title${hex(title)}>>`);
  for (let i = 0; i < jpgs.length; i++) {
    const d = new Uint8Array(await jpgs[i].arrayBuffer()), c = 'q 1152 0 0 648 0 0 cm /I Do Q';
    obj(id(i), `<</Type/Page/Parent 2 0 R/MediaBox[0 0 1152 648]/Resources<</XObject<</I ${id(i) + 1} 0 R>>>>/Contents ${id(i) + 2} 0 R>>`);
    obj(id(i) + 1, `<</Type/XObject/Subtype/Image/Width ${1600 * k}/Height ${900 * k}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${d.length}>>stream\n`, d, '\nendstream');
    obj(id(i) + 2, `<</Length ${c.length}>>stream\n${c}\nendstream`);
  }
  const x = n; add(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${at.length}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(P, { type: 'application/pdf' });
}
const T = Uint32Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i >>> 0; });
const crc = a => { let c = ~0; for (const b of a) c = T[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
// ZIP không nén (ảnh đã nén sẵn); files: [[tên, Blob]]
export async function zip(files) {
  const P = [], C = []; let n = 0; const t = new Date(), dt = ((t.getFullYear() - 1980) << 25 | (t.getMonth() + 1) << 21 | t.getDate() << 16 | t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1) >>> 0;
  const rec = (sig, f) => { const b = new DataView(new ArrayBuffer(f.reduce((s, x) => s + x[0], 4))); b.setUint32(0, sig, true); let o = 4; for (const [w, v] of f) { w === 2 ? b.setUint16(o, v, true) : b.setUint32(o, v, true); o += w; } return new Uint8Array(b.buffer); };
  for (const [name, blob] of files) {
    const d = new Uint8Array(await blob.arrayBuffer()), nm = enc.encode(name), h = [[2, 20], [2, 0x800], [2, 0], [4, dt], [4, crc(d)], [4, d.length], [4, d.length], [2, nm.length], [2, 0]];
    C.push(rec(0x02014b50, [[2, 20], ...h, [2, 0], [2, 0], [2, 0], [4, 0], [4, n]]), nm); const a = rec(0x04034b50, h); P.push(a, nm, d); n += a.length + nm.length + d.length;
  }
  const z = C.reduce((s, x) => s + x.length, 0); return new Blob([...P, ...C, rec(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, z], [4, n], [2, 0]])], { type: 'application/zip' });
}
