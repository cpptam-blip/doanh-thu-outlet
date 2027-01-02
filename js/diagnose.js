// Tìm nguyên nhân lệch số. day(): từ số đã lưu trong app. files(): đối chiếu từng hoá đơn khi có file CukCuk.
// Mỗi kết quả: { lv: 2 phải sửa | 1 nên xem, sure: chắc chắn hay chỉ là khả năng, t: lỗi gì, fix: sửa thế nào, to: nơi sửa, act, bills }
import { GROUPS, ACCT, limitsOf, vat10, OPS, CKDAY, n, gross, computeDay, checks, range, period, hm } from './calc.js';
import { vnd, dmy, pct } from './fmt.js';
const PAY = [['card', 'Thẻ'], ['trf', 'Chuyển khoản'], ['cardtrf', 'Thẻ/CK'], ['cash', 'Tiền mặt'], ['debt', 'Công nợ'], ['exp', 'Chi']];
const gName = id => GROUPS.find(g => g.id === id).name, abs = Math.abs, NOTE = 'ghi lý do khi chốt số';
// v phải thành v + need: có phải do gõ đảo hai chữ số cạnh nhau, thừa hoặc thiếu một số 0 không
export function typo(v, need) {
  const w = v + need; if (!(v > 0) || !(w > 0) || !need) return '';
  if (w === v * 10) return 'thiếu một số 0'; if (w * 10 === v) return 'thừa một số 0';
  const a = String(v), b = String(w); if (a.length !== b.length) return ''; const k = [...a].findIndex((c, i) => c !== b[i]);
  return a[k] === b[k + 1] && a[k + 1] === b[k] && a.slice(k + 2) === b.slice(k + 2) ? 'đảo hai chữ số' : '';
}
const oneTypo = xs => { const f = xs.map(([name, v, need]) => ({ name, v, w: v + need, how: typo(v, need) })).filter(x => x.how); return f.length === 1 ? f[0] : null; };
const typoText = x => `${x.name} có thể gõ ${x.how}: ${vnd(x.v)}, đúng ra là ${vnd(x.w)}`;

