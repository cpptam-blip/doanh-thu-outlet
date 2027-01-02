// Tìm lỗi: ngày nào lệch, vì sao, sửa ở đâu; thả file CukCuk vào để dò tới từng hoá đơn
import { month, files, compare } from '../diagnose.js';
import { combine, join } from '../cukcuk.js';
import { todayVN, dow } from '../calc.js';
import { esc, num, dm, dmy, DOW } from '../fmt.js';
import { $, $$, card, chip, toast, busy, dialog } from '../ui.js';
import { cukFiles, pickOf, handOver } from './io.js'; import { found } from './found.js';
export const canFix = (S, o) => S.can('errs', o); // nhãn lỗi, cảnh báo và Tìm lỗi chỉ hiện cho vai trò có quyền này, theo outlet được sửa
let F = null, at = ''; // F: file đang dò, chỉ nằm trong máy, không lưu
export const look = (o, d) => { at = o + '|' + d; };
const list = (S, os) => month(S.D, os.filter(o => canFix(S, o)), S.q.d, todayVN());
export const count = (S, os) => list(S, os).filter(x => x.lv > 1).length;
export default function (el, S, os) {
  const L = list(S, os), bad = L.filter(x => x.lv > 1), low = L.filter(x => x.lv === 1 && x.f.some(f => !f.ops)), ops = os.map(o => [o, L.filter(x => x.o === o && x.f.some(f => f.ops))]).filter(x => x[1].length), more = low.length + ops.length, any = os.some(o => [...S.D.day.values()].some(r => r.o === o && r.d.slice(0, 7) === S.q.d.slice(0, 7)));
  el.innerHTML = `<div class="grid"><div id="dig"></div><div>${card(bad.length ? `${bad.length} ngày cần sửa` : any ? 'Không có ngày nào cần sửa' : 'Các ngày trong tháng', bad.length ? `<div class="fx">${bad.map(x => row(S, x)).join('')}</div>` : `<p class="empty">${any ? 'Số liệu tháng này đang khớp' : 'Tháng này chưa có số'}</p>`)}</div>${more ? `<div><details class="card fxm" ${at && low.some(x => x.o + '|' + x.d === at) ? 'open' : ''}><summary>Nên xem thêm (${low.length + ops.length})</summary><div class="fx">${ops.map(([o, xs]) => `<div class="fr"><div class="fw"><b>${o}</b></div><div><div class="fd lo"><b>Chưa điền phần vận hành</b><p class="days">${xs.map(x => `<a href="${S.link(S.can('edit', o) && S.D.rec(o, x.d)?.status !== 'approved' ? 'entry' : 'daily', { o, d: x.d, tab: S.can('edit', o) && S.D.rec(o, x.d)?.status !== 'approved' ? 'form' : '' })}">${dm(x.d)}</a>`).join('')}</p></div></div></div>`).join('')}${low.map(x => row(S, x)).join('')}</div></details></div>` : ''}</div>`;
  dig($('#dig', el), S);
  for (const b of $$('[data-sur]', el)) b.onclick = async () => { const [o, d] = b.dataset.sur.split('|'), r = S.D.rec(o, d), { sur, ...data } = r.data; if (await dialog('Bỏ phụ thu trùng', `<p>${esc(S.D.out[o].name)}, ngày ${dmy(d)}: xoá ${num(sur)} ₫ ở ô Phụ thu. Số trong nhóm Khác giữ nguyên.</p>`, { ok: 'Bỏ phụ thu trùng' })) busy(b, async () => { await S.api.saveDays([{ o, d, status: r.status, data, ops: null, v: r.v }]); toast('Đã sửa'); await S.refresh(); }); };
  if (at) { const k = at; at = ''; setTimeout(() => { const e = $(`[data-row="${k}"]`, el); if (e) { e.scrollIntoView({ block: 'center' }); e.classList.add('hit'); } else toast(`Ngày ${dmy(k.split('|')[1])} không có lỗi`); }, 60); }
}
function row(S, { o, d, f, lv }) {
  const r = S.D.rec(o, d), lock = r?.status === 'approved', fs = f.filter(x => !x.ops), to = new Set(fs.map(x => x.to)), edit = S.can('edit', o), act = [];
  if (!lock) for (const x of fs) if (x.act === 'sur' && edit) act.push(`<button class="btn tiny primary" data-sur="${o}|${d}">Bỏ phụ thu trùng</button>`);
  if (lock && [...to].some(t => t !== 'acct')) act.push(`<a class="btn tiny" href="${S.link('daily', { o, d })}">${S.can('approve', o) ? 'Mở khoá để sửa' : 'Xem báo cáo'}</a>`);
  else { if (to.has('io') && S.can('import', o)) act.push(`<a class="btn tiny" href="${S.link('io', { o, d })}">Import lại</a>`); if (edit && !lock && r && [...to].some(t => t !== 'acct')) act.push(`<a class="btn tiny" href="${S.link('entry', { o, d, tab: 'form' })}">Mở ngày này</a>`); }
  if (to.has('acct') && S.can('acct', o)) act.push(`<a class="btn tiny" href="${S.link('entry', { o, d, tab: 'acct' })}">Mở đối chiếu</a>`);
  return `<div class="fr" data-row="${o}|${d}"><div class="fw"><b>${o}</b><a href="${S.link('daily', { o, d })}">${DOW[dow(d)]} ${dm(d)}</a>${lock ? chip('Đã duyệt', 'good') : ''}</div><div>${fs.map(found).join('')}</div><div class="fa">${act.join('')}</div></div>`;
}
function dig(box, S) {
  const again = () => dig(box, S), go = fs => fs.length && busy(null, async () => { const { got, rest } = await cukFiles([...fs], S); if (rest.length) throw new Error(`${rest[0][0].name} không phải báo cáo CukCuk`); for (const f of got) if (!f.o && S.q.o !== 'ALL') f.o = S.q.o; const key = f => f.kind + !!f.detail + f.o + f.d; F = [...(F || []).filter(x => !got.some(g => key(g) === key(x))), ...got]; again(); });
  const zone = small => `<label class="drop ${small ? 'sm' : ''}"><input type="file" accept=".xlsx,.xls,.csv" multiple>${small ? 'Thả thêm file' : 'Thả bảng kê hoá đơn và Chi tiết doanh thu theo hoá đơn và mặt hàng vào đây<br><span class="muted">Chỉ để dò, số liệu trong app không thay đổi</span>'}</label>`;
  if (!F) box.innerHTML = card('Dò từng hoá đơn', zone());
  else {
    const un = F.filter(f => !f.o), { recs, lost } = combine(F, pickOf(S), o => S.D.out[o]);
    box.innerHTML = card('Dò từng hoá đơn', `${un.length ? `<div class="form" style="margin-bottom:14px">${un.map(f => `<label class="fld">${esc(f.file)}<select data-fo="${F.indexOf(f)}"><option value="">Chọn outlet</option>${S.ids().map(o => `<option value="${o}">${esc(S.D.out[o].name)}</option>`).join('')}</select></label>`).join('')}</div>` : ''}<div class="fx">${recs.map(r => {
      const cur = S.D.rec(r.o, r.d), sv = cur?.data, fs = files(r, sv, S.D.out[r.o]), cmp = compare(sv, join(sv, r)), miss = [!r.bills && 'bảng kê hoá đơn', !r.items && 'Chi tiết doanh thu theo hoá đơn và mặt hàng'].filter(Boolean);
      if (lost.length && r.items) fs.unshift({ lv: 2, sure: true, t: 'Có nhóm món chưa ghép: ' + lost.join(', '), fix: 'Import file này và chọn nhóm cho các món mới.' }); for (const e of r.errs) fs.unshift({ lv: 2, sure: true, t: e, fix: 'Chỉ giữ lại một file cho mỗi loại.' });
      return `<div class="fr wide"><div class="fw"><b>${r.o}</b><span>${DOW[dow(r.d)]} ${dm(r.d)}</span></div><div>${fs.map(found).join('') || `<div class="fd ok"><b>${miss.length ? 'Không thấy hoá đơn nào bất thường' : 'Hai file khớp nhau'}</b></div>`}${miss.length ? `<p class="muted">Thả thêm file ${miss.join(' và ')} của ngày này để dò đủ.</p>` : ''}${!cur ? '<p class="muted">Ngày này chưa có số trong app.</p>' : cmp.length ? `<details ${fs.some(f => f.lv > 1) ? '' : 'open'}><summary>App và file khác nhau ở ${cmp.length} mục</summary><div class="scroll"><table class="bl"><thead><tr><th class="l">Mục</th><th>Trong app</th><th>Theo file</th><th>Chênh</th></tr></thead><tbody>${cmp.map(([n, a, b]) => `<tr><td class="l">${esc(n)}</td><td>${num(a)}</td><td>${num(b)}</td><td>${num(b - a)}</td></tr>`).join('')}</tbody></table></div></details>` : '<p class="muted">Số trong app giống hệt file.</p>'}</div></div>`; }).join('')}</div>
      <div class="digf">${zone(1)}<button class="btn" data-clr>Xoá file</button>${recs.some(r => S.can('import', r.o) && S.D.rec(r.o, r.d)?.status !== 'approved') ? '<button class="btn primary" data-imp>Import các file này</button>' : ''}</div>`);
    for (const s of $$('[data-fo]', box)) s.onchange = () => { F[s.dataset.fo].o = s.value || null; again(); }; $('[data-clr]', box).onclick = () => { F = null; again(); }; const im = $('[data-imp]', box); if (im) im.onclick = () => { handOver(F); F = null; S.go('io'); };
  }
  const d = $('.drop', box); $('input', d).onchange = e => go(e.target.files); d.ondragover = e => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over'); d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); go(e.dataTransfer.files); };
}
