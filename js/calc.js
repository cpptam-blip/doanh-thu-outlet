// Toàn bộ công thức. Mỗi chỉ số chỉ được tính ở đây.
export const GROUPS = [
  { id: 'beer', name: 'Beer', type: 'bev' }, { id: 'cocktail', name: 'Cocktail', type: 'bev' }, { id: 'mocktail', name: 'Mocktail', type: 'bev' },
  { id: 'spirit', name: 'Spirit', type: 'bev' }, { id: 'sparkling', name: 'Sparkling/Champagne', type: 'bev' }, { id: 'wine', name: 'Wine', type: 'bev' },
  { id: 'coffee', name: 'Coffee & Juice', type: 'bev' }, { id: 'soft', name: 'Soft Drink', type: 'bev' },
  { id: 'cbeer', name: 'Combo Beer', type: 'combo' }, { id: 'crum', name: 'Combo Rượu', type: 'combo' },
  { id: 'cct', name: 'Combo Cocktail', type: 'cct' }, { id: 'food', name: 'Food', type: 'food' },
  { id: 'souvenir', name: 'Souvenir', type: 'souvenir' }, { id: 'other', name: 'Khác', type: 'other' }
];
export const WINES = [{ id: 'red', name: 'Vang đỏ' }, { id: 'white', name: 'Vang trắng' }, { id: 'rose', name: 'Vang hồng' }];
export const TYPES = [
  { id: 'bev', name: 'Beverage' }, { id: 'combo', name: 'Combo Beer & Rượu' }, { id: 'cct', name: 'Combo Cocktail' },
  { id: 'food', name: 'Food' }, { id: 'souvenir', name: 'Souvenir' }, { id: 'other', name: 'Khác' }
];
export const OPS = [
  { id: 'weather', name: 'Thời tiết', opts: ['Nắng đẹp', 'Nhiều mây', 'Mưa rải rác', 'Mưa cả ngày', 'Bão'], okN: 2 },
  { id: 'staff', name: 'Nhân sự', opts: ['Đầy đủ', 'Cắt ca', 'Thiếu người'] },
  { id: 'tech', name: 'Kỹ thuật', opts: ['Không có sự cố', 'Có sự cố'], desc: 1 },
  { id: 'show', name: 'Trình diễn', opts: ['Không có sự cố', 'Cắt giảm', 'Có sự cố'], desc: 1 },
  { id: 'complaint', name: 'Phàn nàn khách', opts: ['Không có', 'Có phàn nàn'], desc: 1 },
  { id: 'incident', name: 'Sự cố khách', opts: ['Không có', 'Có sự cố'], desc: 1 },
  { id: 'goods', name: 'Hàng hóa/MS', opts: ['Đầy đủ', 'Thiếu hàng', 'Có sự cố'], desc: 1 },
  { id: 'event', name: 'Loại sự kiện', opts: ['Không', 'Event', 'Party', 'Show đặc biệt'], neutral: 1 }
];
export const LIMITS = { pay: 1000, pos: 10, vatMin: 0.08, vatMax: 0.1, kbMin: 1, kbMax: 6, ta: 0.5, disc: 0.02 };
// ===== VAT: hết năm 2026 theo từng outlet, từ 01/01/2027 là 10% cho mọi mặt hàng. d là ngày hoặc tháng =====
export const VAT27 = { from: '2027-01', rate: 0.1 };
export const vat10 = d => !!d && d.slice(0, 7) >= VAT27.from;
export const vatRate = (out, d) => (vat10(d) ? VAT27.rate : n(out.vat_eff));
export const limitsOf = (out, d) => ({ ...LIMITS, ...(out.limits || {}), ...(vat10(d) ? { vatMin: VAT27.rate, vatMax: VAT27.rate } : {}) });
// ===== Ca làm việc: phút trong ngày kinh doanh, từ 05:00 hôm nay (300) đến 05:00 hôm sau (1740) =====
export const DAY0 = 300, DAY1 = 1740;
export const hm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const hours = s => s.id === OUT.id ? '–' : hm(s.from) + ' – ' + hm(s.to);
export const OUT = { id: '_', name: 'Ngoài ca', c: -1 }; // doanh thu theo giờ không nằm trong ca nào
export const CKDAY = 7; // ngày CukCuk chạy từ 7 giờ đến trước 7 giờ sáng hôm sau
export const hourAt = h => (h < CKDAY ? h + 24 : h) * 60;
export const shiftsOf = (out, old) => (out.shifts || []).filter(s => !s.off || old?.(s)).sort((a, b) => a.from - b.from || a.to - b.to);
export const shiftAt = (out, min) => { const m = min < DAY0 ? min + 1440 : min; return shiftsOf(out).find(s => m >= s.from && m < endOf(s)); };
export const endOf = s => (s.to >= DAY1 ? CKDAY * 60 + 1440 : s.to); // ca kết thúc 05:00 nhận luôn hoá đơn 5–7 giờ sáng của ngày CukCuk
export const isCa = k => /^[ch][pb]?_/.test(k); // c_ DT++, cp_ Pax, cb_ Bill của từng ca; h_, hp_, hb_ kèm 0…23: cùng ba số đó theo từng giờ
export const hasHours = (d, p = 'h_') => Object.keys(d).some(k => k.startsWith(p));
// Chia số theo giờ vào các ca; phần không thuộc ca nào nằm ở '_'. Tổng luôn bằng số gốc
function byShift(data, p, out) {
  const r = {}, L = shiftsOf(out); let sum = 0;
  for (let h = 0; h < 24; h++) {
    let left = n(data[p + h]), rem = 60; if (!left) continue; sum += left; const a = hourAt(h);
    for (const s of L) { const k = Math.min(rem, Math.min(endOf(s), a + 60) - Math.max(s.from, a)); if (k <= 0) continue; const v = Math.round(left * k / rem); r[s.id] = (r[s.id] || 0) + v; left -= v; rem -= k; }
    if (left) r._ = (r._ || 0) + left;
  }
  return { r, sum };
}
export const n = v => (typeof v === 'number' && isFinite(v) ? v : 0);