// Phần món (nhóm hàng, giảm giá, phụ thu) so với hoá đơn (DT++ trừ VAT)
function goods(d, x, L) {
  const gap = n(d.pos) - x.calc; if (!(n(d.pos) > 0) || abs(gap) <= L.pos) return null;
  const is = v => v > 0 && abs(abs(gap) - v) <= L.pos, more = gap < 0, amt = vnd(abs(gap)), g = d.g || {}, head = more ? `Phần món cao hơn hoá đơn ${amt}` : `Phần món thấp hơn hoá đơn ${amt}`;
  if (more && is(x.sur)) { const dup = n(g.other) >= x.sur; return { lv: 2, sure: dup, t: `Phụ thu ${vnd(x.sur)} đang tính 2 lần`, fix: dup ? 'Số này đã nằm trong nhóm Khác. Xoá ô Phụ thu.' : 'Xoá ô Phụ thu nếu số này đã nằm trong một nhóm hàng.', to: 'form', act: dup ? 'sur' : '' }; }
  if (more && is(x.vat)) return { lv: 2, t: 'DT++ POS có vẻ đang nhập số chưa gồm VAT', fix: `Nhập lại DT++ POS là số đã gồm VAT: ${vnd(x.calc)}.`, to: 'form' };
  if (x.pay > 0 && abs(x.pay - x.calc) <= L.pay && abs(x.pay - x.dt) > L.pay) return { lv: 2, t: `DT++ POS ${vnd(d.pos)} có thể nhập sai`, fix: `Thanh toán và phần món đều ra ${vnd(x.calc)}. So lại DT++ POS với CukCuk.`, to: 'form' };
  const ty = oneTypo([['DT++ POS', n(d.pos), -gap], ['VAT', x.vat, gap], ['Giảm giá', x.disc, -gap], ['Phụ thu', x.sur, gap], ...GROUPS.map(k => ['Nhóm ' + k.name, n(g[k.id]), gap])]);
  if (ty) return { lv: 2, t: head, fix: typoText(ty) + '.', to: 'form' };
  if (more && x.focv && is(x.focv)) return { lv: 2, t: head, fix: 'Bằng đúng hoá đơn FOC đã huỷ. File theo món có thể còn tính món của hoá đơn này.', to: 'io' };
  if (is(x.disc)) return { lv: 2, t: head, fix: more ? `Bằng đúng số giảm giá ${vnd(x.disc)}. Có thể còn một khoản giảm giá chưa nhập.` : `Bằng đúng số giảm giá ${vnd(x.disc)}. Các nhóm hàng có thể đã trừ giảm giá sẵn, khi đó xoá ô Giảm giá.`, to: 'form' };
  const twice = GROUPS.filter(k => is(n(g[k.id]) / 2)), same = GROUPS.filter(k => is(n(g[k.id])));
  if (more && twice.length === 1) return { lv: 2, t: head, fix: `Bằng đúng một nửa nhóm ${twice[0].name}. Nhóm này có thể bị cộng 2 lần.`, to: 'form' };
  if (more && same.length === 1) return { lv: 2, t: head, fix: `Bằng đúng nhóm ${same[0].name}. Số này có thể đã nằm trong một nhóm khác.`, to: 'form' };
  const ok = v => v >= L.vatMin - 5e-5 && v <= L.vatMax + 5e-5, bill = x.vat / (d.pos - x.vat), item = x.vat / (x.calc - x.vat), side = x.vat > 0 && ok(bill) && !ok(item) ? 'VAT khớp với hoá đơn, nên số sai nằm ở phần món. ' : x.vat > 0 && !ok(bill) && ok(item) ? 'VAT khớp với phần món, nên số sai nằm ở DT++ POS. ' : '';
  return { lv: 2, t: head, fix: side + 'Thả bảng kê hoá đơn và file chi tiết vào ô ở trên để tìm ra hoá đơn bị lệch.', to: 'io' };
}
function pays(d, x, L, a) {
  if (!x.pay) return { lv: 2, sure: true, t: 'Chưa có thanh toán', fix: 'Import bảng kê hoá đơn, hoặc nhập Thẻ, Chuyển khoản, Tiền mặt.', to: 'form' };
  const gap = x.pay - x.dt; if (abs(gap) <= L.pay) return null; const over = gap > 0, amt = vnd(abs(gap)), t = `Thanh toán ${over ? 'cao' : 'thấp'} hơn DT++ ${amt}`, is = v => v > 0 && abs(abs(gap) - v) <= L.pay;
  if (n(d.pos) > 0 && abs(x.pay - x.calc) <= L.pay) return null; // đã báo ở phần DT++ POS
  if (over && is(x.disc)) return { lv: 2, t, fix: 'Bằng đúng số giảm giá. Thanh toán có thể đang ghi số trước khi giảm.', to: 'form' };
  if (over && is(n(d.exp))) return { lv: 2, t, fix: `Bằng đúng khoản Chi. Tiền mặt phải là số còn lại sau khi chi: ${vnd(n(d.cash) - n(d.exp))}.`, to: 'form' };
  const ty = oneTypo(PAY.map(([k, l]) => [l, n(d[k]), -gap])); if (ty) return { lv: 2, t, fix: typoText(ty) + '.', to: 'form' };
  const dup = over ? PAY.filter(([k]) => is(n(d[k])) || is(n(d[k]) / 2)) : []; if (dup.length) return { lv: 2, t, fix: `Xem lại ${dup.map(([, l]) => l).join(' và ')}, khoản này có thể bị ghi 2 lần.`, to: 'form' };
  if (a && ACCT.every(([k]) => typeof a[k] === 'number') && abs(ACCT.reduce((s, [k]) => s + a[k], 0) + n(d.debt) + n(d.exp) - x.dt) <= L.pay) { const df = n(d.cardtrf) ? [] : ACCT.filter(([k]) => a[k] !== n(d[k])).map(([k, l]) => `${l} ${vnd(a[k])}`); return { lv: 2, t, fix: `Số kế toán khớp với DT++${df.length ? '. Kiểm tra lại: ' + df.join(', ') : ''}.`, to: 'form' }; }
  return { lv: 2, t, fix: over ? 'Thả bảng kê hoá đơn vào ô ở trên để xem hoá đơn nào thu dư.' : 'Thả bảng kê hoá đơn vào ô ở trên để xem hoá đơn nào chưa thu đủ, hoặc còn công nợ, voucher chưa nhập.', to: 'io' };
}
function acct(d, R) {
  if (R?.st !== 'off') return []; const names = R.r.cardtrf ? [['cash', 'Tiền mặt'], ['card', 'Thẻ và Chuyển khoản']] : ACCT;
  const L = names.map(([k, l]) => ({ k, l, ...R.r[k] })).filter(x => x.st === 'off'), out = [], done = new Set();
  for (const a of L) for (const b of L) if (a.diff > 0 && b.diff === -a.diff && !done.has(a.k) && !done.has(b.k)) { done.add(a.k).add(b.k); out.push({ lv: 2, t: `${vnd(a.diff)}: CukCuk ghi ${b.l}, kế toán ghi ${a.l}`, fix: 'Tổng tiền vẫn đúng, chỉ khác hình thức. Tìm hoá đơn có số tiền này và sửa bên ghi nhầm.', to: 'acct', find: a.diff }); }
  const rest = L.filter(x => !done.has(x.k)); if (rest.length > 1 && !rest.reduce((s, x) => s + x.diff, 0)) return [...out, { lv: 2, t: 'Kế toán và CukCuk khác nhau ở cách chia hình thức', fix: rest.map(x => `${x.l} ${x.diff > 0 ? 'dư' : 'thiếu'} ${vnd(abs(x.diff))}`).join(', ') + '. Tổng tiền vẫn đúng.', to: 'acct' }];
  for (const x of rest) {
    const t = `Kế toán ${x.diff > 0 ? 'cao' : 'thấp'} hơn CukCuk ${vnd(abs(x.diff))} ở ${x.l}`, ty = typo(x.acc, -x.diff);
    out.push({ lv: 2, t, fix: x.k === 'cash' && x.diff === n(d.exp) ? 'Bằng đúng khoản Chi. Kế toán đang ghi tiền mặt trước khi trừ chi.' : ty ? `Kế toán có thể gõ ${ty}: ${vnd(x.acc)}, CukCuk là ${vnd(x.cuk)}.` : x.k === 'cash' ? 'Đếm lại tiền mặt, xem có khoản chi nào chưa ghi vào app.' : `So với sao kê ngân hàng, tìm khoản ${vnd(abs(x.diff))}.`, to: 'acct', find: abs(x.diff) });
  }
  return out;
}

