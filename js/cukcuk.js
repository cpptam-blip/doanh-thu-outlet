// Đọc các báo cáo xuất từ CukCuk, mỗi file là một ngày của một outlet:
// "Bảng kê hoá đơn" cho DT++, VAT, Pax, Bill, thanh toán và từng giờ (theo giờ khách vào); "Chi tiết doanh thu theo hoá đơn và mặt hàng" cho nhóm hàng và khuyến mại, món nằm trong từng hoá đơn nên luôn khớp bảng kê;
// "Doanh thu theo mặt hàng" vẫn đọc được, nhưng CukCuk cắt món theo giờ nên có thể lệch ngày;
// "Doanh thu theo thời gian" cho DT++, VAT và từng giờ (theo giờ thanh toán) khi không có bảng kê.
// Tên, số điện thoại khách và ghi chú trong bảng kê không được lưu.
import { key, toNum, toDate } from './importer.js';
import { GROUPS, isCa, hasHours, addDays } from './calc.js';

const txt = v => String(v ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
// "51 Võ Nguyên Giáp, Phường..." → "51 võ nguyên giáp"
const street = s => key(s).replace(/^địa chỉ\s*:\s*/, '').split(',')[0].trim();
export const groupKey = s => key(s).replace(/^\d+\s*-\s*/, '');
const RULES = [[/\bss\b|shisha|combo cocktail|\bcbmt\b/, 'cct'], [/mocktail/, 'mocktail'], [/(combo|\bcb\b).*(beer|bia)/, 'cbeer'], [/(combo|\bcb\b).*(rượu|ruou|spirit|wine|vang)/, 'crum'], [/cocktail/, 'cocktail'], [/beer|bia/, 'beer'], [/spirit|rượu mạnh/, 'spirit'],
  [/sparkling|champ/, 'sparkling'], [/wine|vang/, 'wine'], [/coffee|juice|cà phê|nước ép/, 'coffee'], [/soft|nước ngọt|nước suối/, 'soft'], [/food|snack|món ăn|đồ ăn/, 'food'], [/souvenir/, 'souvenir'], [/towel|khăn|phụ thu|khác/, 'other']];
// Nhóm "RƯỢU" của OTR gồm cả rượu mạnh và vang sủi nên phải xét từng món; món không nhận ra thì người import chọn
const LIQUOR = [[/veuve|vernay|tosti|chiarli|lambr?u?sco|prosecco|champ|sparkling|mo[eë]t|chandon|\bcava\b|spumante|\basti\b|\bbrut\b/, 'sparkling'], [/vang|wine|chardon|cabernet|merlot|sauvignon|shiraz|pinot/, 'wine'],
  [/j[aä]ger|jack daniel|olmeca|tequila|cuervo|patr[oó]n|don julio|1800|whisk|macallan|glen|chivas|johnnie|ballantine|jameson|jim beam|singleton|vodka|absolut|grey goose|belvedere|\bgin\b|beefeater|bombay|hendrick|monkey|tanqueray|\brum\b|bacardi|captain morgan|cognac|hennessy|martell|r[eé]my|baileys|kahlua|campari|sambuca|wild turkey|bourbon/, 'spirit']];
// Món bán theo bình luôn là Combo Cocktail, dù CukCuk xếp vào nhóm nào, nếu: ở 1920 và OTR tên bắt đầu bằng "Rượu pha chế"; ở KALA mã món bắt đầu bằng SHI (sau số năm, ví dụ 26-SHI09)
export const groupOf = (o, i) => key(i.unit) === 'bình' && (o === 'KALA' ? /^(\d+\s*-\s*)?SHI/i.test(i.code) : ['1920', 'OTR'].includes(o) && /^rượu pha chế/.test(key(i.name))) ? 'Combo Cocktail' : i.group;
const itemKey = i => /^rượu( sinh nhật)?$/.test(groupKey(i.group)) ? i.group + ' › ' + i.name : i.group;
export const guessGroup = s => { const k = groupKey(s), at = k.indexOf(' › '); if (at >= 0) return LIQUOR.find(([r]) => r.test(k.slice(at + 3)))?.[1] || ''; return RULES.find(([r]) => r.test(k))?.[1] || ''; };
const wineOf = i => /\bred\b|vang đỏ/i.test(i.group) || /RED/i.test(i.code) || /vang đỏ/i.test(i.name) ? 'red' : /\bros[eé]|vang hồng/i.test(i.group) || /ROS/i.test(i.code) || /vang hồng/i.test(i.name) ? 'rose' : /\bwhite\b|vang trắng/i.test(i.group) || /WHI|PRO/i.test(i.code) || /vang trắng|prosecco/i.test(i.name) ? 'white' : '';

// Nhóm của app cho một món: theo ghép tay đã lưu (im: 'outlet|nhóm' → mã), nếu không thì tự nhận theo tên
export const fieldOf = (im, o, i) => { const k = itemKey({ ...i, group: groupOf(o, i) }); return im[o + '|' + groupKey(k)] ?? guessGroup(k); };
// → null nếu không phải báo cáo CukCuk; { kind, d, o, file, ... } nếu đọc được
export function parse(rows, file, outs) {
  const top = rows.slice(0, 12).map(r => (r || []).map(txt).filter(Boolean).join(' ')), title = top.findIndex(s => /^(doanh thu theo (thời gian|mặt hàng)|bảng kê h(óa|oá) đơn|chi tiết doanh thu theo h(óa|oá) đơn và mặt hàng)/i.test(s)); if (title < 0) return null;
  const detail = /^chi tiết/i.test(top[title]), kind = /^bảng kê/i.test(top[title]) ? 'bills' : /thời gian/i.test(top[title]) ? 'hours' : 'items', span = top.join('\n').match(/Từ ngày (\d{1,2}\/\d{1,2}\/\d{4}) đến ngày (\d{1,2}\/\d{1,2}\/\d{4})/i), by = (top.find(s => /thống kê theo/i.test(s)) || '').replace(/.*thống kê theo\s*:\s*/i, '');
  if (!span) throw new Error(`${file}: không thấy dòng "Từ ngày … đến ngày …"`);
  if (span[1] !== span[2]) throw new Error(`${file}: file gồm nhiều ngày (${span[1]} – ${span[2]}). Trên CukCuk hãy xuất từng ngày.`);
  const want = kind === 'hours' ? 'Giờ trong ngày' : 'Tên món'; if (kind !== 'bills' && !detail && !key(by).startsWith(key(want))) throw new Error(`${file}: trên CukCuk hãy chọn "Thống kê theo: ${want}"`);
  const limited = top.join(' ').match(/(Nhóm thực đơn|Loại mặt hàng): (?!Tất cả)([^:]+)/i); if (limited) throw new Error(`${file}: file đang lọc ${limited[1].toLowerCase()}. Hãy xuất với lựa chọn "Tất cả".`);
  const part = (kind === 'bills' || detail) && rows.slice(title, 10).flat().flatMap(v => txt(v).split(';')).map(s => s.trim().match(/^(Hình thức PV|Khu vực|NV thu ngân|NV phục vụ|NVKD|Đối tác giao hàng)\s*:(?!\s*Tất cả)(.+)/i)).find(Boolean); if (part) throw new Error(`${file}: file đang lọc ${part[1]}. Hãy xuất với lựa chọn "Tất cả".`);
  const adr = top.find(s => /^địa chỉ/i.test(s)), o = adr && outs.find(x => x.address && street(x.address) === street(adr))?.id || null, R = { kind, file, d: toDate(span[1]), o, address: adr ? adr.replace(/^địa chỉ\s*:\s*/i, '') : '' };
  if (kind === 'bills') return bills(rows, title, R); if (detail) return details(rows, title, R);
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

const PAYS = [[/tiền mặt/, 'cash'], [/nợ/, 'debt'], [/voucher/, 'voucher'], [/chuyển khoản|qr|momo|zalo|vnpay|ví/, 'trf'], [/./, 'card']];
function bills(rows, title, R) {
  const { file } = R, name = v => key(v).split('(')[0].trim(), h = rows.findIndex((r, i) => i > title && r && r.some(v => /^số h(óa|oá) đơn$/.test(name(v)))); if (h < 0) throw new Error(`${file}: không thấy dòng tiêu đề bảng`);
  const A = (rows[h] || []).map(name), B = (rows[h + 1] || []).map(name), need = (n, i) => { if (i < 0) throw new Error(`${file}: thiếu cột "${n}"`); return i; }, val = v => toNum(v) || 0;
  const cT = need('Giờ vào - ra', A.indexOf('giờ vào - ra')), cN = A.findIndex(x => /^số h(óa|oá) đơn$/.test(x)), cP = need('Số người', A.indexOf('số người')), cG = need('Ghi chú', A.indexOf('ghi chú'));
  const cS = need('Tổng', B.indexOf('tổng')), cV = need('Tiền thuế GTGT', B.indexOf('tiền thuế gtgt')), cF = B.indexOf('tiền phí'), cB = A.indexOf('bàn'), cU = B.indexOf('chưa trả'), p0 = need('Khách hàng/đối tác thanh toán', A.indexOf('khách hàng/đối tác thanh toán')), p1 = A.findIndex((x, i) => i > p0 && x);
  const pays = B.map((x, i) => ({ i, f: x && i >= p0 && (p1 < 0 || i < p1) ? PAYS.find(([r]) => r.test(x))[1] : '' })).filter(x => x.f);
  Object.assign(R, { pos: 0, net: 0, vat: 0, fee: 0, pax: 0, bill: 0, hours: {}, hp: {}, hb: {}, pays: {}, voids: 0, foc: { n: 0, v: 0 }, odd: [], list: [] }); let total = null;
  for (const r of rows.slice(h + 2)) {
    if (!r) continue; const no = txt(r[cN]), v = val(r[cS]); if (!no) { if (toNum(r[cS]) !== null) total = v; continue; }
    const note = txt(r[cG]), tm = txt(r[cT]).match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/), b = { no, table: cB < 0 ? '' : txt(r[cB]), out: tm ? +tm[3] * 60 + +tm[4] : null, v, vat: val(r[cV]), pax: val(r[cP]), owe: cU < 0 ? 0 : val(r[cU]), paid: 0 }; R.list.push(b); // chỉ dùng để dò lỗi, không lưu
    if (/^đã h(ủy|uỷ)/i.test(note)) { b.void = 1; b.foc = /\bFOC\b/i.test(note); R.voids++; if (/\bFOC\b/i.test(note)) { R.foc.n++; R.foc.v += v; } continue; }
    const t = +(txt(r[cT]).match(/^(\d{1,2}):\d{2}/)?.[1] ?? NaN); if (!(t >= 0 && t < 24)) throw new Error(`${file}: không đọc được giờ vào của hoá đơn ${no}`);
    const pax = val(r[cP]); let paid = 0; R.pos += v; R.vat += val(r[cV]); if (cF >= 0) R.fee += val(r[cF]); R.pax += pax; R.bill++;
    R.hours[t] = (R.hours[t] || 0) + v; R.hp[t] = (R.hp[t] || 0) + pax; R.hb[t] = (R.hb[t] || 0) + 1;
    for (const p of pays) { const m = val(r[p.i]); if (m) { R.pays[p.f] = (R.pays[p.f] || 0) + m; paid += m; } } b.paid = paid; if (Math.abs(paid - v) >= 1) R.odd.push([no, paid - v]);
  }
  if (!R.bill) throw new Error(`${file}: không có hoá đơn nào`); if (total !== null && Math.abs(total - R.pos) > 1) throw new Error(`${file}: tổng các hoá đơn không khớp dòng tổng của CukCuk`);
  R.net = R.pos - R.vat; return R;
}

// Mỗi hoá đơn có một dòng tổng (không có tên món) rồi tới các dòng món. Cột Khách hàng không được đọc
function details(rows, title, R) {
  const { file } = R, name = v => key(v).split('(')[0].trim(), h = rows.findIndex((r, i) => i > title && r && r.some(v => /^số h(óa|oá) đơn$/.test(name(v)))); if (h < 0) throw new Error(`${file}: không thấy dòng tiêu đề bảng`);
  const N = [0, 1].map(k => Array.from(rows[h + k] || [], name)), col = n => { for (const l of N) { const i = l.indexOf(n); if (i >= 0) return i; } return -1; }, need = n => { const i = col(n); if (i < 0) throw new Error(`${file}: thiếu cột "${n}"`); return i; }, val = v => toNum(v) || 0;
  const cN = N[0].findIndex(x => /^số h(óa|oá) đơn$/.test(x)), cT = need('giờ vào - ra'), cM = need('tên món'), cQ = need('sl bán'), cS = need('tổng'), cA = need('tiền hàng'), cV = need('tiền thuế gtgt'), cK = need('khuyến mại'), cG = need('nhóm thực đơn'), cP = need('số người'), cC = col('mã món'), cU = col('đvt'), cF = col('tiền phí'), cB = col('bàn');
  Object.assign(R, { detail: true, pos: 0, net: 0, vat: 0, fee: 0, pax: 0, bill: 0, hours: {}, hp: {}, hb: {}, list: [] }); const M = new Map(), at = r => { const m = txt(r[cT]).match(/^(\d{1,2}):\d{2}/); return m && +m[1] < 24 ? +m[1] : null; }; let total = null, goods = 0, t0 = null;
  for (const r of rows.slice(h + 2)) {
    if (!r) continue; const no = txt(r[cN]), v = val(r[cS]), dish = txt(r[cM]); if (!no && !dish) { if (toNum(r[cS]) !== null) total = [v, val(r[cA])]; continue; }
    if (dish) { const i = { code: cC < 0 ? '' : txt(r[cC]), name: dish, unit: cU < 0 ? '' : txt(r[cU]), group: txt(r[cG]) }, k = JSON.stringify(i), c = M.get(k) || M.set(k, { ...i, qty: 0, amount: 0, disc: 0, hrs: {} }).get(k), q = at(r) ?? t0, x = q === null ? null : c.hrs[q] ||= [0, 0]; if (x) { x[0] += val(r[cQ]); x[1] += val(r[cA]); } /* giờ khách vào */ c.qty += val(r[cQ]); c.amount += val(r[cA]); c.disc += Math.abs(val(r[cK])); goods += val(r[cA]); continue; }
    const tm = txt(r[cT]).match(/(\d{1,2}):(\d{2})(?:\s*-\s*(\d{1,2}):(\d{2}))?/), t = tm ? +tm[1] : NaN; if (!(t >= 0 && t < 24)) throw new Error(`${file}: không đọc được giờ vào của hoá đơn ${no}`); t0 = t;
    const b = { no, table: cB < 0 ? '' : txt(r[cB]), out: tm[3] ? +tm[3] * 60 + +tm[4] : null, v, vat: val(r[cV]), pax: val(r[cP]) }; R.list.push(b);
    R.pos += v; R.vat += b.vat; if (cF >= 0) R.fee += val(r[cF]); R.pax += b.pax; R.bill++; R.hours[t] = (R.hours[t] || 0) + v; R.hp[t] = (R.hp[t] || 0) + b.pax; R.hb[t] = (R.hb[t] || 0) + 1;
  }
  if (!R.bill) throw new Error(`${file}: không có hoá đơn nào`); if (total && (Math.abs(total[0] - R.pos) > 1 || Math.abs(total[1] - goods) > 1)) throw new Error(`${file}: tổng các hoá đơn không khớp dòng tổng của CukCuk`);
  R.net = R.pos - R.vat; R.items = [...M.values()]; return R;
}

// Gộp các file theo outlet và ngày. pick(o, nhóm) → mã nhóm của app, '-' là không tính
export function combine(files, pick, outOf) {
  const M = new Map(), lost = new Set();
  for (const f of files) {
    if (!f.o) continue; const k = f.o + '|' + f.d, r = M.get(k) || M.set(k, { o: f.o, d: f.d, files: [], notes: [], errs: [], data: {} }).get(k); r.files.push(f.kind);
    if (f.kind === 'hours') { if (r.hours) r.errs.push('Có 2 file theo thời gian'); r.hours = f; }
    else if (f.kind === 'bills') { if (r.bills) r.errs.push('Có 2 bảng kê hoá đơn'); r.bills = f; }
    else if (r.items && !r.items.detail !== !f.detail) { if (f.detail) r.items = f; } // có file chi tiết thì bỏ file theo món cũ
    else { if (r.items) r.errs.push(f.detail ? 'Có 2 file chi tiết' : 'Có 2 file theo món'); r.items = f; }
  }
  // CukCuk cắt file theo món lúc 0h: món của hoá đơn sau 0h nằm trong file ngày hôm sau. Chỉ gộp khi hai số khớp đúng
  const total = r => r.items.items.reduce((s, i) => pick(r.o, itemKey({ ...i, group: groupOf(r.o, i) })) === '-' ? s : s + i.amount - i.disc, 0);
  for (const r of [...M.values()]) {
    if (!r.items || !r.bills || r.items.detail) continue; const nk = r.o + '|' + addDays(r.d, 1), x = M.get(nk), lack = r.bills.net - total(r); if (!x?.items || x.items.detail || x.bills || x.hours || x.errs.length || !(lack > 1000) || Math.abs(lack - total(x)) > 10) continue;
    const L = new Map(); for (const i of [...r.items.items, ...x.items.items]) { const q = JSON.stringify([i.code, i.name, i.unit, i.group]), c = L.get(q); L.set(q, c ? { ...c, qty: c.qty + i.qty, amount: c.amount + i.amount, disc: c.disc + i.disc } : i); }
    r.items = { ...r.items, items: [...L.values()] }; r.notes.push(`Đã gộp ${Math.round(lack).toLocaleString('vi-VN')} ₫ món sau 0h từ file ngày ${x.d.slice(8)}/${x.d.slice(5, 7)}`); M.delete(nk);
  }
  for (const r of M.values()) {
    if (r.items?.detail && !r.bills) {
      const b = r.items; delete r.hours; Object.assign(r.data, { pos: Math.round(b.pos), vat: Math.round(b.vat), pax: Math.round(b.pax), bill: b.bill }); for (const [p, m] of [['h_', b.hours], ['hp_', b.hp], ['hb_', b.hb]]) for (const k in m) r.data[p + k] = Math.round(m[k]);
    }
    if (r.hours) { const h = r.hours; r.data.pos = Math.round(h.pos); r.data.vat = Math.round(h.vat); for (const k in h.hours) r.data['h_' + k] = Math.round(h.hours[k]); if (h.partner) r.notes.push('Chiết khấu đối tác giao hàng ' + Math.round(h.partner).toLocaleString('vi-VN') + ' ₫'); }
    if (r.hours && !r.bills) r.notes.push('Giờ tính theo lúc thanh toán, nên dùng bảng kê hoá đơn');
    if (r.bills) {
      const b = r.bills, vn = v => Math.round(Math.abs(v)).toLocaleString('vi-VN') + ' ₫'; Object.assign(r.data, { pos: Math.round(b.pos), vat: Math.round(b.vat), pax: Math.round(b.pax), bill: b.bill, focv: Math.round(b.foc.v), focn: b.foc.n }); for (const k in r.data) if (/^h_/.test(k)) delete r.data[k];
      for (const [p, m] of [['h_', b.hours], ['hp_', b.hp], ['hb_', b.hb]]) for (const k in m) r.data[p + k] = Math.round(m[k]); for (const k of ['cash', 'trf', 'card', 'debt']) if (b.pays[k]) r.data[k] = Math.round(b.pays[k]);
      if (r.hours && Math.abs(r.hours.pos - b.pos) > 1) r.notes.push('Bảng kê và file theo thời gian lệch ' + vn(b.pos - r.hours.pos));
      if (b.pays.voucher) r.notes.push('Voucher ' + vn(b.pays.voucher) + ' chưa tính vào thanh toán'); if (b.fee) r.notes.push('CukCuk có tiền phí ' + vn(b.fee));
      for (const [no, v] of b.odd.slice(0, 3)) r.notes.push(`Hoá đơn ${no} thu ${v > 0 ? 'dư' : 'thiếu'} ${vn(v)}`); if (b.odd.length > 3) r.notes.push(`Còn ${b.odd.length - 3} hoá đơn khác thu lệch`);
      if (b.foc.n) r.notes.push(`${b.foc.n} hoá đơn FOC đã huỷ, ${vn(b.foc.v)}`);
    }
    if (r.items) {
      const g = {}, wine = { red: 0, white: 0, rose: 0 }; let disc = 0, plain = true;
      for (const i of r.items.items) { const ik = itemKey({ ...i, group: groupOf(r.o, i) }), t = pick(r.o, ik); if (t === '-') continue; if (!t) { if (i.amount || i.disc) lost.add(ik); continue; } g[t] = (g[t] || 0) + Math.round(i.amount); disc += i.disc; if (t === 'wine' && i.amount) { const w = wineOf(i); if (w) wine[w] += Math.round(i.amount); else plain = false; } }
      if (outOf(r.o).wine_detail && plain) for (const w in wine) if (wine[w]) g[w] = wine[w];
      for (const k in g) if (!g[k]) delete g[k]; r.data.g = g; r.data.disc = Math.round(disc);
    }
    const by = r.bills || r.hours; if (by && r.items) { const a = GROUPS.reduce((s, x) => s + (r.data.g[x.id] || 0), 0) - r.data.disc; if (Math.abs(a - by.net) > 1000) r.notes.push(`${r.items.detail ? 'File chi tiết' : 'File theo món'} và ${r.bills ? 'bảng kê hoá đơn' : 'file theo thời gian'} lệch ` + Math.round(a - by.net).toLocaleString('vi-VN') + ' ₫'); }
  }
  return { recs: [...M.values()].sort((a, b) => a.o.localeCompare(b.o) || a.d.localeCompare(b.d)), lost: [...lost] };
}
// Ghép với số đã có: file có mục nào thì thay mục đó, còn lại giữ như đã nhập. Khoản Chi đã nhập được trừ khỏi tiền mặt
export function join(cur, r) {
  // Đã có giờ khách vào từ bảng kê thì không để file theo thời gian ghi đè bằng giờ thanh toán
  if (r.hours && !r.bills && cur && hasHours(cur, 'hp_')) r = { ...r, hours: null, data: Object.fromEntries(Object.entries(r.data).filter(([k]) => !isCa(k))) };
  const old = Object.fromEntries(Object.entries(cur || {}).filter(([k]) => !(!r.bills && r.items?.detail ? isCa(k) : r.bills ? isCa(k) || ['card', 'trf', 'cardtrf', 'cash', 'debt'].includes(k) : r.hours && /^[ch]_/.test(k)))), data = { ...old, ...r.data, g: r.data.g || cur?.g || {} };
  if (r.items && data.sur > 0 && data.g.other === data.sur) delete data.sur; // file theo món đã có phụ thu trong nhóm Khác
  if (r.bills && data.exp > 0 && data.cash >= data.exp) data.cash -= data.exp;
  for (const k in data) if (data[k] === 0) delete data[k]; return data;
}