// ===== Ngày tháng (chuỗi YYYY-MM-DD, không phụ thuộc múi giờ máy) =====
export const toD = s => new Date(s + 'T00:00:00Z');
export const iso = d => d.toISOString().slice(0, 10);
export const addDays = (s, k) => { const d = toD(s); d.setUTCDate(d.getUTCDate() + k); return iso(d); };
export const dow = s => (toD(s).getUTCDay() + 6) % 7; // 0 = Thứ 2
export const ymOf = s => s.slice(0, 7);
export const daysIn = ym => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
export const range = (a, b) => { const r = []; for (let d = a; d <= b; d = addDays(d, 1)) r.push(d); return r; };
export const todayVN = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
export const addMonths = (s, k) => {
  const [y, m, d] = s.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + k, 1)), ym = iso(t).slice(0, 7);
  return ym + '-' + String(Math.min(d, daysIn(ym))).padStart(2, '0');
};
export function period(kind, d) {
  const ym = ymOf(d), y = d.slice(0, 4), m = +d.slice(5, 7);
  if (kind === 'day') return { from: d, to: d };
  if (kind === 'week') { const a = addDays(d, -dow(d)); return { from: a, to: addDays(a, 6) }; }
  if (kind === 'month') return { from: ym + '-01', to: ym + '-' + daysIn(ym) };
  if (kind === 'quarter') { const q = Math.floor((m - 1) / 3) * 3 + 1, e = y + '-' + String(q + 2).padStart(2, '0'); return { from: y + '-' + String(q).padStart(2, '0') + '-01', to: e + '-' + daysIn(e) }; }
  return { from: y + '-01-01', to: y + '-12-31' };
}
export function shift(kind, d, k) {
  if (kind === 'day') return addDays(d, k);
  if (kind === 'week') return addDays(d, 7 * k);
  return addMonths(d, k * ({ month: 1, quarter: 3, year: 12 })[kind]);
}
// Ngày tương ứng ở kỳ trước / cùng kỳ năm trước
export const prevDate = (kind, d) => kind === 'day' || kind === 'week' ? addDays(d, -7) : addMonths(d, -({ month: 1, quarter: 3, year: 12 })[kind]);
export const lastYear = (kind, d) => kind === 'day' || kind === 'week' ? addDays(d, -364) : addMonths(d, -12);

