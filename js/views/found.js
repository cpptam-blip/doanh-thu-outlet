// Một lỗi kèm cách sửa và các hoá đơn liên quan, dùng chung cho Tìm lỗi và Import
import { clock } from '../diagnose.js';
import { esc, vnd, num, pct } from '../fmt.js';
export const found = f => `<div class="fd ${f.lv > 1 ? '' : 'lo'}"><b>${esc(f.t)}</b><p>${esc(f.fix)}</p>${f.bills?.length ? bills(f) : ''}</div>`;
function bills(f) {
  const L = f.bills, row = b => `<tr><td class="l">${esc(b.no)}</td><td class="l">${esc(b.table || '–')}</td><td>${clock(b)}</td><td>${num(b.v - b.vat)}</td><td>${num(b.v)}</td>${f.pay ? `<td>${num(b.paid)}</td><td>${num(b.paid - b.v)}</td>` : f.vat ? `<td>${pct(b.vat / (b.v - b.vat))}</td>` : ''}</tr>`;
  const t = xs => `<div class="scroll"><table class="bl"><thead><tr><th class="l">Số hoá đơn</th><th class="l">Bàn</th><th>Giờ ra</th><th>Trước VAT</th><th>Tổng</th>${f.pay ? '<th>Đã thu</th><th>Lệch</th>' : f.vat ? '<th>VAT</th>' : ''}</tr></thead><tbody>${xs.map(row).join('')}</tbody></table></div>`;
  return L.length > 8 ? `<details><summary>Xem ${L.length} hoá đơn</summary>${t(L)}</details>` : t(L);
}
