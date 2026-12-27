// Đọc file Excel/CSV thành các dòng số liệu theo ngày. Chỉ đọc giá trị, không chạy công thức hay macro.
import { GROUPS, daysIn, addDays, computeDay, shiftsOf, shiftAt, isCa, DAY0 } from './calc.js';
export const FIELDS = [
  ...GROUPS.flatMap(g => g.id === 'wine' ? [[g.id, g.name], ['red', 'Vang đỏ'], ['white', 'Vang trắng'], ['rose', 'Vang hồng']] : [[g.id, g.name]]).map(([id, name]) => ({ id, name, g: 1 })),
  ...[['disc', 'Giảm giá'], ['foc', 'FOC'], ['sur', 'Phụ thu'], ['svc', 'Phí dịch vụ (SVC)'], ['vat', 'VAT'], ['pos', 'DT++ (POS)'], ['pax', 'Pax'], ['bill', 'Bill'], 
    ['card', 'Thẻ'], ['trf', 'Chuyển khoản'], ['cardtrf', 'Thẻ/CK'], ['cash', 'Tiền mặt'], ['debt', 'Công nợ'], ['exp', 'Chi']].map(([id, name]) => ({ id, name })),
  ...[['weather', 'Thời tiết'], ['staff', 'Nhân sự'], ['tech', 'Kỹ thuật'], ['tech_d', 'Mô tả kỹ thuật'], ['show', 'Trình diễn'], ['show_d', 'Mô tả trình diễn'], ['complaint', 'Phàn nàn khách'], ['complaint_d', 'Mô tả phàn nàn'], ['incident', 'Sự cố khách'], ['incident_d', 'Mô tả sự cố'],
    ['goods', 'Hàng hóa/MS'], ['goods_d', 'Mô tả hàng hóa'], ['event', 'Loại sự kiện'], ['event_d', 'Mô tả sự kiện'], ['note', 'Diễn biến'], ['urgent', 'Đề xuất khẩn'], ['owner', 'Người phụ trách'], ['due', 'Hạn xử lý'], ['ustatus', 'Trạng thái xử lý']].map(([id, name]) => ({ id, name, ops: 1 }))
];
const F = Object.fromEntries(FIELDS.map(f => [f.id, f]));
const SYN = {
  date: ['ngày', 'ngày bán', 'ngày hoá đơn', 'ngày hóa đơn', 'ngày ct', 'thời gian', 'date'], outlet: ['outlet', 'nhà hàng', 'chi nhánh', 'cửa hàng', 'tên nhà hàng'],
  time: ['giờ', 'giờ vào', 'giờ ra', 'giờ bán', 'giờ thanh toán', 'giờ hoá đơn', 'giờ hóa đơn', 'giờ in', 'giờ in hoá đơn', 'giờ in hóa đơn'], shift: ['ca', 'tên ca', 'ca làm việc', 'ca bán hàng'],
  item: ['nhóm hàng', 'nhóm thực đơn', 'nhóm món', 'mặt hàng', 'tên món', 'món', 'tên mặt hàng', 'tên hàng hoá', 'tên hàng hóa'], amount: ['thành tiền', 'doanh thu', 'tiền hàng', 'tổng tiền hàng', 'doanh số'], billno: ['số hoá đơn', 'số hóa đơn', 'số hđ', 'mã hoá đơn', 'mã hóa đơn'],
  wine: ['wine (tự cộng đỏ+trắng+hồng)'], crum: ['combo ruou', 'combo spirit'], cct: ['combo cocktail ss', 'shisha', 'cocktail ss'], sparkling: ['sparkling', 'champagne'], coffee: ['coffee', 'juice'], disc: ['khuyến mại', 'khuyến mãi', 'chiết khấu', 'tiền giảm giá'], sur: ['tiền phụ thu'], svc: ['svc (pos)', 'phí dịch vụ', 'tiền phí dịch vụ', 'svc'], vat: ['vat (pos)', 'thuế gtgt', 'tiền thuế', 'tiền thuế gtgt', 'thuế'],
  pos: ['dt++', 'tổng thanh toán', 'tổng tiền thanh toán', 'tổng cộng', 'thực thu'], pax: ['số khách', 'lượng khách', 'khách'], bill: ['số bill', 'số lượng hoá đơn', 'số lượng hóa đơn', 'sl hoá đơn', 'sl hóa đơn'],
  trf: ['ck'], card: ['tiền thẻ', 'thanh toán thẻ'], cash: ['tm'], debt: ['ghi nợ', 'còn nợ'], tech_d: ['mô tả kt'], show_d: ['mô tả td'], complaint_d: ['mô tả pn'], incident_d: ['mô tả sc'], goods_d: ['mô tả hh'], note: ['sự kiện/khác'], event_d: ['tên sự kiện']
};
export const key = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const LOOK = {}; for (const f of FIELDS) LOOK[key(f.name)] = f.id; for (const k in SYN) for (const s of SYN[k]) LOOK[key(s)] ??= k;
export const guess = h => LOOK[key(h)] || '';
// Tên nhóm hàng hiển thị thống nhất
export const clean = s => String(s).normalize('NFC').replace(/cocktail\s+ss(?![\p{L}\d])/giu, 'Combo Cocktail').replace(/(?<![\p{L}\d])shisha(?![\p{L}\d])/giu, 'Combo Cocktail').replace(/(?<![\p{L}\d])SS(?![\p{L}\d])/gu, 'Combo Cocktail').trim();
export function toNum(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null; if (v == null) return null;
  let s = String(v).replace(/[\s₫đ]/gi, ''); if (!s || s === '-' || s === '–') return null; const pc = s.endsWith('%'); if (pc) s = s.slice(0, -1);
  if (/^-?\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); else if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(,\d{3})+\.\d+$/.test(s)) s = s.replace(/,/g, ''); else s = s.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}