// ===== Một ngày =====
export function gross(g) { return GROUPS.reduce((s, x) => s + n(g?.[x.id]), 0); }
export function computeDay(data, out) {
  const g = data.g || {}, r = n(out.svc_rate);
  const G = gross(g), disc = n(data.disc), foc = n(data.foc), sur = n(data.sur), vat = n(data.vat), base = G - disc - foc;
  const isvc = n(data.svc) > 0 ? n(data.svc) : out.svc_incl ? Math.round(base * r / (1 + r)) : Math.round((base + sur) * r), inet = base + sur - (out.svc_incl ? isvc : 0);
  const calc = inet + isvc + vat, dt = n(data.pos) > 0 ? n(data.pos) : calc;
  // Có DT++ và VAT từ bảng kê thì DT thuần tính từ bảng kê (theo giờ khách vào), không phụ thuộc file theo món đủ hay thiếu
  const sub = n(data.pos) > vat && vat > 0 ? data.pos - vat : 0, bill0 = sub > 0 && sub !== calc - vat;
  const svc = !bill0 ? isvc : n(data.svc) > 0 ? n(data.svc) : Math.round(sub * r / (1 + r)), net = bill0 ? sub - svc : inet, gap = bill0 ? sub - (calc - vat) : 0; // gap: hoá đơn trừ phần món
  const pax = n(data.pax), bill = n(data.bill);
  const pay = n(data.card) + n(data.trf) + n(data.cardtrf) + n(data.cash) + n(data.debt) + n(data.exp);
  const t = {}; for (const x of TYPES) t[x.id] = 0; for (const x of GROUPS) t[x.type] += n(g[x.id]);
  const ca = {}; let caDt = 0, caPax = 0, caBill = 0;
  // Có số theo giờ thì DT++ của ca luôn tính từ giờ, nên đổi khung ca là số tự chia lại
  const by = p => hasHours(data, p) ? byShift(data, p, out) : null, hr = by('h_'), hp = by('hp_'), hb = by('hb_'), hs = hr?.sum || 0;
  const add = (id, c) => { if (c.dt || c.pax || c.bill) { ca[id] = c; caDt += c.dt; caPax += c.pax; caBill += c.bill; } };
  for (const s of out.shifts || []) add(s.id, { dt: n(hr ? hr.r[s.id] : data['c_' + s.id]), pax: n(hp ? hp.r[s.id] : data['cp_' + s.id]), bill: n(hb ? hb.r[s.id] : data['cb_' + s.id]) });
  add('_', { dt: n(hr?.r._), pax: n(hp?.r._), bill: n(hb?.r._) });
  const focv = n(data.focv), focn = n(data.focn); // FOC ghi bằng hoá đơn huỷ trên CukCuk: chỉ theo dõi, không tính vào doanh thu
  return { inet, gap, focv, focn, hs, ca, caDt, caPax, caBill, gross: G, disc, foc, sur, svc, vat, net, calc, dt, pax, bill, pay, g, t };
}
// ===== Đối chiếu thanh toán: số CukCuk (p) với số kế toán nhập (a) =====
export const ACCT = [['cash', 'Tiền mặt'], ['card', 'Thẻ'], ['trf', 'Chuyển khoản']];
// st của từng hình thức: ok khớp, off lệch, none chưa nhập, '' không phát sinh. Ngày chỉ có số gộp Thẻ/CK thì so tổng thẻ và chuyển khoản
export function reconcile(p, a) {
  const has = k => typeof a?.[k] === 'number', one = (cuk, acc) => ({ cuk, acc, diff: acc == null ? null : acc - cuk, st: acc == null ? (cuk ? 'none' : '') : acc === cuk ? 'ok' : 'off' }), r = {};
  if (n(p?.cardtrf) > 0) { r.cash = one(n(p.cash), has('cash') ? a.cash : null); const c = n(p.card) + n(p.trf) + n(p.cardtrf), v = n(a?.card) + n(a?.trf); r.card = r.trf = r.cardtrf = one(c, has('card') && has('trf') || v === c ? v : null); } // mới nhập một nửa thì chưa kết luận
  else for (const [k] of ACCT) r[k] = one(n(p?.[k]), has(k) ? a[k] : null);
  const st = ACCT.map(([k]) => r[k].st);
  return { r, st: !ACCT.some(([k]) => has(k)) ? 'none' : !p ? 'wait' : st.includes('off') ? 'off' : st.includes('none') ? 'part' : 'ok' };
}
const div = (a, b) => (b > 0 ? a / b : null);
// Xem một kết quả cộng dồn theo thước đo đang chọn. DT++: TA = DT++ ÷ Pax. DT thuần: nhóm món, ca, DT/Bill… quy về DT thuần theo tỷ lệ của từng ngày, từng outlet
export const inKey = (a, key) => a && (key === 'net' ? { ...a, ...a.nv } : { ...a, ta: a.taDt });