// Tất cả lỗi của một ngày; [] là không có gì phải sửa, null là ngày chưa cần có số
export function day(D, o, d) {
  const r = D.rec(o, d), out = D.out[o]; if (!r) return [{ lv: 2, sure: true, t: 'Chưa nhập số', fix: 'Import bảng kê hoá đơn và file chi tiết của ngày này.', to: 'io', miss: 1 }];
  const x = computeDay(r.data, out), L = limitsOf(out, d), F = [], add = f => { if (f) F.push(f); };
  if (!(x.gross > 0)) return [{ lv: 2, sure: true, t: n(r.data.pos) ? 'Chưa có doanh thu nhóm hàng' : 'Mới tạo, chưa có số', fix: 'Import file Chi tiết doanh thu theo hoá đơn và mặt hàng của ngày này.', to: 'io' }];
  if (r.status === 'draft') add({ lv: 2, sure: true, t: 'Đang ở trạng thái Nháp', fix: 'Mở ngày này, kiểm tra và bấm lưu để số được tính vào báo cáo.', to: 'form' });
  const k = checks(r, out, { taAvg: D.taAvg(o, d) }), has = s => k.warn.some(w => w.startsWith(s));
  for (const z of D.day.values()) if (z !== r && z.o === o && z.d < d && z.data.pos > 0 && z.data.pos === r.data.pos && gross(z.data.g) === x.gross) add({ lv: 2, t: `Số giống hệt ngày ${dmy(z.d)}`, fix: 'Có thể import nhầm file của ngày khác. Xuất lại file đúng ngày và import lại.', to: 'io' });
  add(goods(r.data, x, L)); add(pays(r.data, x, L, D.acct.get(o + '|' + d))); F.push(...acct(r.data, D.recon(o, d)));
  if (!x.pax) add({ lv: 2, sure: true, t: 'Thiếu Pax', fix: 'Import bảng kê hoá đơn hoặc nhập số khách.', to: 'form' }); if (!x.bill) add({ lv: 2, sure: true, t: 'Thiếu Bill', fix: 'Import bảng kê hoá đơn hoặc nhập số hoá đơn.', to: 'form' });
  if (!x.vat) add({ lv: 2, sure: true, t: 'Chưa có VAT', fix: 'Import bảng kê hoá đơn hoặc nhập VAT.', to: 'form' });
  else if (has('VAT') && !F.some(f => f.to && /Phần món|DT\+\+ POS|Phụ thu/.test(f.t))) add({ lv: 1, t: vat10(d) ? `VAT ${pct(x.vat / (x.net + x.svc), 2)}, phải là 10%` : `VAT ${pct(x.vat / (x.net + x.svc))} khác thường`, fix: vat10(d) ? 'Từ 01/01/2027 mọi mặt hàng là 10%. Thả bảng kê hoá đơn vào ô ở trên để tìm hoá đơn sai thuế, rồi sửa thuế suất của món trong CukCuk.' : `Bình thường từ ${pct(L.vatMin, 0)} đến ${pct(L.vatMax, 0)}. So lại VAT với CukCuk.`, to: 'form' });
  if (x.caDt > 0 && abs(x.caDt - x.dt) > L.pay) add({ lv: 1, sure: true, t: `Tổng các ca lệch DT++ ${vnd(abs(x.caDt - x.dt))}`, fix: 'Import lại bảng kê hoá đơn, các ca sẽ tự chia lại.', to: 'io' });
  if (has('Pax các ca') || has('Bill các ca')) add({ lv: 1, sure: true, t: `${has('Pax các ca') ? 'Pax' : 'Bill'} các ca khác tổng cả ngày`, fix: 'Import lại bảng kê hoá đơn.', to: 'io' });
  if (x.pax && x.bill && x.bill > x.pax) add({ lv: 1, t: `${x.bill} hoá đơn nhưng chỉ có ${x.pax} khách`, fix: 'Pax và Bill có thể nhập ngược, hoặc nhiều hoá đơn chưa ghi số người.', to: 'form' }); else if (has('Khách/Bill')) add({ lv: 1, t: `Trung bình ${(x.pax / x.bill).toFixed(1).replace('.', ',')} khách một hoá đơn, khác thường`, fix: 'So lại Pax và Bill với CukCuk.', to: 'form' });
  if (has('Pax vượt')) add({ lv: 1, t: `Pax ${x.pax} vượt sức chứa`, fix: 'So lại Pax với CukCuk.', to: 'form' });
  if (has('TA lệch')) add({ lv: 1, t: 'Chi tiêu mỗi khách khác xa các ngày cùng thứ', fix: 'So lại Pax trước. Nếu đúng thì ' + NOTE + '.', to: 'form' });
  if (has('Giảm giá')) add({ lv: 1, t: `Giảm giá và FOC ${pct((x.disc + x.foc) / x.gross)} doanh thu`, fix: `Cao hơn mức ${pct(L.disc)}. Xem lại hoá đơn giảm giá, nếu đúng thì ${NOTE}.`, to: 'form' });
  const op = D.ops.get(o + '|' + d) || {}, no = OPS.filter(p => !op[p.id]); if (no.length) add({ lv: 1, sure: true, ops: 1, t: 'Chưa điền phần vận hành', fix: no.length === OPS.length ? 'Điền thời tiết, nhân sự, kỹ thuật và các mục còn lại.' : 'Còn thiếu: ' + no.map(p => p.name).join(', ') + '.', to: 'form' });
  return F;
}
// Các ngày cần xem trong tháng, mới nhất trước. Chỉ xét từ ngày đầu tiên outlet có số
export function month(D, os, d, today) {
  const P = period('month', d), R = [];
  for (const o of os) { let a = null; for (const r of D.day.values()) if (r.o === o && (!a || r.d < a)) a = r.d; if (!a) continue;
    for (const x of range(P.from > a ? P.from : a, P.to < today ? P.to : today)) { if (x === today && !D.rec(o, x)) continue; const f = day(D, o, x); if (f.length) R.push({ o, d: x, f, lv: Math.max(...f.map(y => y.lv)) }); } }
  return R.sort((a, b) => b.d.localeCompare(a.d) || os.indexOf(a.o) - os.indexOf(b.o));
}

