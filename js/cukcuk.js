// Đọc hai báo cáo xuất từ CukCuk: "Doanh thu theo thời gian" (giờ trong ngày) và "Doanh thu theo mặt hàng" (tên món).
// Mỗi file là một ngày của một outlet. File theo thời gian cho DT++, VAT và từng giờ; file theo món cho nhóm hàng và khuyến mại.
import { key, toNum, toDate } from './importer.js';
import { GROUPS, isCa } from './calc.js';

const txt = v => String(v ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
// "51 Võ Nguyên Giáp, Phường..." → "51 võ nguyên giáp"
const street = s => key(s).replace(/^địa chỉ\s*:\s*/, '').split(',')[0].trim();
export const groupKey = s => key(s).replace(/^\d+\s*-\s*/, '');
const RULES = [[/\bss\b|shisha|combo cocktail/, 'cct'], [/mocktail/, 'mocktail'], [/combo.*(beer|bia)/, 'cbeer'], [/combo.*(rượu|ruou|spirit|wine|vang)/, 'crum'], [/cocktail/, 'cocktail'], [/beer|bia/, 'beer'], [/spirit|rượu mạnh/, 'spirit'],
  [/sparkling|champ/, 'sparkling'], [/wine|vang/, 'wine'], [/coffee|juice|cà phê|nước ép/, 'coffee'], [/soft|nước ngọt|nước suối/, 'soft'], [/food|món ăn|đồ ăn/, 'food'], [/souvenir/, 'souvenir'], [/towel|khác/, 'other']];
export const guessGroup = s => { const k = groupKey(s); return RULES.find(([r]) => r.test(k))?.[1] || ''; };
const wineOf = i => /RED/i.test(i.code) || /vang đỏ/i.test(i.name) ? 'red' : /ROS/i.test(i.code) || /vang hồng/i.test(i.name) ? 'rose' : /WHI|PRO/i.test(i.code) || /vang trắng|prosecco/i.test(i.name) ? 'white' : '';

// → null nếu không phải báo cáo CukCuk; { kind, d, o, file, ... } nếu đọc được
export function parse(rows, file, outs) {
  const top = rows.slice(0, 12).map(r => (r || []).map(txt).filter(Boolean).join(' ')), title = top.findIndex(s => /^doanh thu theo (thời gian|mặt hàng)/i.test(s)); if (title < 0) return null;
  const kind = /thời gian/i.test(top[title]) ? 'hours' : 'items', span = top.join('\n').match(/Từ ngày (\d{1,2}\/\d{1,2}\/\d{4}) đến ngày (\d{1,2}\/\d{1,2}\/\d{4})/i), by = (top.find(s => /thống kê theo/i.test(s)) || '').replace(/.*thống kê theo\s*:\s*/i, '');
  if (!span) throw new Error(`${file}: không thấy dòng "Từ ngày … đến ngày …"`);
  if (span[1] !== span[2]) throw new Error(`${file}: file gồm nhiều ngày (${span[1]} – ${span[2]}). Trên CukCuk hãy xuất từng ngày.`);
  const want = kind === 'hours' ? 'Giờ trong ngày' : 'Tên món'; if (!key(by).startsWith(key(want))) throw new Error(`${file}: trên CukCuk hãy chọn "Thống kê theo: ${want}"`);
  const limited = top.join(' ').match(/(Nhóm thực đơn|Loại mặt hàng): (?!Tất cả)([^:]+)/i); if (limited) throw new Error(`${file}: file đang lọc ${limited[1].toLowerCase()}. Hãy xuất với lựa chọn "Tất cả".`);
  const adr = top.find(s => /^địa chỉ/i.test(s)), o = adr && outs.find(x => x.address && street(x.address) === street(adr))?.id || null, R = { kind, file, d: toDate(span[1]), o, address: adr ? adr.replace(/^địa chỉ\s*:\s*/i, '') : '' };
  const h = rows.findIndex((r, i) => i > title && r && key(r[0]) === (kind === 'hours' ? 'giờ' : 'stt')); if (h < 0) throw new Error(`${file}: không thấy dòng tiêu đề bảng`);
  const names = [0, 1].map(k => (rows[h + k] || []).map(key)), col = (...ns) => { for (const n of ns) for (const l of names) { const i = l.indexOf(n); if (i >= 0) return i; } return -1; }, need = (n, i) => { if (i < 0) throw new Error(`${file}: thiếu cột "${n}"`); return i; }, val = v => toNum(v) || 0;
  if (kind === 'hours') {
    const cp = need('Doanh thu', col('doanh thu')), cn = need('Doanh thu trước thuế', col('doanh thu trước thuế')), cv = need('Tiền thuế', col('tiền thuế')), ck = col('chiết khấu đtgh');
    Object.assign(R, { hours: {}, pos: 0, net: 0, vat: 0, partner: 0 });
    for (const r of rows.slice(h + 1)) { const m = txt(r?.[0]).match(/^(\d{1,2})(?::00|h)?$/); if (!m || +m[1] > 23) continue; const v = val(r[cp]); if (v) R.hours[+m[1]] = (R.hours[+m[1]] || 0) + v; R.pos += v; R.net += val(r[cn]); R.vat += val(r[cv]); if (ck >= 0) R.partner += val(r[ck]); }
  } else {
    const cc = col('mã món'), cn = need('Tên món', col('tên món')), cu = col('đvt'), cq = need('SL bán', col('sl bán')), ca = need('Tiền hàng', col('tiền hàng')), ck = col('khuyến mại'), cg = need('Nhóm thực đơn', col('nhóm thực đơn'));
    R.items = rows.slice(h + 1).filter(r => r && toNum(r[0]) !== null && txt(r[cn])).map(r => ({ code: txt(r[cc]), name: txt(r[cn]), unit: txt(r[cu]), qty: val(r[cq]), amount: val(r[ca]), disc: ck < 0 ? 0 : Math.abs(val(r[ck])), group: txt(r[cg]) }));
  }
  return R;
}

// Gộp các file theo outlet và ngày. pick(o, nhóm) → mã nhóm của app, '-' là không tính
export function combine(files, pick, outOf) {
  const M = new Map(), lost = new Set();
  for (const f of files) {
    if (!f.o) continue; const k = f.o + '|' + f.d, r = M.get(k) || M.set(k, { o: f.o, d: f.d, files: [], notes: [], errs: [], data: {} }).get(k); r.files.push(f.kind);
    if (f.kind === 'hours') { if (r.hours) r.errs.push('Có 2 file theo thời gian'); r.hours = f; }
    else { if (r.items) r.errs.push('Có 2 file theo món'); r.items = f; }
  }
  for (const r of M.values()) {
    if (r.hours) { const h = r.hours; r.data.pos = Math.round(h.pos); r.data.vat = Math.round(h.vat); for (const k in h.hours) r.data['h_' + k] = Math.round(h.hours[k]); if (h.partner) r.notes.push('Chiết khấu đối tác giao hàng ' + Math.round(h.partner).toLocaleString('vi-VN') + ' ₫'); }
    if (r.items) {
      const g = {}, wine = { red: 0, white: 0, rose: 0 }; let disc = 0, plain = true;
      for (const i of r.items.items) { const t = pick(r.o, i.group); if (t === '-') continue; if (!t) { if (i.amount || i.disc) lost.add(i.group); continue; } g[t] = (g[t] || 0) + Math.round(i.amount); disc += i.disc; if (t === 'wine' && i.amount) { const w = wineOf(i); if (w) wine[w] += Math.round(i.amount); else plain = false; } }
      if (outOf(r.o).wine_detail && plain) for (const w in wine) if (wine[w]) g[w] = wine[w];
      for (const k in g) if (!g[k]) delete g[k]; r.data.g = g; r.data.disc = Math.round(disc);
    }
    if (r.hours && r.items) { const a = GROUPS.reduce((s, x) => s + (r.data.g[x.id] || 0), 0) - r.data.disc; if (Math.abs(a - r.hours.net) > 1000) r.notes.push('File theo món và file theo thời gian lệch ' + Math.round(a - r.hours.net).toLocaleString('vi-VN') + ' ₫'); }
  }
  return { recs: [...M.values()].sort((a, b) => a.o.localeCompare(b.o) || a.d.localeCompare(b.d)), lost: [...lost] };
}
// Ghép với số đã có: giữ Pax, Bill, thanh toán, vận hành đã nhập
export function join(cur, r) {
  const old = Object.fromEntries(Object.entries(cur || {}).filter(([k]) => !(r.hours && isCa(k) && !/^c[pb]_/.test(k)))), data = { ...old, ...r.data, g: r.data.g || cur?.g || {} };
  for (const k in data) if (data[k] === 0) delete data[k]; return data;
}