export function checks(rec, out, ctx = {}) {
  const day = ctx.d || rec.d, L = limitsOf(out, day), x = computeDay(rec.data, out), d = rec.data, err = [], warn = [];
  if (!(x.gross > 0)) return { err, warn, empty: true };
  if (!x.pax) err.push('Thiếu Pax');
  if (!x.bill) err.push('Thiếu Bill');
  if (x.pay > 0 && Math.abs(x.pay - x.dt) > L.pay) err.push('Thanh toán lệch DT++ ' + sgn(x.pay - x.dt));
  if (x.pay === 0) err.push('Thiếu thanh toán');
  if (n(d.pos) > 0 && Math.abs(d.pos - x.calc) > L.pos) warn.push('DT++ POS lệch DT++ tính ' + sgn(d.pos - x.calc));
  if (x.caDt > 0 && Math.abs(x.caDt - x.dt) > L.pay) warn.push('Tổng các ca lệch DT++ ' + sgn(x.caDt - x.dt));
  if (x.caPax > 0 && x.caPax !== x.pax) warn.push('Pax các ca lệch tổng Pax');
  if (x.caBill > 0 && x.caBill !== x.bill) warn.push('Bill các ca lệch tổng Bill');
  const vr = div(x.vat, x.net + x.svc); if (vr !== null && (vr < L.vatMin - 5e-5 || vr > L.vatMax + 5e-5)) warn.push('VAT ' + (vr * 100).toFixed(vat10(day) ? 2 : 1).replace('.', ',') + (vat10(day) ? '%, phải là 10%' : '% ngoài ngưỡng'));
  const kb = div(x.pax, x.bill); if (kb !== null && x.pax && (kb < L.kbMin || kb > L.kbMax)) warn.push('Khách/Bill ngoài ngưỡng');
  if (x.pax > n(out.capacity)) warn.push('Pax vượt sức chứa');
  if (ctx.taAvg > 0 && x.pax && Math.abs(x.net / x.pax / ctx.taAvg - 1) > L.ta) warn.push('TA lệch bình quân cùng thứ');
  if ((x.disc + x.foc) / x.gross > L.disc) warn.push('Giảm giá + FOC ' + ((x.disc + x.foc) / x.gross * 100).toFixed(1).replace('.', ',') + '%');
  if (ctx.ops && OPS.some(o => !ctx.ops[o.id])) warn.push('Thiếu trường vận hành');
  return { err, warn };
}
const sgn = v => (v > 0 ? '+' : '−') + Math.abs(Math.round(v)).toLocaleString('vi-VN') + ' ₫';

// ===== Mục tiêu =====
export const factor = (out, d) => (1 + n(out.svc_rate)) * (1 + vatRate(out, d)); // DT thuần → DT++
// Phân bổ một tổng tháng ra từng ngày. wd/we: phần Thứ 2–5 và Thứ 6–CN nếu kế hoạch có tách
export function spread(ym, total, coef, wd, we) {
  const k = daysIn(ym), days = Array.from({ length: k }, (_, i) => ym + '-' + String(i + 1).padStart(2, '0')), c = days.map(d => n(coef?.[dow(d)]) || 1);
  const sum = f => days.reduce((s, d, i) => s + (f(d) ? c[i] : 0), 0), wk = d => dow(d) < 4, A = sum(() => 1), W = sum(wk), E = sum(d => !wk(d));
  const split = n(wd) > 0 && n(we) > 0, rest = split ? total - wd - we : total, o = {};
  days.forEach((d, i) => { o[d] = c[i] * (rest / A + (split ? (wk(d) ? wd / W : we / E) : 0)); });
  return o;
}
export function monthTargets(out, t, ym) { // → {ngày: DT++ mục tiêu}
  if (!t) return null;
  const f = factor(out, ym), total = n(t.dt) > 0 ? t.dt : n(t.net) * f; if (!(total > 0)) return null;
  const s = total / (n(t.dt) > 0 ? t.dt : t.net * f), o = spread(ym, total, out.coef, n(t.wd) * f * s, n(t.we) * f * s);
  const ov = Object.entries(t.ov || {}).filter(([d, v]) => o[d] !== undefined && n(v) > 0);
  if (ov.length) {
    const fixed = ov.reduce((s, [, v]) => s + v, 0), keys = new Set(ov.map(([d]) => d)), left = Object.keys(o).filter(d => !keys.has(d)), sumL = left.reduce((s, d) => s + o[d], 0);
    left.forEach(d => { o[d] = sumL > 0 ? o[d] * Math.max(0, total - fixed) / sumL : 0; }); ov.forEach(([d, v]) => { o[d] = v; });
  }
  return o;
}