// ===== Dò từng hoá đơn =====
const end = b => b.out === null ? null : b.out < CKDAY * 60 ? b.out + 1440 : b.out, net = b => b.v - b.vat;
export const clock = b => b.out === null ? '–' : hm(b.out);
// Tìm nhóm hoá đơn có tổng tiền hàng đúng bằng phần thiếu
export function explain(list, need, tol = 5) {
  const L = list.filter(b => !b.void && b.v), T = L.filter(b => end(b) !== null).sort((a, b) => end(a) - end(b)), hit = v => abs(v - need) <= tol;
  let s = 0; for (let i = T.length - 1; i > 0; i--) { s += net(T[i]); if (hit(s)) return { how: 'late', sure: T.length - i > 1 || end(T[i]) >= 1440, bills: T.slice(i) }; if (s > need + tol) break; }
  s = 0; for (let i = 0; i < T.length - 1; i++) { s += net(T[i]); if (hit(s) && i) return { how: 'early', bills: T.slice(0, i + 1) }; if (s > need + tol) break; }
  const one = L.filter(b => hit(net(b))); if (one.length) return { how: 'one', bills: one };
  const two = []; for (let i = 0; i < L.length && two.length < 2; i++) for (let j = i + 1; j < L.length; j++) if (hit(net(L[i]) + net(L[j]))) two.push([L[i], L[j]]);
  if (two.length) return two.length === 1 ? { how: 'some', bills: two[0] } : null;
  const three = []; if (L.length <= 150) for (let i = 0; i < L.length && three.length < 2; i++) for (let j = i + 1; j < L.length; j++) for (let k = j + 1; k < L.length; k++) if (hit(net(L[i]) + net(L[j]) + net(L[k]))) three.push([L[i], L[j], L[k]]);
  return three.length === 1 ? { how: 'some', bills: three[0] } : null;
}
// r: một ngày đã gộp từ combine(); saved: số đang có trong app
export function files(r, saved, out) {
  const F = [], b = r.bills, add = f => F.push(f), list = b?.list || [], live = list.filter(x => !x.void);
  const src = r.items ? r.data : saved, items = src && gross(src.g) > 0 ? gross(src.g) - n(src.disc) - (r.items ? 0 : n(src.foc)) : null, from = r.items ? 'File theo món' : 'Phần món trong app', bn = b ? b.net : r.hours ? r.hours.net : null;
  const dt = b && r.items?.detail ? r.items.list : null;
  if (dt) {
    const A = new Map(live.map(x => [x.no, x])), B = new Map(dt.map(x => [x.no, x])), V = new Set(list.filter(x => x.void).map(x => x.no)), again = 'Xuất lại cả hai file cùng một lúc rồi thả vào lại.', tot = L => vnd(L.reduce((s, x) => s + x.v, 0));
    const lack = live.filter(x => !B.has(x.no)), gone = dt.filter(x => !A.has(x.no) && V.has(x.no)), more = dt.filter(x => !A.has(x.no) && !V.has(x.no)), diff = live.filter(x => B.has(x.no) && abs(B.get(x.no).v - x.v) >= 1);
    if (lack.length) add({ lv: 2, sure: true, t: `File chi tiết thiếu ${lack.length} hoá đơn, tổng ${tot(lack)}`, fix: again, bills: lack });
    if (more.length) add({ lv: 2, sure: true, t: `Bảng kê thiếu ${more.length} hoá đơn, tổng ${tot(more)}`, fix: again, bills: more });
    if (gone.length) add({ lv: 2, sure: true, t: `${gone.length} hoá đơn đã huỷ vẫn còn trong file chi tiết, tổng ${tot(gone)}`, fix: 'Có thể hoá đơn mới huỷ giữa hai lần xuất file. ' + again, bills: gone });
    if (diff.length) add({ lv: 2, sure: true, t: `${diff.length} hoá đơn có số tiền khác nhau giữa hai file`, fix: 'Có thể hoá đơn được sửa giữa hai lần xuất file. ' + again, bills: diff });
    if (!F.length && items !== null && abs(items - bn) > 1000) add({ lv: 2, t: `Phần món lệch ${vnd(abs(bn - items))} so với bảng kê`, fix: 'Hai file có cùng hoá đơn. Kiểm tra nhóm món chưa ghép hoặc đang chọn "Không tính doanh thu".' });
  } else if (b && items !== null && abs(items - bn) > 10) {
    const gap = Math.round(bn - items), t = `${from} ${gap > 0 ? 'thiếu' : 'thừa'} ${vnd(abs(gap))} so với bảng kê`;
    if (gap > 0) {
      const e = explain(list, gap), again = 'Xuất file Chi tiết doanh thu theo hoá đơn và mặt hàng';
      if (e?.how === 'late') { const mid = end(e.bills[0]) >= 1440; add({ lv: 2, sure: e.sure, t, fix: `Bằng đúng ${e.bills.length} hoá đơn thanh toán từ ${clock(e.bills[0])}. ` + (mid ? `File theo món của CukCuk đang dừng ở 0h. ${again} của ngày này để thay file theo món rồi import.` : `${again} khi đã hết ngày rồi import lại.`), bills: e.bills }); }
      else if (e?.how === 'early') add({ lv: 2, t, fix: `Bằng đúng ${e.bills.length} hoá đơn đầu ngày. ${again} cho cả ngày rồi import lại.`, bills: e.bills });
      else if (e?.how === 'one') add({ lv: 2, t, fix: e.bills.length === 1 ? `Bằng đúng một hoá đơn. Mở hoá đơn này trên CukCuk, rồi x${again.slice(1)}.` : `Bằng đúng một trong ${e.bills.length} hoá đơn dưới đây. ${again} rồi thả vào lại.`, bills: e.bills });
      else if (e) add({ lv: 2, t, fix: `Vừa đúng tổng ${e.bills.length} hoá đơn dưới đây. Mở từng hoá đơn trên CukCuk để kiểm tra.`, bills: e.bills });
      else add({ lv: 2, t, fix: `Không có hoá đơn nào khớp đúng số này. Xuất lại cả hai file cùng một lúc rồi thả vào lại.` });
    } else {
      const v = list.filter(x => x.void && (abs(net(x) + gap) <= 5 || abs(x.v + gap) <= 5));
      add(v.length ? { lv: 2, t, fix: 'Bằng đúng hoá đơn đã huỷ dưới đây. File theo món có thể còn tính món của hoá đơn này.', bills: v } : { lv: 2, t, fix: r.items ? 'Bảng kê có thể xuất trước khi hết khách. Xuất lại cả hai file cùng một lúc rồi thả vào lại.' : 'Thả thêm file chi tiết của ngày này để so.' });
    }
  }
  const odd = live.filter(x => abs(x.paid - x.v) >= 1), owe = odd.filter(x => x.paid < x.v), over = odd.filter(x => x.paid > x.v), sum = (L, f) => L.reduce((s, x) => s + f(x), 0);
  if (owe.length) add({ lv: 2, sure: true, t: `${owe.length} hoá đơn thu thiếu, tổng ${vnd(sum(owe, x => x.v - x.paid))}`, fix: 'Mở hoá đơn trên CukCuk, ghi đủ hình thức thanh toán hoặc chuyển sang công nợ.', bills: owe, pay: 1 });
  if (over.length) add({ lv: 2, sure: true, t: `${over.length} hoá đơn thu dư, tổng ${vnd(sum(over, x => x.paid - x.v))}`, fix: 'Mở hoá đơn trên CukCuk, xem có ghi trùng hình thức thanh toán không.', bills: over, pay: 1 });
  if (b?.pays.voucher) add({ lv: 1, sure: true, t: `Có ${vnd(b.pays.voucher)} trả bằng voucher`, fix: `Khoản này làm thanh toán thấp hơn DT++. Không phải thu thiếu, ${NOTE}.` });
  const L = limitsOf(out, r.d), vt = live.filter(x => x.v > 0 && (x.vat / net(x) < L.vatMin - .001 || x.vat / net(x) > L.vatMax + .001)); if (vt.length) add({ lv: 1, sure: true, t: `${vt.length} hoá đơn có VAT ${vat10(r.d) ? 'khác 10%' : `ngoài ${pct(L.vatMin, 0)}–${pct(L.vatMax, 0)}`}`, fix: 'Kiểm tra thuế của món trong các hoá đơn này.', bills: vt, vat: 1 });
  const np = live.filter(x => !x.pax && x.v > 0); if (np.length) add({ lv: 1, sure: true, t: `${np.length} hoá đơn chưa ghi số người`, fix: 'Bổ sung số người trên CukCuk để Pax đúng.', bills: np });
  const seen = new Map(), dup = []; for (const x of list) seen.has(x.no) ? dup.push(x) : seen.set(x.no, x); if (dup.length) add({ lv: 2, sure: true, t: `${dup.length} số hoá đơn xuất hiện 2 lần`, fix: 'Xuất lại bảng kê hoá đơn.', bills: dup });
  const no = [...seen.keys()].filter(x => /^\d{4,15}$/.test(x)).map(Number).sort((a, b) => a - b), hole = []; if (no.length === seen.size && no.length > 1 && no.at(-1) - no[0] < no.length + 6) for (let i = no[0]; i < no.at(-1); i++) if (!seen.has(String(i).padStart([...seen.keys()][0].length, '0'))) hole.push(i);
  if (hole.length) add({ lv: 1, t: `Bảng kê thiếu số hoá đơn ${hole.join(', ')}`, fix: 'Xem các hoá đơn này trên CukCuk: có thể chưa thanh toán hoặc thuộc ngày khác.' });
  return F;
}
// So từng mục của app với file; data là kết quả nếu import file này
export function compare(saved, data) {
  if (!saved) return []; const R = [], put = (name, a, b) => { if (Math.round(n(a)) !== Math.round(n(b))) R.push([name, n(a), n(b)]); };
  for (const [k, l] of [['pos', 'DT++'], ['vat', 'VAT'], ['pax', 'Pax'], ['bill', 'Bill'], ...PAY, ['disc', 'Giảm giá'], ['sur', 'Phụ thu']]) put(l, saved[k], data[k]);
  for (const g of GROUPS) put(gName(g.id), saved.g?.[g.id], data.g?.[g.id]); return R;
}
