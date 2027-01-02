import { FIELDS, scan, build, merge, items, guess, outletOf, key, clean } from '../importer.js';
import { parse, combine, join, groupKey, groupOf, guessGroup } from '../cukcuk.js';
import { GROUPS, shiftsOf, OUT, hasHours, hourAt, gross, hours, computeDay, checks, period, range, addDays, dow, todayVN, TYPES } from '../calc.js';
import { esc, num, pct, dmy, dm, time, DOW, short } from '../fmt.js';
import { files } from '../diagnose.js'; import { found } from './found.js';
import { $, $$, card, chip, toast, busy, lib, download, dialog } from '../ui.js';
let W = null; // trạng thái import đang làm
export default function (el, S) {
  const im = S.can('import'), ex = S.can('export');
  el.innerHTML = `<div class="grid">${im ? `<div id="imp"></div>` : ''}${ex ? `<div class="s6">${card('Xuất báo cáo kỳ', `<div class="form"><label class="fld">Outlet<select id="xo">${S.ids().length > 1 ? '<option value="ALL">Tất cả</option>' : ''}${S.ids().map(o => `<option value="${o}">${esc(S.D.out[o].name)}</option>`).join('')}</select></label><label class="fld">Từ ngày<input type="date" id="xa" value="${period('month', S.q.d).from}"></label><label class="fld">Đến ngày<input type="date" id="xb" value="${[period('month', S.q.d).to, todayVN()].sort()[0]}"></label></div><div class="tools" style="margin-top:16px"><button class="btn primary" data-x="rep">Báo cáo Excel</button><button class="btn" data-x="raw">Dữ liệu nhập liệu</button></div>`)}</div>` : ''}${im ? `<div class="${ex ? 's6' : ''}">${card('Lịch sử import', '<div id="hist"><p class="empty">…</p></div>')}</div>` : ''}</div>`;
  if (im) { drawImp(el, S); hist(el, S); }
  for (const b of $$('[data-x]', el)) b.onclick = () => busy(b, async () => { const a = $('#xa').value, z = $('#xb').value, o = $('#xo').value; if (!a || !z || a > z) throw new Error('Khoảng ngày chưa đúng'); if (range(a, z).length > 1100) throw new Error('Khoảng ngày tối đa 3 năm'); await lib('vendor/exceljs.min.js'); await (b.dataset.x === 'rep' ? report : raw)(S, o === 'ALL' ? S.ids() : [o], a, z, o); });
}
async function hist(el, S) {
  try { const L = await S.api.imports(), h = $('#hist', el); if (!h) return;
    h.innerHTML = L.length ? `<div class="scroll"><table><tbody>${L.map(x => `<tr><td class="l wrap">${esc(x.file)}<br><span class="muted">${time(x.at)} · ${esc(x.outlets.join(', '))} · ${x.days} ngày</span></td><td>${x.undone_at ? chip('Đã hoàn tác') : `<button class="btn tiny" data-undo="${x.id}">Hoàn tác</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Chưa có lần import nào</p>';
    for (const b of $$('[data-undo]', h)) b.onclick = async () => { if (await dialog('Hoàn tác import', '<p>Số liệu trở về trước lần import này. Ngày đã sửa hoặc đã duyệt sau đó được giữ nguyên.</p>', { ok: 'Hoàn tác', danger: 1 })) busy(b, async () => { const r = await S.api.undoImport(b.dataset.undo); toast(`Đã hoàn tác ${r.done} ngày` + (r.skipped ? `, giữ nguyên ${r.skipped} ngày` : '')); await S.refresh(); }); };
  } catch (e) { const h = $('#hist', el); if (h) h.innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
}
function drawImp(el, S) {
  const box = $('#imp', el), outs = S.ids().filter(o => S.can('import', o));
  if (W?.cuk) return drawCuk(box, el, S, outs);
  if (!W) {
    box.innerHTML = card('Import từ CukCuk hoặc Excel', `<label class="drop"><input type="file" accept=".xlsx,.xls,.csv" multiple>Chọn file hoặc kéo thả vào đây<br><span class="muted">Bảng kê hoá đơn và Chi tiết doanh thu theo hoá đơn và mặt hàng của CukCuk, chọn nhiều file một lúc</span></label>`, { tools: '<button class="btn tiny" data-tpl>Tải form mẫu</button>' });
    const d = $('.drop', box), go = fs => fs.length && busy(null, () => readAll([...fs], el, S)); $('input', d).onchange = e => go(e.target.files);
    d.ondragover = e => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over'); d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); go(e.dataTransfer.files); };
    $('[data-tpl]', box).onclick = e => busy(e.target, async () => { await lib('vendor/exceljs.min.js'); await template(S); }); return;
  }
  const { sc } = W, im = Object.fromEntries(S.raw.itemMap.map(m => [m.o + '|' + m.key, m.field])), its = sc.kind === 'items' ? items(sc, W.map) : [], hasO = W.map.includes('outlet');
  const IM = {}; for (const k of its) { const g = W.im[k] ?? im[(W.o || '') + '|' + k] ?? guess(k); IM[k] = GROUPS.some(x => x.id === g) || ['red', 'white', 'rose'].includes(g) || g === '-' ? g : ''; }
  const lost = its.filter(k => !IM[k]), B = W.o || hasO ? build(sc, { map: W.map, outlet: W.o, outs: outs.map(o => S.D.out[o]), itemMap: IM, sum: W.sum, roll: W.roll }) : { recs: [], errors: ['Chưa chọn outlet'] };
  const P = B.recs.map(r => { const cur = S.D.rec(r.o, r.d), co = S.D.ops.get(r.o + '|' + r.d), m = merge(cur, co, r, W.mode), lock = cur?.status === 'approved', no = !S.can('import', r.o), k = checks({ data: m.data }, S.D.out[r.o], { d: r.d }), same = cur && JSON.stringify(srt(cur.data)) === JSON.stringify(srt(m.data)) && JSON.stringify(srt(co || {})) === JSON.stringify(srt(m.ops)); return { r, cur, m, k, empty: !k0(m.data), st: no ? ['Không có quyền', 'bad'] : r.d > todayVN() ? ['Ngày tương lai', 'bad'] : r.part ? ['Thiếu hoá đơn trước 0 giờ, bỏ qua', 'warn'] : lock ? ['Đã duyệt, bỏ qua', ''] : same ? ['Không đổi', ''] : cur ? W.mode === 'skip' ? ['Đã có, bỏ qua', ''] : ['Cập nhật', 'info'] : ['Thêm mới', 'good'] }; });
  const Q = P.filter(p => ['Cập nhật', 'Thêm mới'].includes(p.st[0])), opt = (v, xs) => xs.map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${esc(b)}</option>`).join('');
  const colOpt = [['', 'Bỏ qua'], ['date', 'Ngày'], ['outlet', 'Outlet'], ['item', 'Mặt hàng / nhóm'], ['amount', 'Thành tiền'], ['billno', 'Số hoá đơn'], ['time', 'Giờ'], ['shift', 'Ca'], ...FIELDS.map(f => [f.id, f.name])];
  box.innerHTML = card(W.file, `<div class="form"><label class="fld">Outlet<select data-k="o" ${hasO ? 'disabled' : ''}>${opt(W.o || '', [['', hasO ? 'Theo cột trong file' : 'Chọn outlet'], ...outs.map(o => [o, S.D.out[o].name])])}</select></label><label class="fld">Ngày đã có số<select data-k="mode">${opt(W.mode, [['over', 'Ghi đè'], ['fill', 'Chỉ điền ô trống'], ['skip', 'Bỏ qua']])}</select></label><label class="fld">Nhiều dòng cùng ngày<select data-k="sum">${opt(W.sum ? '1' : '0', [['1', 'Cộng dồn'], ['0', 'Báo lỗi']])}</select></label>${B.timed ? `<label class="fld">Hoá đơn 00:00 – 04:59<select data-k="roll">${opt(W.roll ? '1' : '0', [['1', 'Tính vào ngày hôm trước'], ['0', 'Giữ ngày trong file']])}</select></label>` : ''}</div>
  <details style="margin-top:16px" ${W.map.includes('date') ? '' : 'open'}><summary>Ghép cột (${W.map.filter(Boolean).length}/${sc.head.filter(Boolean).length})</summary><div class="form" style="margin-top:12px">${sc.head.map((h, i) => h ? `<label class="fld">${esc(clean(h))}<select data-c="${i}">${opt(W.map[i], colOpt)}</select></label>` : '').join('')}</div></details>
  ${its.length ? `<details style="margin-top:12px" ${lost.length ? 'open' : ''}><summary>Ghép mặt hàng (${its.length - lost.length}/${its.length})</summary><div class="form" style="margin-top:12px">${[...lost, ...its.filter(k => IM[k])].slice(0, 400).map(k => `<label class="fld">${esc(clean(k))}<select data-i="${esc(k)}">${opt(IM[k], [['', 'Chọn nhóm'], ...FIELDS.filter(f => f.g).map(f => [f.id, f.name]), ['-', 'Không tính doanh thu']])}</select></label>`).join('')}</div></details>` : ''}
  ${B.errors.length ? `<div class="tools" style="margin-top:14px">${B.errors.slice(0, 12).map(e => chip(e, 'bad')).join('')}${B.errors.length > 12 ? chip('+' + (B.errors.length - 12), 'bad') : ''}</div>` : ''}
  ${P.length ? `<div class="scroll" style="margin-top:14px;max-height:420px"><table><thead><tr><th class="l">Outlet</th><th class="l">Ngày</th><th>DT+</th><th>DT++</th><th>DT++ hiện có</th><th>Pax</th><th>Bill</th><th class="l">Trạng thái</th><th class="l">Kiểm tra</th></tr></thead><tbody>${P.map(p => { const x = computeDay(p.m.data, S.D.out[p.r.o]), y = p.cur ? computeDay(p.cur.data, S.D.out[p.r.o]) : null, c = (a, b) => `<td class="${y && a !== b ? 'chg' : ''}">${num(a)}</td>`; return `<tr><td class="l">${p.r.o}</td><td class="l">${DOW[dow(p.r.d)]} ${dmy(p.r.d)}</td>${c(x.gross, y?.gross)}${c(x.dt, y?.dt)}<td>${y ? num(y.dt) : '–'}</td>${c(x.pax, y?.pax)}${c(x.bill, y?.bill)}<td class="l">${chip(...p.st)}</td><td class="l">${[...(p.empty ? [chip('Chưa có doanh thu nhóm hàng', 'warn')] : []), ...caChips(p), ...p.r.notes.map(t => chip(t, 'info')), ...p.k.err.map(t => chip(t, 'bad')), ...p.k.warn.map(t => chip(t, 'warn'))].join(' ')}</td></tr>`; }).join('')}</tbody></table></div>` : ''}
  <div class="tools" style="margin-top:16px;justify-content:flex-end"><button class="btn" data-no>Huỷ</button><button class="btn primary" data-ok ${Q.length && !lost.length ? '' : 'disabled'}>${lost.length ? `Còn ${lost.length} mặt hàng chưa ghép` : `Import ${Q.length} ngày`}</button></div>`, { tools: chip(({ report: 'Revenue Report', items: 'Theo mặt hàng', daily: 'Tổng hợp ngày' })[sc.kind], 'info') });
  const re = () => drawImp(el, S); for (const s of $$('select', box)) s.onchange = () => { const k = s.dataset; if (k.k === 'sum' || k.k === 'roll') W[k.k] = s.value === '1'; else if (k.k) W[k.k] = s.value; else if (k.c !== undefined) { W.map = W.map.map((m, i) => i === +k.c ? s.value : m === s.value && s.value ? '' : m); if (W.map.includes('item') && W.map.includes('amount')) sc.kind = 'items'; } else W.im[k.i] = s.value; re(); };
  $('[data-no]', box).onclick = () => { W = null; re(); };
  $('[data-ok]', box).onclick = e => busy(e.target, async () => {
    if (its.length) { const to = hasO ? outs : [W.o]; await S.api.upsert('rev_item_map', to.flatMap(o => its.map(k => ({ o, key: k, field: IM[k] })))); }
    const r = await S.api.saveDays(Q.map(p => ({ o: p.r.o, d: p.r.d, status: 'entered', data: p.m.data, ops: Object.keys(p.m.ops).length ? p.m.ops : null, v: p.cur ? p.cur.v : null })), W.file); W = null; toast(`Đã import ${r.days} ngày`); await S.refresh();
  });
}
const k0 = d => Object.values(d.g || {}).some(v => v > 0);
const srt = o => o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().filter(k => o[k] !== null && o[k] !== '').map(k => [k, srt(o[k])])) : o;
// Nhiều file CukCuk đọc cùng lúc; file dạng khác đọc từng file như trước
export async function cukFiles(fs, S) {
  const outs = S.ids().map(o => S.D.out[o]), got = [], rest = [];
  for (const f of fs) { const wb = await book(f), name = wb.SheetNames.find(n => !wb.Workbook?.Sheets?.find(s => s.name === n)?.Hidden) || wb.SheetNames[0], r = parse(window.XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: null, blankrows: true }), f.name, outs); if (r) got.push(r); else rest.push([f, wb]); }
  return { got, rest };
}
export const pickOf = (S, extra = {}) => { const im = Object.fromEntries(S.raw.itemMap.map(m => [m.o + '|' + m.key, m.field])); return (o, g) => extra[groupKey(g)] ?? im[o + '|' + groupKey(g)] ?? guessGroup(g); };
export const handOver = cuk => { W = { cuk, im: {} }; }; // Tìm lỗi chuyển file sang Import
async function readAll(fs, el, S) {
  const { got, rest } = await cukFiles(fs, S);
  if (got.length && rest.length) throw new Error(`${rest[0][0].name} không phải báo cáo CukCuk. Hãy import riêng file này.`); if (rest.length > 1) throw new Error('Loại file này chỉ đọc được từng file một');
  if (rest.length) return read(...rest[0], el, S);
  for (const f of got) if (f.o && !S.can('import', f.o)) throw new Error(`${f.file} là số liệu của ${S.D.out[f.o].name}. Bạn không có quyền import cho outlet này.`);
  W = { cuk: got, im: {} }; drawImp(el, S);
}
const caList = (S, o, data) => { const x = computeDay(data, S.D.out[o]); return [...shiftsOf(S.D.out[o]), ...(x.ca._ ? [OUT] : [])].filter(s => x.ca[s.id]).map(s => `<div>${esc(s.name)} <b>${num(x.ca[s.id].dt)}</b></div>`).join(''); };
function drawCuk(box, el, S, outs) {
  const pick = pickOf(S, W.im), { recs, lost } = combine(W.cuk, pick, o => S.D.out[o]), un = W.cuk.filter(f => !f.o), today = todayVN();
  const P = recs.map(r => {
    const cur = S.D.rec(r.o, r.d), data = join(cur?.data, r), k = checks({ data }, S.D.out[r.o], { d: r.d }), ok = gross(data.g) > 0 && data.vat > 0, items = r.items ? r.items.items.filter(i => i.amount || i.qty).map(i => [i.code, i.name, i.unit, i.qty, Math.round(i.amount), Math.round(i.disc), groupOf(r.o, i), ...(i.hrs ? [Object.fromEntries(Object.entries(i.hrs).map(([h, [q, a]]) => [h, [q, Math.round(a)]]))] : [])]) : null;
    return { r, cur, data, k, items, status: ok ? 'entered' : cur?.status === 'entered' ? 'entered' : 'draft', st: r.errs.length ? [r.errs[0], 'bad'] : r.d > today ? ['Ngày tương lai', 'bad'] : cur?.status === 'approved' ? ['Đã duyệt, bỏ qua', ''] : cur ? ['Cập nhật', 'info'] : ['Thêm mới', 'good'] };
  }), Q = P.filter(p => ['Cập nhật', 'Thêm mới'].includes(p.st[0]));
  const need = p => [!p.r.items && !gross(p.data.g) ? 'Thiếu file chi tiết theo hoá đơn và mặt hàng' : '', !p.data.vat ? 'Thiếu bảng kê hoá đơn' : p.r.items?.detail && !p.r.bills && !computeDay(p.data, S.D.out[p.r.o]).pay ? 'Chưa có bảng kê hoá đơn nên chưa có thanh toán và FOC' : '', ...p.k.err, ...p.k.warn].filter(Boolean), row = (l, a, b) => `<td class="${b != null && Math.round(a) !== Math.round(b) ? 'chg' : ''}">${num(a || null)}</td>`;
  box.innerHTML = card(`${W.cuk.length} file CukCuk`, `
  ${un.length ? `<div class="form" style="margin-bottom:14px">${un.map(f => `<label class="fld">${esc(f.file)}<select data-fo="${W.cuk.indexOf(f)}"><option value="">Chọn outlet</option>${outs.map(o => `<option value="${o}">${esc(S.D.out[o].name)}</option>`).join('')}</select></label>`).join('')}</div>` : ''}
  ${lost.length ? `<h3 style="margin:0 0 10px">Nhóm thực đơn chưa ghép</h3><div class="form" style="margin-bottom:14px">${lost.map(g => `<label class="fld">${esc(g)}<select data-g="${esc(groupKey(g))}"><option value="">Chọn nhóm</option>${GROUPS.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}<option value="-">Không tính doanh thu</option></select></label>`).join('')}</div>` : ''}
  ${P.length ? `<div class="scroll" style="max-height:460px"><table><thead><tr><th class="l">Outlet</th><th class="l">Ngày</th><th class="l">File</th><th>DT+</th><th>VAT</th><th>DT++</th><th>DT++ hiện có</th><th>Pax</th><th>Bill</th><th>Thanh toán</th><th>Theo ca</th><th class="l">Trạng thái</th></tr></thead><tbody>${P.map(p => { const x = computeDay(p.data, S.D.out[p.r.o]), y = p.cur ? computeDay(p.cur.data, S.D.out[p.r.o]) : null, nt = [...p.r.notes, ...need(p)], fx = files(p.r, p.cur?.data, S.D.out[p.r.o]).filter(f => f.lv > 1); return `<tr${nt.length ? ' class="nx"' : ''}><td class="l">${p.r.o}</td><td class="l">${DOW[dow(p.r.d)]} ${dmy(p.r.d)}</td><td class="l">${[p.r.bills && 'Hoá đơn', p.r.hours && 'Thời gian', p.r.items && (p.r.items.detail ? 'Chi tiết' : 'Món')].filter(Boolean).join('<br>')}</td>${row('', x.gross, y?.gross)}${row('', x.vat, y?.vat)}${row('', x.dt, y?.dt)}<td>${y ? num(y.dt) : '–'}</td>${row('', x.pax, y?.pax)}${row('', x.bill, y?.bill)}${row('', x.pay, y?.pay)}<td>${caList(S, p.r.o, p.data) || '–'}</td><td class="l">${chip(...p.st)}</td></tr>${nt.length ? `<tr><td class="l" colspan="12">${nt.map(t => chip(t, 'warn')).join(' ')}${fx.length ? `<div class="fxl">${fx.map(found).join('')}</div>` : ''}</td></tr>` : ''}`; }).join('')}</tbody></table></div>` : ''}
  <div class="tools" style="margin-top:16px;justify-content:flex-end"><button class="btn" data-no>Huỷ</button><button class="btn primary" data-ok ${Q.length && !lost.length && !un.length ? '' : 'disabled'}>${un.length ? 'Chưa chọn outlet' : lost.length ? `Còn ${lost.length} nhóm chưa ghép` : `Import ${Q.length} ngày`}</button></div>`);
  const re = () => drawImp(el, S); for (const s of $$('[data-fo]', box)) s.onchange = () => { W.cuk[s.dataset.fo].o = s.value || null; re(); }; for (const s of $$('[data-g]', box)) s.onchange = () => { W.im[s.dataset.g] = s.value; re(); };
  $('[data-no]', box).onclick = () => { W = null; re(); };
  $('[data-ok]', box).onclick = e => busy(e.target, async () => {
    const os = [...new Set(Q.map(p => p.r.o))], mp = Object.entries(W.im).filter(([, f]) => f); if (mp.length) await S.api.upsert('rev_item_map', os.flatMap(o => mp.map(([key, field]) => ({ o, key, field }))));
    const r = await S.api.saveDays(Q.map(p => ({ o: p.r.o, d: p.r.d, status: p.status, data: p.data, ops: null, v: p.cur ? p.cur.v : null })), W.cuk.map(f => f.file).join(', ').slice(0, 200));
    const it = Q.filter(p => p.items).map(p => ({ o: p.r.o, d: p.r.d, items: p.items })); for (let i = 0; i < it.length; i += 20) await S.api.saveItems(it.slice(i, i + 20));
    const f = Q[0].r; W = null; S.itemCache = {}; await S.reload(); toast(`Đã import ${r.days} ngày`); S.go('daily', { o: f.o, d: Q.at(-1).r.d });
  });
}
async function book(f) {
  if (f.size > 25e6) throw new Error('File lớn hơn 25 MB'); await lib('vendor/xlsx.min.js'); let wb;
  const csv = /\.csv$/i.test(f.name); // CSV đọc nguyên chữ UTF-8 để không sai dấu, không đảo ngày tháng
  try { wb = window.XLSX.read(csv ? (await f.text()).replace(/^\uFEFF/, '') : await f.arrayBuffer(), csv ? { type: 'string', raw: true } : { type: 'array', cellFormula: false, cellHTML: false, bookVBA: false }); } catch { throw new Error('Không đọc được file này'); }
  return wb;
}
function read(f, wb, el, S) {
  const sc = scan(window.XLSX, wb); if (!sc) throw new Error('Không tìm thấy bảng số liệu có cột Ngày'); const outs = S.ids().filter(o => S.can('import', o)).map(o => S.D.out[o]);
  let o = outletOf(sc.title + ' ' + f.name, S.ids().map(x => S.D.out[x])); if (o && !outs.some(x => x.id === o)) throw new Error(`File này là số liệu của ${S.D.out[o].name}. Bạn chỉ import được cho ${outs.map(x => x.name).join(', ')}.`);
  if (!o && S.q.o !== 'ALL' && outs.some(x => x.id === S.q.o)) o = S.q.o;
  W = { file: f.name, sc, map: [...sc.map], o, mode: 'over', sum: sc.kind !== 'report', roll: true, im: {} }; drawImp(el, S);
}
// ===== Xuất Excel =====
const HF = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF14233A' } }, MF = '#,##0;-#,##0;"–"', PF = '0.0%';
function ws(wb, name, cols, rows, { title, total } = {}) {
  const s = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: title ? 3 : 1, xSplit: cols.findIndex(c => c.f) > 0 ? cols.findIndex(c => c.f) : 0, showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  if (title) { s.getCell('A1').value = title; s.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF14233A' } }; } const hr = title ? 3 : 1;
  cols.forEach((c, i) => { const h = s.getCell(hr, i + 1); h.value = c.t; h.font = { bold: true, color: { argb: 'FFFFFFFF' } }; h.fill = HF; h.alignment = { horizontal: c.f ? 'right' : 'left', vertical: 'middle', wrapText: true }; s.getColumn(i + 1).width = c.w || 16; if (c.f) s.getColumn(i + 1).numFmt = c.f; });
  s.getRow(hr).height = 30; rows.forEach((r, k) => { const x = s.getRow(hr + 1 + k); r.forEach((v, i) => { const e = x.getCell(i + 1); e.value = v ?? null; if (cols[i].f) e.numFmt = cols[i].f; e.border = { bottom: { style: 'hair', color: { argb: 'FFC5CEDA' } } }; if (total && k === rows.length - 1) { e.font = { bold: true }; e.border = { top: { style: 'thin' } }; } }); }); return s;
}
const save = async (wb, name) => download(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name);
// Sheet 12 tháng: cả tháng (ước tính hoặc mục tiêu) và thực đạt đứng ở cột riêng
function yearSheets(S, wb, os, years) {
  const D = S.D, F = { f: MF, w: 17 }, add = v => v.some(x => x != null) ? v.reduce((s, x) => s + (x || 0), 0) : null;
  for (const y of years) for (const [key, nm] of [['dt', 'DT++'], ['net', 'DT thuần']]) {
    const M = os.map(o => D.months(o, y)); if (!M.some(m => m.some(x => x.base || x.act))) continue; const k = M.some(m => m.some(x => x.est)) ? 'ước tính cả tháng' : 'mục tiêu';
    const rows = Array.from({ length: 12 }, (_, i) => { const p = M.map(m => [m[i].base?.[key] ?? null, m[i].act?.[key] ?? null]); return [`Tháng ${i + 1}/${y}`, ...p.flat(), ...(os.length > 1 ? [add(p.map(x => x[0])), add(p.map(x => x[1]))] : [])]; });
    rows.push(['Cả năm', ...rows[0].slice(1).map((_, j) => add(rows.map(r => r[j + 1])))]);
    ws(wb, `12 tháng ${y} ${nm}`, [{ t: 'Tháng', w: 14 }, ...[...os, ...(os.length > 1 ? ['Tổng'] : [])].flatMap(o => [{ t: `${o} ${k}`, ...F }, { t: `${o} thực đạt`, ...F }])], rows, { title: `${nm} 12 THÁNG NĂM ${y}`, total: true });
  }
}
async function report(S, os, a, z, tag) {
  const D = S.D, wb = new window.ExcelJS.Workbook(), ds = range(a, z), nm = `${dmy(a)} – ${dmy(z)}`, M = { f: MF, w: 17 }, has = D.agg(os, ds, { est: false }); const years = [...new Set([a.slice(0, 4), z.slice(0, 4)])]; if (!has.n && !years.some(y => os.some(o => D.months(o, y).some(x => x.base)))) throw new Error('Khoảng này chưa có số liệu');
  if (!has.n) { yearSheets(S, wb, os, years); return save(wb, `Doanh_thu_${tag}_${a}_${z}.xlsx`); }
  const line = (o, A, t) => [o, A.dt, t, t ? A.dt / t : null, A.net, A.gross, A.pax, A.bill, A.kb, A.ta, A.perBill, A.disc + A.foc, A.n], act = o => ds.filter(d => D.calc(o, d));
  const tt = os.map(o => D.sumTarget([o], act(o))), rows = os.map((o, i) => line(D.out[o].name, D.agg([o], ds, { est: false }), tt[i])); if (os.length > 1) rows.push(line('Tổng', has, tt.reduce((s, v) => s + (v || 0), 0) || null));
  ws(wb, 'Tổng hợp', [{ t: 'Outlet', w: 28 }, { t: 'DT++', ...M }, { t: 'Mục tiêu các ngày có số', ...M }, { t: '% đạt', f: PF, w: 10 }, { t: 'DT thuần', ...M }, { t: 'DT+', ...M }, { t: 'Pax', f: MF, w: 10 }, { t: 'Bill', f: MF, w: 10 }, { t: 'Khách/Bill', f: '0.0', w: 11 }, { t: 'TA/khách', f: MF, w: 13 }, { t: 'DT/Bill', f: MF, w: 14 }, { t: 'Giảm giá + FOC', ...M }, { t: 'Số ngày', f: '0', w: 9 }], rows, { title: 'BÁO CÁO DOANH THU ' + nm, total: os.length > 1 });
  yearSheets(S, wb, os, years);
  const L = []; for (const d of ds) for (const o of os) { const x = D.calc(o, d); if (x) { const t = D.target(o, d); L.push([dmy(d), DOW[dow(d)], o, x.dt, t, t ? x.dt / t : null, x.net, x.gross, x.disc, x.foc, x.focv, x.sur, x.gap || null, x.svc, x.vat, x.pax, x.bill, x.pax ? x.net / x.pax : null, x.bill ? x.dt / x.bill : null, x.ops?.weather || '', x.ops?.event || '', D.rec(o, d).status === 'approved' ? 'Đã duyệt' : 'Đã nhập']); } }
  ws(wb, 'Theo ngày', [{ t: 'Ngày', w: 12 }, { t: 'Thứ', w: 6 }, { t: 'Outlet', w: 9 }, ...['DT++', 'Mục tiêu'].map(t => ({ t, ...M })), { t: '% đạt', f: PF, w: 10 }, ...['DT thuần', 'DT+', 'Giảm giá', 'FOC', 'FOC (hoá đơn huỷ)', 'Phụ thu', 'Chênh so với bảng kê', 'Phí dịch vụ', 'VAT'].map(t => ({ t, ...M, w: 15 })), { t: 'Pax', f: MF, w: 9 }, { t: 'Bill', f: MF, w: 9 }, { t: 'TA/khách', f: MF, w: 12 }, { t: 'DT/Bill', f: MF, w: 13 }, { t: 'Thời tiết', w: 15 }, { t: 'Sự kiện', w: 13 }, { t: 'Trạng thái', w: 12 }], L);
  const C = caRows(S, os, ds); if (C.length) {
    const sum = os.flatMap(o => { const A = D.agg([o], ds, { est: false }); return D.shiftRows(o, A).filter(r => r.dt).map(r => [D.out[o].name, r.s.name, hours(r.s), r.dt, r.dt / A.caDt, r.dt / A.caN, r.pax || null, r.bill || null, r.perPax, r.perBill, A.caN]); });
    ws(wb, 'Theo ca', [{ t: 'Outlet', w: 28 }, { t: 'Ca', w: 18 }, { t: 'Khung giờ', w: 16 }, { t: 'DT++', ...M }, { t: 'Tỷ trọng', f: PF, w: 10 }, { t: 'DT++/ngày', ...M }, { t: 'Pax', f: MF, w: 10 }, { t: 'Bill', f: MF, w: 10 }, { t: 'DT++/khách', f: MF, w: 14 }, { t: 'DT++/Bill', f: MF, w: 14 }, { t: 'Số ngày có số ca', f: '0', w: 12 }], sum, { title: 'DOANH THU THEO CA ' + nm });
    ws(wb, 'Theo ca từng ngày', [...CA, { t: 'Tỷ trọng', f: PF, w: 10 }], C);
  }
  const HR = [...Array(24)].map((_, i) => (i + 7) % 24), H = ds.flatMap(d => os.filter(o => D.calc(o, d) && hasHours(D.rec(o, d).data)).map(o => { const q = D.rec(o, d).data; return [o, dmy(d), DOW[dow(d)], ...HR.map(h => q['h_' + h] || null), D.calc(o, d).hs]; }));
  if (H.length) ws(wb, 'Theo giờ', [{ t: 'Outlet', w: 9 }, { t: 'Ngày', w: 12 }, { t: 'Thứ', w: 6 }, ...HR.map(h => ({ t: `${h}h`, f: MF, w: 13 })), { t: 'Tổng DT++', ...M }], H);
  const IT = await S.api.items(os, a, z); if (IT.length) {
    const G = new Map(); for (const r of IT) for (const [c, n0, u, q, v, k, g] of r.items) { const key = [r.o, c, n0].join('|'), e = G.get(key) || G.set(key, [r.o, c, n0, u, g, 0, 0, 0, 0]).get(key); e[5] += q; e[6] += v; e[7] += k; e[8]++; }
    ws(wb, 'Theo món', [{ t: 'Outlet', w: 9 }, { t: 'Mã món', w: 14 }, { t: 'Tên món', w: 48 }, { t: 'ĐVT', w: 9 }, { t: 'Nhóm thực đơn', w: 24 }, { t: 'SL bán', f: MF, w: 10 }, { t: 'Tiền hàng', ...M }, { t: 'Khuyến mại', ...M }, { t: 'Số ngày bán', f: '0', w: 11 }], [...G.values()].sort((p, q) => os.indexOf(p[0]) - os.indexOf(q[0]) || q[6] - p[6]).map(r => r.map((x, i) => i === 4 ? clean(x ?? '') : x)));
  }
  const B = os.map(o => D.agg([o], ds, { est: false })), cols = [{ t: 'Nhóm hàng', w: 26 }, ...os.flatMap(o => [{ t: D.out[o].name, ...M }, { t: '%', f: PF, w: 9 }]), ...(os.length > 1 ? [{ t: 'Tổng', ...M }, { t: '%', f: PF, w: 9 }] : [])], all = os.length > 1 ? [...B, has] : B;
  ws(wb, 'Cơ cấu', cols, [...GROUPS.map(g => [g.name, ...all.flatMap(x => [x.g[g.id] || 0, x.gross ? (x.g[g.id] || 0) / x.gross : null])]), ['DT+', ...all.flatMap(x => [x.gross, x.gross ? 1 : null])]], { total: true });
  ws(wb, 'Thanh toán', [{ t: 'Outlet', w: 28 }, ...['Thẻ', 'Chuyển khoản', 'Thẻ/CK', 'Tiền mặt', 'Công nợ', 'Chi', 'Tổng', 'DT++', 'Chênh lệch'].map(t => ({ t, ...M }))], all.map((x, i) => [os[i] ? D.out[os[i]].name : 'Tổng', ...['card', 'trf', 'cardtrf', 'cash', 'debt', 'exp'].map(k => x.pays[k] || 0), x.pay, x.dt, x.pay - x.dt]), { total: os.length > 1 }); await save(wb, `Doanh_thu_${tag}_${a}_${z}.xlsx`);
}
const RAW = ops => [{ t: 'Outlet', w: 10 }, { t: 'Ngày', w: 12 }, ...FIELDS.filter(f => ops || !f.ops).map(f => ({ t: f.name, ...(f.ops ? { w: 20 } : { f: MF, w: 14 }) }))];
const CA = [{ t: 'Outlet', w: 10 }, { t: 'Ngày', w: 12 }, { t: 'Ca', w: 18 }, { t: 'Khung giờ', w: 16 }, { t: 'DT++ (POS)', f: MF, w: 16 }, { t: 'Pax', f: MF, w: 10 }, { t: 'Bill', f: MF, w: 10 }];
const caRows = (S, os, ds, draft) => ds.flatMap(d => os.flatMap(o => { const r = S.D.rec(o, d); if (!r || !(draft || S.D.counted(r))) return []; const x = computeDay(r.data, S.D.out[o]); return [...shiftsOf(S.D.out[o], s => x.ca[s.id]), OUT].filter(s => x.ca[s.id]).map(s => { const c = x.ca[s.id]; return [o, dmy(d), s.name, hours(s), c.dt || null, c.pax || null, c.bill || null, x.caDt ? c.dt / x.caDt : null]; }); }));
function caChips(p) { const k = Object.keys(p.r.data).filter(q => q.startsWith('c_')).length; return k ? [chip(`${k} ca`, 'info')] : []; }
async function raw(S, os, a, z, tag) {
  const wb = new window.ExcelJS.Workbook(), ops = os.every(o => S.can('view_ops', o)), F = FIELDS.filter(f => ops || !f.ops), L = []; for (const d of range(a, z)) for (const o of os) { const r = S.D.rec(o, d), p = S.D.ops.get(o + '|' + d) || {}; if (r) L.push([o, dmy(d), ...F.map(f => f.ops ? f.id === 'due' && p.due ? dmy(p.due) : p[f.id] || null : (f.g ? r.data.g[f.id] : r.data[f.id]) || null)]); }
  if (!L.length) throw new Error('Khoảng này chưa có số liệu'); ws(wb, 'TONG_HOP_NGAY', RAW(ops), L); const C = caRows(S, os, range(a, z), 1); if (C.length) ws(wb, 'THEO_CA', CA, C.map(r => r.slice(0, 7))); await save(wb, `Du_lieu_${tag}_${a}_${z}.xlsx`);
}
async function template(S) {
  const wb = new window.ExcelJS.Workbook(), d = dmy(todayVN()), o = S.ids()[0], s = ws(wb, 'TONG_HOP_NGAY', RAW(true), []);
  const opt = Object.fromEntries((await import('../calc.js')).OPS.map(x => [x.id, x.opts])); FIELDS.forEach((f, i) => { const l = opt[f.id] || (f.id === 'ustatus' ? ['Mở', 'Đang xử lý', 'Hoàn thành'] : null); if (l) for (let r = 2; r <= 101; r++) s.getCell(r, i + 3).dataValidation = { type: 'list', allowBlank: true, formulae: [`"${l.join(',')}"`] }; }); for (let r = 2; r <= 101; r++) s.getCell(r, 1).dataValidation = { type: 'list', allowBlank: true, formulae: [`"${S.ids().join(',')}"`] };
  ws(wb, 'THEO_MAT_HANG', [{ t: 'Outlet', w: 10 }, { t: 'Ngày', w: 12 }, { t: 'Số hoá đơn', w: 16 }, { t: 'Nhóm hàng', w: 24 }, { t: 'Thành tiền', f: MF, w: 16 }], []);
  ws(wb, 'THEO_HOA_DON', [{ t: 'Outlet', w: 10 }, { t: 'Ngày', w: 12 }, { t: 'Giờ', f: 'hh:mm', w: 9 }, { t: 'Số hoá đơn', w: 16 }, { t: 'DT++ (POS)', f: MF, w: 16 }, { t: 'Pax', f: MF, w: 10 }], []); ws(wb, 'THEO_CA', CA, []); await save(wb, 'Form_import_CukCuk.xlsx');
}