// ===== Bộ dữ liệu =====
export class Data {
  constructor({ outlets = [], daily = [], ops = [], targets = [], history = [], acct = [] }) {
    this.out = Object.fromEntries(outlets.map(o => [o.id, o])); this.ids = outlets.filter(o => o.active !== false).map(o => o.id);
    this.day = new Map(daily.map(r => [r.o + '|' + r.d, r])); this.ops = new Map(ops.map(r => [r.o + '|' + r.d, r.data || {}]));
    this.tg = new Map(targets.map(r => [r.o + '|' + r.ym, r.data || {}])); this.hist = new Map(history.map(r => [r.o + '|' + r.ym, r]));
    this.acct = new Map(acct.map(r => [r.o + '|' + r.d, r]));
    this._t = new Map(); this._e = new Map(); this._c = new Map();
    this.realYm = new Set(daily.filter(r => this.counted(r)).map(r => r.o + '|' + ymOf(r.d)));
  }
  counted(r) { return !!r && r.status !== 'draft' && gross(r.data.g) > 0; }
  rec(o, d) { return this.day.get(o + '|' + d); }
  calc(o, d) { // số thật của một ngày
    const k = o + '|' + d; if (this._c.has(k)) return this._c.get(k);
    const r = this.day.get(k), v = this.counted(r) ? { ...computeDay(r.data, this.out[o]), ops: this.ops.get(k) } : null; this._c.set(k, v); return v;
  }
  target(o, d) {
    const k = o + '|' + ymOf(d); if (!this._t.has(k)) this._t.set(k, monthTargets(this.out[o], this.tg.get(k), ymOf(d)));
    return this._t.get(k)?.[d] ?? null;
  }
  est(o, d) { // số ước tính của tháng chưa có số theo ngày
    const ym = ymOf(d), k = o + '|' + ym; if (this.realYm.has(k)) return null;
    if (!this._e.has(k)) {
      const h = this.hist.get(k); let v = null;
      if (h) {
        const nx = this.tg.get(o + '|' + addMonths(ym + '-01', 12).slice(0, 7)) || {}, ym2 = addMonths(ym + '-01', 12).slice(0, 7), cnt = (m, f) => range(m + '-01', m + '-' + daysIn(m)).filter(f).length;
        let wd = 0, we = 0; if (n(nx.wd) > 0 && n(nx.we) > 0) { const wk = x => dow(x) < 4, a = nx.wd / cnt(ym2, wk) * cnt(ym, wk), b = nx.we / cnt(ym2, x => !wk(x)) * cnt(ym, x => !wk(x)), s = h.net / (a + b); wd = a * s; we = b * s; }
        v = { net: spread(ym, h.net, this.out[o].coef, wd, we), pax: spread(ym, n(h.pax), this.out[o].coef, wd * n(h.pax) / h.net, we * n(h.pax) / h.net) };
      }
      this._e.set(k, v);
    }
    const v = this._e.get(k); return v ? { net: v.net[d], dt: v.net[d] * factor(this.out[o], d), pax: v.pax[d], est: true } : null;
  }
  last(os = this.ids, max = '9999') { let m = null; for (const [k, r] of this.day) { const [o, d] = k.split('|'); if (os.includes(o) && d <= max && this.counted(r) && (!m || d > m)) m = d; } return m; }
  // 12 tháng của một năm: cả tháng (ước tính, hoặc mục tiêu nếu không có ước tính) và thực đạt, không cộng lẫn
  months(o, y) {
    return Array.from({ length: 12 }, (_, i) => {
      const ym = `${y}-${String(i + 1).padStart(2, '0')}`, f = factor(this.out[o], ym), h = this.hist.get(o + '|' + ym), t = this.tg.get(o + '|' + ym) || {};
      const base = h ? { net: h.net, dt: h.net * f, pax: n(h.pax) || null } : n(t.dt) > 0 || n(t.net) > 0 ? { net: n(t.dt) > 0 ? t.dt / f : t.net, dt: n(t.dt) > 0 ? t.dt : t.net * f, pax: n(t.pax) || null } : null;
      const a = this.agg([o], range(ym + '-01', ym + '-' + daysIn(ym)), { est: false });
      return { ym, est: !!h, base, act: a.n ? { net: a.net, dt: a.dt, pax: a.pax, last: this.last([o], ym + '-31') } : null };
    });
  }
  // Cộng dồn tử và mẫu, sau đó mới chia
  agg(os, dates, { est = true, only } = {}) {
    const a = { dt: 0, net: 0, gross: 0, pax: 0, bill: 0, disc: 0, foc: 0, focv: 0, focn: 0, sur: 0, svc: 0, vat: 0, calc: 0, gap: 0, n: 0, nEst: 0, days: 0, g: {}, t: {}, pays: {}, ca: {}, caDt: 0, caN: 0, bDt: 0, bPax: 0, bBev: 0, bFood: 0, pNet: 0, pDt: 0, pPax: 0, bBill: 0, nv: { gross: 0, g: {}, t: {}, ca: {}, caDt: 0, bDt: 0, bBev: 0, bFood: 0 } }, w = a.nv;
    for (const d of dates) {
      let any = false;
      for (const o of os) {
        if (only && !only(o, d)) continue;
        const x = this.calc(o, d);
        if (!x) { const e = est && this.est(o, d); if (e) { a.dt += e.dt; a.net += e.net; a.pax += e.pax; a.pNet += e.net; a.pDt += e.dt; a.pPax += e.pax; a.nEst++; any = true; } continue; }
        a.n++; any = true; for (const k of ['dt', 'net', 'gross', 'pax', 'bill', 'disc', 'foc', 'focv', 'focn', 'sur', 'svc', 'vat', 'calc', 'gap']) a[k] += x[k];
        const kg = div(x.inet, x.gross) || 0, kd = div(x.net, x.dt) || 0; w.gross += x.inet; // tỷ lệ về DT thuần: từ DT+ và từ DT++
        for (const k in x.t) { a.t[k] = (a.t[k] || 0) + x.t[k]; w.t[k] = (w.t[k] || 0) + x.t[k] * kg; }
        for (const { id } of [...GROUPS, ...WINES]) { a.g[id] = (a.g[id] || 0) + n(x.g[id]); w.g[id] = (w.g[id] || 0) + n(x.g[id]) * kg; }
        const r = this.rec(o, d).data; for (const k of ['card', 'trf', 'cardtrf', 'cash', 'debt', 'exp']) a.pays[k] = (a.pays[k] || 0) + n(r[k]);
        if (x.bill) { a.bBill += x.bill; a.bDt += x.dt; a.bPax += x.pax; a.bBev += x.t.bev; a.bFood += x.t.food; w.bDt += x.net; w.bBev += x.t.bev * kg; w.bFood += x.t.food * kg; }
        if (x.pax) { a.pNet += x.net; a.pDt += x.dt; a.pPax += x.pax; }
        if (x.caDt) { a.caN++; for (const [r, q] of [[a, 1], [w, kd]]) { r.caDt += x.caDt * q; for (const k in x.ca) { const c = r.ca[o + '|' + k] ||= { dt: 0, pax: 0, bill: 0, pDt: 0, bDt: 0, n: 0 }, v = x.ca[k], m = v.dt * q; c.dt += m; c.pax += v.pax; c.bill += v.bill; c.n++; if (v.pax) c.pDt += m; if (v.bill) c.bDt += m; } } }
      }
      if (any) a.days++;
    }
    a.pay = Object.values(a.pays).reduce((s, v) => s + v, 0);
    a.ta = div(a.pNet, a.pPax); a.taDt = div(a.pDt, a.pPax); a.kb = div(a.bPax, a.bBill); for (const r of [a, w]) { r.perBill = div(r.bDt, a.bBill); r.bevBill = div(r.bBev, a.bBill); r.foodBill = div(r.bFood, a.bBill); }
    a.empty = a.n + a.nEst === 0; a.isEst = a.nEst > 0; if (!a.n) a.bill = null; return a;
  }
  // Các dòng theo ca của một outlet: ca đang dùng và ca cũ có số trong kỳ
  shiftRows(o, a) { return shiftsOf(this.out[o], s => a.ca[o + '|' + s.id]).map(s => { const c = a.ca[o + '|' + s.id] || { dt: 0, pax: 0, bill: 0, n: 0 }; return { ...c, o, s, perPax: div(c.pDt, c.pax), perBill: div(c.bDt, c.bill) }; }).concat(a.ca[o + '|_'] ? [{ ...a.ca[o + '|_'], o, s: OUT, perPax: div(a.ca[o + '|_'].pDt, a.ca[o + '|_'].pax), perBill: div(a.ca[o + '|_'].bDt, a.ca[o + '|_'].bill) }] : []); }
  sumTarget(os, dates, only) { let s = 0, any = false; for (const d of dates) for (const o of os) { if (only && !only(o, d)) continue; const t = this.target(o, d); if (t !== null) { s += t; any = true; } } return any ? s : null; }
  netRatio(o, d) { return 1 / factor(this.out[o], d); }
  sumTargetNet(os, dates, only) { let s = 0, any = false; for (const o of os) for (const d of dates) { if (only && !only(o, d)) continue; const t = this.target(o, d); if (t !== null) { s += t * this.netRatio(o, d); any = true; } } return any ? s : null; }
  // So kỳ: chỉ những ngày mà cả hai kỳ đều có số
  compare(os, dates, kind, map) {
    const pair = (o, d) => { const p = map(kind, d); return !!(this.calc(o, d) || this.est(o, d)) && !!(this.calc(o, p) || this.est(o, p)); };
    const uniq = new Map(); for (const d of dates) { const p = map(kind, d); if (!uniq.has(p)) uniq.set(p, d); }
    const cur = [...uniq.values()], back = [...uniq.keys()], rev = uniq;
    const a = this.agg(os, cur, { only: pair }), b = this.agg(os, back, { only: (o, p) => pair(o, rev.get(p)) });
    return b.empty ? null : { cur: a, base: b };
  }
  avgDow(o, d, dates, key) { const v = dates.filter(x => dow(x) === dow(d)).map(x => this.calc(o, x)).filter(Boolean).map(key); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
  taAvg(o, d) { const p = period('month', d), v = range(p.from, p.to).filter(x => dow(x) === dow(d)).map(x => this.calc(o, x)).filter(x => x && x.pax); return v.length ? v.reduce((s, x) => s + x.net / x.pax, 0) / v.length : 0; }
  // Dự báo cuối kỳ cho một outlet
  forecast(o, kind, from, to, asof, key = 'dt') {
    const done = range(from, asof < to ? asof : to), acc = this.agg([o], done)[key]; if (asof >= to) return acc;
    const val = x => x[key], ratio = key === 'net' ? this.netRatio(o, to) : 1; let s = acc;
    if (kind === 'month') {
      const real = done.map(d => this.calc(o, d)).filter(Boolean); if (!real.length) return null; const mean = real.reduce((a, x) => a + val(x), 0) / real.length;
      for (const d of range(addDays(asof, 1), to)) s += this.avgDow(o, d, done, val) ?? mean; return s;
    }
    const withT = done.filter(d => this.calc(o, d) && this.target(o, d) !== null), t = this.sumTarget([o], withT); if (!t) return null;
    const rate = this.agg([o], withT)[key] / (t * ratio); for (const d of range(addDays(asof, 1), to)) { const x = this.target(o, d); if (x === null) return null; s += x * ratio * rate; } return s;
  }
  // null khi ngày đó chưa có số CukCuk và kế toán cũng chưa nhập
  recon(o, d) { const r = this.rec(o, d), a = this.acct.get(o + '|' + d), p = r && gross(r.data.g) > 0 ? r.data : null; return p || a ? reconcile(p, a) : null; }
  check(o, d) { const r = this.rec(o, d); return r ? checks(r, this.out[o], { taAvg: this.taAvg(o, d), ops: this.ops.get(o + '|' + d) }) : null; }
}