const p2 = n => String(n).padStart(2, '0'), valid = (y, m, d) => y >= 2020 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y + '-' + p2(m)) ? `${y}-${p2(m)}-${p2(d)}` : null;
export function toDate(v) {
  if (typeof v === 'number' && v > 43000 && v < 80000) return new Date(Math.round((Math.floor(v) - 25569) * 864e5)).toISOString().slice(0, 10);
  if (v instanceof Date) return valid(v.getFullYear(), v.getMonth() + 1, v.getDate()); const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return valid(+m[1], +m[2], +m[3]); m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/); return m ? valid(+m[3], +m[2], +m[1]) : null;
}
// Giờ trong ngày (phút). Số Excel lấy phần lẻ, chữ lấy hh:mm
export function toMin(v) {
  if (typeof v === 'number') return isFinite(v) && v >= 0 ? Math.round((v % 1) * 1440) % 1440 : null; if (v instanceof Date) return v.getHours() * 60 + v.getMinutes();
  const m = String(v ?? '').match(/(?:^|[\sT])(\d{1,2})[:h](\d{2})(?::\d{2})?\s*(am|pm|sa|ch)?/i); if (!m) return null; let h = +m[1]; const p = (m[3] || '').toLowerCase(); if ((p === 'pm' || p === 'ch') && h < 12) h += 12; if ((p === 'am' || p === 'sa') && h === 12) h = 0; return h < 24 && +m[2] < 60 ? h * 60 + +m[2] : null;
}
const inDate = v => typeof v === 'number' && Number.isInteger(v) ? null : toMin(v);
// Tìm sheet và dòng tiêu đề phù hợp nhất
export function scan(XLSX, wb) {
  let best = null;
  for (const name of wb.SheetNames) {
    if (wb.Workbook?.Sheets?.find(s => s.name === name)?.Hidden) continue; const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: null, blankrows: true });
    for (let r = 0; r < Math.min(rows.length, 30); r++) { if (!rows.slice(r + 1).some(x => x?.some(v => v !== null && v !== ''))) break; const h = (rows[r] || []).map(guess), k = new Set(h.filter(Boolean)).size + (h.includes('date') ? 3 : 0) + (/NHAP_LIEU/.test(name) ? 1 : 0); if (k >= 3 && (!best || k > best.k)) best = { k, name, r, rows }; }
  }
  if (!best) return null; const head = best.rows[best.r].map(x => x == null ? '' : String(x).replace(/\s+/g, ' ').trim());
  const report = /NHAP_LIEU/.test(best.name) && key(head[0]) === 'stt', seen = new Set(), map = head.map(h => { const g = guess(h); if (!g || seen.has(g)) return ''; seen.add(g); return g; });
  const long = map.includes('item') && map.includes('amount'); if (!long) map.forEach((m, i) => { if (m === 'item' || m === 'amount') map[i] = ''; });
  return { sheet: best.name, head, map, rows: best.rows.slice(best.r + 1).filter(r => r && r.some(v => v !== null && v !== '')), kind: report ? 'report' : long ? 'items' : 'daily', title: best.rows.slice(0, best.r).flat().filter(Boolean).map(String).join(' ') };
}
export const outletOf = (s, outs) => { const k = key(s); return outs.find(o => key(o.id) === k || key(o.name) === k)?.id || (/kal/.test(k) ? 'KALA' : /1920/.test(k) ? '1920' : /radio|otr/.test(k) ? 'OTR' : null); };
export const items = (sc, map = sc.map) => { const i = map.indexOf('item'); return i < 0 ? [] : [...new Set(sc.rows.map(r => key(r[i])).filter(Boolean))]; };
// → { recs: [{o,d,data,ops,notes}], errors: [] }
export function build(sc, { map = sc.map, outlet, outs, itemMap = {}, sum = sc.kind !== 'report', roll = true }) {
  const ix = {}; map.forEach((m, i) => { if (m && ix[m] === undefined) ix[m] = i; }); const errors = []; if (ix.date === undefined) return { recs: [], errors: ['Chưa ghép cột Ngày'] };
  const R = new Map(); let ds = sc.rows.map(r => toDate(r[ix.date]));
  const cnt = {}; ds.forEach(d => { if (d) cnt[d.slice(0, 7)] = (cnt[d.slice(0, 7)] || 0) + 1; }); const main = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
  let times = sc.kind === 'report' ? [] : sc.rows.map(r => ix.time !== undefined ? toMin(r[ix.time])  : inDate(r[ix.date]));
  if (ix.time === undefined && times.every(m => !m)) times = []; // cột ngày xuất kèm 00:00 không phải giờ hoá đơn
  const timed = times.some(m => m !== null), O = id => outs.find(x => x.id === id);
  sc.rows.forEach((r, i) => {
    let d = ds[i]; const notes = [];
    if (!d) return; if (sc.kind === 'report' && main && d.slice(0, 7) !== main) { const s = `${d.slice(0, 4)}-${d.slice(8)}-${d.slice(5, 7)}`; if (s.slice(0, 7) === main && !ds.includes(s)) { d = s; notes.push('Đã sửa ngày đảo tháng'); } else { errors.push(`Dòng ${i + 1}: ngày ${d} sai kỳ`); return; } }
    let o = outlet; if (ix.outlet !== undefined && r[ix.outlet] != null && r[ix.outlet] !== '') { o = outletOf(r[ix.outlet], outs); if (!o) { errors.push(`Dòng ${i + 1}: không nhận ra outlet "${r[ix.outlet]}"`); return; } }
    if (!o) { errors.push(`Dòng ${i + 1}: chưa chọn outlet`); return; }
    const min = times[i] ?? null, late = min !== null && min < DAY0 && roll; if (late) d = addDays(d, -1); // sau 0 giờ vẫn thuộc ngày kinh doanh hôm trước
    const k = o + '|' + d; let rec = R.get(k);
    if (rec && !sum) { errors.push(`Trùng ngày ${d} ở ${o}`); return; } if (!rec) R.set(k, rec = { o, d, data: { g: {} }, ops: {}, notes: [], bills: new Set(), ca: {}, seen: new Map(), miss: 0, early: false, late: false }); rec.notes.push(...notes); rec[late ? 'late' : 'early'] = true; let took = 0;
    const add = (f, v) => { if (v == null) return; if (v < 0) { if (['disc', 'foc'].includes(f.id)) v = -v; else { errors.push(`${f.name} âm ở ${o} ${d}`); return; } } const t = f.g ? rec.data.g : rec.data; v = Math.round(v); t[f.id] = (t[f.id] || 0) + v; if (f.id === 'pos' || (f.g && ix.pos === undefined && !(ix.wine !== undefined && ['red', 'white', 'rose'].includes(f.id)))) took += v; };
    if (ix.billno !== undefined && r[ix.billno]) rec.bills.add(String(r[ix.billno]));
    if (ix.item !== undefined && r[ix.item]) { const f = F[itemMap[o + '|' + key(r[ix.item])] || itemMap[key(r[ix.item])]]; if (f?.g) add(f, toNum(r[ix.amount])); }
    for (const f of FIELDS) { const c = ix[f.id]; if (c === undefined) continue; const v = r[c]; if (v == null || v === '') continue; if (f.ops) rec.ops[f.id] = f.id === 'due' ? toDate(v) || '' : clean(v); else { const q = toNum(v); if (q === null) errors.push(`${f.name} không phải số ở ${o} ${d}: "${String(v).slice(0, 30)}"`); else add(f, q); } }
    // Chia theo ca: theo cột Ca, hoặc theo giờ hoá đơn. Một hoá đơn chỉ thuộc một ca
    let s = null; const no = ix.billno !== undefined && r[ix.billno] ? String(r[ix.billno]) : null, out = O(o);
    if (ix.shift !== undefined && r[ix.shift]) { const q = key(r[ix.shift]).replace(/^ca /, ''); s = shiftsOf(out).find(x => key(x.name).replace(/^ca /, '') === q); if (!s) errors.push(`Dòng ${i + 1}: ${out.name} không có ca "${String(r[ix.shift]).slice(0, 30)}"`); }
    else if (no && rec.seen.has(no)) s = rec.seen.get(no); else if (min !== null) s = shiftAt(out, min);
    if (no && !rec.seen.has(no)) rec.seen.set(no, s); if (!s) { if (timed || ix.shift !== undefined) rec.miss += took; return; }
    const c = rec.ca[s.id] ||= { v: 0, pax: 0, bill: 0, nos: new Set() }; c.v += took; if (ix.pax !== undefined) c.pax += toNum(r[ix.pax]) || 0; if (ix.bill !== undefined) c.bill += toNum(r[ix.bill]) || 0; if (no) c.nos.add(no);
  });
  const firstD = {}, lastD = {}, anyLate = {}; for (const x of R.values()) { if (!(x.d < lastD[x.o])) lastD[x.o] = x.d; if (!(x.d > firstD[x.o])) firstD[x.o] = x.d; anyLate[x.o] ||= x.late; }
  const recs = []; for (const x of R.values()) {
    if (x.late && !x.early && x.d === firstD[x.o]) x.part = true; else if (anyLate[x.o] && !x.late && x.d === lastD[x.o]) x.notes.push('Có thể thiếu hoá đơn sau 0 giờ');
    const g = x.data.g; if (!Object.values(g).some(v => v > 0) && !(x.data.pos > 0)) continue; if (x.bills.size && !x.data.bill) x.data.bill = x.bills.size; delete x.bills;
    const w = (g.red || 0) + (g.white || 0) + (g.rose || 0); if (w && !g.wine) g.wine = w; for (const t of [g, x.data]) for (const k in t) if (t[k] === 0) delete t[k];
    const cs = Object.entries(x.ca), tot = cs.reduce((s, [, c]) => s + c.v, 0) + x.miss;
    if (cs.length && tot > 0) { // tiền theo ca quy về DT++ của ngày
      const dt = computeDay(x.data, O(x.o)).dt, big = cs.reduce((a, b) => b[1].v > a[1].v ? b : a)[0]; let sum = 0;
      for (const [id, c] of cs) { const v = Math.round(c.v / tot * dt); if (v > 0) x.data['c_' + id] = v; sum += Math.max(0, v); const b = c.bill || c.nos.size; if (c.pax > 0) x.data['cp_' + id] = Math.round(c.pax); if (b) x.data['cb_' + id] = b; }
      if (x.miss) x.notes.push('Ngoài khung ca ' + Math.round(x.miss / tot * dt).toLocaleString('vi-VN') + ' ₫'); else if (sum !== dt && x.data['c_' + big]) x.data['c_' + big] += dt - sum;
    }
    for (const k of ['ca', 'seen', 'miss', 'early', 'late']) delete x[k];
    if (!x.ops.urgent || /^không có$/i.test(x.ops.urgent)) for (const k of ['urgent', 'owner', 'due', 'ustatus']) delete x.ops[k];
    for (const k in x.ops) if (k.endsWith('_d') && /^(không có|đầy đủ)$/i.test(x.ops[k])) delete x.ops[k]; recs.push(x);
  }
  return { recs: recs.sort((a, b) => a.o.localeCompare(b.o) || a.d.localeCompare(b.d)), errors, timed };
}
// Trộn với số đã có
export function merge(cur, curOps, rec, mode) {
  const data = { ...rec.data, g: { ...rec.data.g } }, ops = { ...(curOps || {}), ...rec.ops }; if (!cur) return { data, ops };
  const ca = d => Object.keys(d).some(isCa), noCa = d => Object.fromEntries(Object.entries(d).filter(([k]) => !isCa(k)));
  if (mode === 'fill') { const base = ca(cur.data) ? { ...noCa(data), g: data.g } : data, o = { ...base, ...clr(cur.data), g: { ...data.g, ...clr(cur.data.g) } }; return { data: o, ops: { ...rec.ops, ...(curOps || {}) } }; }
  return { data: { ...(ca(data) ? noCa(cur.data) : cur.data), ...data, g: Object.keys(data.g).length ? data.g : cur.data.g }, ops };
}
const clr = o => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => k !== 'g' && v !== null && v !== 0 && v !== ''));
