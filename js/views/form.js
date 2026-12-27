// Màn hình nhập số một ngày
import { GROUPS, WINES, OPS, LIMITS, computeDay, checks, gross, addDays, dow, todayVN, n, shiftsOf, hours, hasHours } from '../calc.js';
import { esc, vnd, num, pct, short, dmy, dm, DOWL } from '../fmt.js';
import { $, $$, chip, toast, busy, dialog, bindMoney, parseMoney, money } from '../ui.js';
import { ring } from '../charts.js';
import { icon } from '../icons.js';
import { TC, sColor } from './common.js';

const STEPS = [['rev', 'Doanh thu', 'rev'], ['tax', 'Thuế phí', 'bill'], ['pay', 'Thanh toán', 'card'], ['cus', 'Khách', 'pax'], ['ca', 'Theo ca', 's3'], ['ops', 'Vận hành', 'ops']];
const PARTS = [['Đồ uống', ['bev']], ['Combo', ['combo', 'cct']], ['Food và khác', ['food', 'souvenir', 'other']]];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const MONEY = 'data-money inputmode="numeric"';

const tile = (name, label, value, { ic, color = 'var(--accent)', attrs = MONEY, foot = '' } = {}) =>
  `<label class="tile" style="--c:${color}"><span class="ico">${ic}</span><span class="nm">${esc(label).replace('/', '/<wbr>')}</span><input name="${name}" value="${esc(value ?? '')}" ${attrs} autocomplete="off" placeholder="0"><small>${foot}</small></label>`;
const text = (name, label, value, attrs) => `<label class="fld">${esc(label)}<input name="${name}" value="${esc(value ?? '')}" ${attrs} autocomplete="off"></label>`;

export default function form(el, S, o, ST) {
  const D = S.D, d = S.q.d, out = D.out[o], r = D.rec(o, d), v = r?.data || { g: {} }, O = D.ops.get(o + '|' + d) || {}, vo = S.can('view_ops', o), kd = `rev-draft-${S.email}-${o}-${d}`;
  const L = { ...LIMITS, ...out.limits }, target = D.target(o, d), wine = out.wine_detail, byHour = hasHours(v), HK = { c_: 'h_', cp_: 'hp_', cb_: 'hb_' }, fix = Object.keys(HK).filter(k => hasHours(v, HK[k])), shifts = shiftsOf(out, s => Object.keys(HK).some(k => !fix.includes(k) && v[k + s.id])), steps = STEPS.filter(s => (s[0] !== 'ops' || vo) && (s[0] !== 'ca' || shifts.length));
  const back = D.calc(o, addDays(d, -7)) ? D.rec(o, addDays(d, -7)).data : null, was = x => x ? `Tuần trước ${short(x)}` : '';
  let streak = 0; for (let x = D.calc(o, d) ? d : addDays(d, -1); D.calc(o, x); x = addDays(x, -1)) streak++;

  // ----- Các khối nhập -----
  const color = g => TC[g.type], G = id => money(v.g[id]);
  const revTile = g => g.id === 'wine' && wine
    ? WINES.map(w => tile('g.' + w.id, w.name, G(w.id) || (w.id === 'red' && !v.g.red && !v.g.white && !v.g.rose ? G('wine') : ''), { ic: icon(w.id), color: color(g), foot: was(back?.g[w.id]) })).join('')
    : tile('g.' + g.id, g.name, G(g.id), { ic: icon(g.id), color: color(g), foot: was(back?.g[g.id]) });
  const plain = xs => `<div class="tiles">${xs.map(([k, l, c]) => tile(k, l, money(v[k]), { ic: icon(k), color: c })).join('')}</div>`;
  const sect = (id, body, side = '') => { const [, name, ico] = STEPS.find(s => s[0] === id); return `<section class="card step" id="st-${id}"><header><h2>${icon(ico)}${name}</h2><div class="tools" id="tag-${id}">${side}</div></header>${body}</section>`; };
  const choice = x => {
    const cur = O[x.id] || x.opts[0], opts = x.opts.includes(cur) ? x.opts : [cur, ...x.opts];
    return `<div class="ask" data-ask="${x.id}"><div class="q" id="q-${x.id}">${x.name}</div><div class="opts" role="radiogroup" aria-labelledby="q-${x.id}">${opts.map(q => `<label class="opt ${!x.neutral && x.opts.indexOf(q) >= (x.okN || 1) ? 'iss' : ''}"><input type="radio" name="o.${x.id}" value="${esc(q)}" ${q === cur ? 'checked' : ''}><span>${esc(q)}</span></label>`).join('')}</div>${x.desc || O[x.id + '_d'] ? `<input class="more" name="o.${x.id}_d" value="${esc(O[x.id + '_d'] || '')}" maxlength="1000" placeholder="Mô tả" aria-label="Mô tả ${x.name.toLowerCase()}" autocomplete="off">` : ''}</div>`;
  };
  const hour = new Date(Date.now() + 7 * 36e5).getUTCHours(), hello = `Chào buổi ${hour < 11 ? 'sáng' : hour < 13 ? 'trưa' : hour < 18 ? 'chiều' : 'tối'}${S.me.name ? ', ' + S.me.name : ''}`;

  el.innerHTML = `<div class="ent" style="--oc:${esc(out.color)}"><form id="f" novalidate>
  <div class="ban"><div class="tools"><span class="pill">${esc(hello)}</span>${streak > 1 ? `<span class="pill">${icon('streak')}${streak} ngày liên tiếp</span>` : ''}${`<span class="pill st">${esc(r ? ST[r.status][0] : 'Chưa nhập')}</span>`}</div>
    <h2>${esc(out.name)}</h2><p>${DOWL[dow(d)]}, ${dmy(d)}</p>
    <div class="live"><div><span>DT++</span><b id="big">0 ₫</b></div><p id="cheer"></p></div>
    ${target ? `<div class="road"><i id="bar"></i><u></u><u></u></div><div class="goal"><span id="gone"></span><span>Mục tiêu ${short(target)}</span></div>` : ''}</div>
  <nav class="steps" aria-label="Các phần">${steps.map(([k, l, i]) => `<button type="button" data-step="${k}">${icon(i)}${l}<span class="ok1">${icon('done')}</span></button>`).join('')}</nav>
  ${sect('rev', PARTS.map(([t, ty]) => `<h3>${t}</h3><div class="tiles">${GROUPS.filter(g => ty.includes(g.type)).map(revTile).join('')}</div>`).join(''))}
  ${sect('tax', plain([['disc', 'Giảm giá', '#c02b2b'], ['foc', 'FOC', '#c02b2b'], ['sur', 'Phụ thu', '#17803d'], ['vat', 'VAT', '#2b5f9e'], ['svc', 'Phí dịch vụ POS', '#2b5f9e'], ['pos', 'DT++ POS', '#6a4ce2']]))}
  ${sect('pay', plain([['card', 'Thẻ', '#2b5f9e'], ['trf', 'Chuyển khoản', '#2b5f9e'], ...(v.cardtrf ? [['cardtrf', 'Thẻ/CK', '#2b5f9e']] : []), ['cash', 'Tiền mặt', '#17803d'], ['debt', 'Công nợ', '#b45309'], ['exp', 'Chi', '#b45309']]))}
  ${sect('cus', `<div class="tiles">${[['pax', 'Pax'], ['bill', 'Bill']].map(([k, l]) => tile(k, l, money(v[k]), { ic: icon(k), color: '#0f9d94', foot: back?.[k] ? 'Tuần trước ' + num(back[k]) : '' })).join('')}</div>`)}
  ${shifts.length ? sect('ca', shifts.map(s => `<div class="cah"><h3><b>${esc(s.name)}</b> ${hours(s)}</h3><button type="button" class="btn tiny" data-rest="${s.id}" hidden>Điền phần còn lại</button></div><div class="tiles">${[['c_', 'DT++', 'pos'], ['cp_', 'Pax', 'pax'], ['cb_', 'Bill', 'bill']].map(([k, l, i]) => tile(k + s.id, l, money(v[k + s.id]), { ic: icon(i), color: sColor(s), attrs: fix.includes(k) ? MONEY + ' readonly tabindex="-1"' : MONEY, foot: fix.includes(k) ? 'Theo giờ CukCuk' : back?.[k + s.id] ? 'Tuần trước ' + (k === 'c_' ? short : num)(back[k + s.id]) : '' })).join('')}</div>`).join('') + `<div class="shift" aria-hidden="true">${shifts.map(s => `<i style="background:${sColor(s)}"></i>`).join('')}</div>`) : ''}
  ${vo ? sect('ops', `<div class="asks">${OPS.map(choice).join('')}</div>
    <label class="fld w">Diễn biến trong ngày<textarea name="o.note" rows="3" maxlength="3000">${esc(O.note || '')}</textarea></label>
    <label class="fld w">Đề xuất khẩn<textarea name="o.urgent" rows="2" maxlength="2000">${esc(O.urgent || '')}</textarea></label>
    <div class="form" id="urg">${text('o.owner', 'Người phụ trách', O.owner, 'maxlength="100"')}${text('o.due', 'Hạn xử lý', O.due, 'type="date"')}<label class="fld">Trạng thái xử lý<select name="o.ustatus">${['Mở', 'Đang xử lý', 'Hoàn thành'].map(q => `<option ${q === O.ustatus ? 'selected' : ''}>${q}</option>`).join('')}</select></label></div>`) : ''}</form>
  <aside class="sum"><div id="ring"></div><div class="nums"><div><span>Tổng DT</span><b id="xg"></b></div><div><span>DT++</span><b id="xd"></b></div><div><span>Lệch POS</span><b id="xp"></b></div><div><span>Lệch thanh toán</span><b id="xt"></b></div><div><span>% mục tiêu</span><b id="xm"></b></div></div><ul id="ck"></ul><div class="act"><button class="btn" data-sv="draft">Lưu nháp</button><button class="btn primary" data-sv="entered">Chốt số</button></div></aside></div>`;

  // ----- Đọc và tính trực tiếp -----
  const f = $('#f', el), q$ = s => $(s, el), fields = () => [...f.elements].filter(i => i.name && (i.type !== 'radio' || i.checked));
  const read = () => {
    const q = { g: {} }, op = {}; let bad = false;
    for (const i of fields()) {
      if (i.name.startsWith('o.')) { const s = i.value.trim(); if (s) op[i.name.slice(2)] = s; continue; }
      const x = i.dataset.money !== undefined ? parseMoney(i.value) : i.value === '' ? null : Number(i.value);
      if (Number.isNaN(x) || x < 0 || (i.validity && i.validity.badInput)) { bad = true; continue; }
      if (x) (i.name.startsWith('g.') ? q.g : q)[i.name.replace('g.', '')] = x;
    }
    if (wine) { const w = WINES.reduce((s, x) => s + n(q.g[x.id]), 0); if (w) q.g.wine = w; }
    for (const p of fix) { for (const k in q) if (k.startsWith(p)) delete q[k]; for (const k in v) if (k.startsWith(HK[p])) q[k] = v[k]; }
    for (const k of ['focv', 'focn']) if (v[k]) q[k] = v[k];
    if (!op.urgent) for (const k of ['owner', 'due', 'ustatus']) delete op[k];
    return { data: q, ops: op, bad };
  };
  let shown = 0, raf = 0;
  const roll = to => { // số chạy tới giá trị mới
    cancelAnimationFrame(raf); const from = shown, t0 = performance.now(), b = q$('#big'); if (calm() || from === to) { shown = to; b.textContent = vnd(to); return; }
    const go = t => { const p = Math.min(1, (t - t0) / 350); shown = Math.round(from + (to - from) * (1 - (1 - p) ** 3)); b.textContent = vnd(shown); if (p < 1 && b.isConnected) raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go);
  };
  const diff = (e, x, lim) => { e.textContent = x == null ? '–' : x === 0 ? '0 ₫' : (x > 0 ? '+' : '') + vnd(x); e.className = x != null && Math.abs(x) > lim ? 'down' : ''; };
  const cheer = p => p == null ? '' : p >= 1.2 ? 'Bùng nổ! Vượt xa mục tiêu ngày' : p >= 1 ? 'Đạt mục tiêu ngày rồi!' : p >= .8 ? 'Sắp chạm mục tiêu' : p >= .5 ? 'Đã qua nửa đường' : p > 0 ? 'Khởi đầu tốt, nhập tiếp nào' : 'Bắt đầu nhập số thôi';
  const calc = () => {
    const { data, ops } = read(), x = computeDay(data, out), has = x.gross > 0, p = target ? x.dt / target : null, dp = data.pos ? data.pos - x.calc : null, dt = x.pay ? x.pay - x.dt : null;
    const ca = x.caDt, caOk = ca > 0 && Math.abs(ca - x.dt) <= L.pay, payOk = has && dt != null && Math.abs(dt) <= L.pay;
    q$('#xg').textContent = vnd(x.gross); q$('#xd').textContent = vnd(x.dt); diff(q$('#xp'), dp, L.pos); diff(q$('#xt'), dt, L.pay); q$('#xm').textContent = pct(p);
    roll(x.dt); q$('#cheer').textContent = cheer(p ?? (has ? null : 0)); q$('#ring').innerHTML = target ? ring(p, { size: 132, text: pct(p, p >= 1 ? 0 : 1), sub: 'mục tiêu' }) : '';
    if (target) { q$('#bar').style.width = Math.min(100, p * 100) + '%'; q$('#gone').textContent = p >= 1 ? `Vượt ${short(x.dt - target)}` : `Còn ${short(target - x.dt)}`; }
    for (const i of $$('.tile input', f)) { const t = i.closest('.tile'), val = i.dataset.money !== undefined ? parseMoney(i.value) : Number(i.value); t.classList.toggle('on', val > 0); if (i.name.startsWith('g.')) t.style.setProperty('--p', has && val > 0 ? Math.min(100, val / x.gross * 100) + '%' : '0%'); }
    q$('#tag-rev').innerHTML = has ? chip(short(x.gross), 'info') : ''; q$('#tag-tax').innerHTML = dp == null ? '' : Math.abs(dp) <= L.pos ? chip('Khớp POS', 'good') : chip('Lệch POS ' + short(dp), 'warn');
    q$('#tag-pay').innerHTML = !has ? '' : payOk ? chip('Khớp DT++', 'good') : dt == null ? chip('Cần ' + vnd(x.dt), 'info') : chip((dt < 0 ? 'Còn thiếu ' : 'Đang dư ') + vnd(Math.abs(dt)), 'warn');
    q$('#tag-cus').innerHTML = x.pax ? chip('TA ' + num(x.net / x.pax), 'info') : '';
    if (shifts.length) {
      for (const p of fix) for (const s of shifts) f.elements[p + s.id].value = money(x.ca[s.id]?.[{ c_: 'dt', cp_: 'pax', cb_: 'bill' }[p]]);
      const left = x.dt - ca, open = shifts.filter(s => !data['c_' + s.id]);
      const off = x.ca._?.dt; q$('#tag-ca').innerHTML = (off ? chip('Ngoài ca ' + vnd(off), 'warn') : '') + (!has || !ca ? '' : caOk ? chip('Khớp DT++', 'good') : chip((left > 0 ? 'Còn thiếu ' : 'Đang dư ') + vnd(Math.abs(left)), 'warn'));
      q$('.shift').hidden = !ca; $$('.shift i', el).forEach((e, i) => { e.style.width = ca ? n(x.ca[shifts[i].id]?.dt) / Math.max(x.dt, ca) * 100 + '%' : '0'; });
      for (const b of $$('[data-rest]', el)) b.hidden = !(has && !byHour && left > 0 && open.length === 1 && open[0].id === b.dataset.rest);
    }
    if (vo) { for (const a of OPS) { const m = $(`[data-ask="${a.id}"] .more`, el); if (m) m.hidden = ops[a.id] === a.opts[0] && !m.value; } q$('#urg').hidden = !ops.urgent; }
    const done = { rev: has, tax: x.vat > 0, pay: payOk, cus: x.pax > 0 && x.bill > 0, ca: caOk, ops: !!ops.note };
    for (const b of $$('[data-step]', el)) { b.classList.toggle('ok', !!done[b.dataset.step]); b.setAttribute('aria-label', STEPS.find(s => s[0] === b.dataset.step)[1] + (done[b.dataset.step] ? ', đã xong' : '')); }
    q$('#ck').innerHTML = steps.map(([k, l]) => `<li class="${done[k] ? 'ok' : ''}">${l}</li>`).join('');
  };
  const store = () => { S.dirty = true; try { localStorage.setItem(kd, JSON.stringify(fields().map(i => [i.name, i.value]))); } catch { } };
  bindMoney(f, calc); f.addEventListener('input', () => { calc(); store(); }); f.onsubmit = e => e.preventDefault();
  f.addEventListener('focusin', e => { if (e.target.matches('.tile input')) e.target.select(); });
  for (const b of $$('[data-rest]', el)) b.onclick = () => { const x = computeDay(read().data, out), k = b.dataset.rest, put = (name, val) => { const i = f.elements[name]; if (!i.value && val > 0) i.value = money(val); }; put('c_' + k, x.dt - x.caDt); if (x.pax && x.caPax) put('cp_' + k, x.pax - x.caPax); if (x.bill && x.caBill) put('cb_' + k, x.bill - x.caBill); calc(); store(); };
  for (const b of $$('[data-step]', el)) b.onclick = () => { const s = q$('#st-' + b.dataset.step); s.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); $('input,textarea', s)?.focus({ preventScroll: true }); };
  let sv; try { sv = JSON.parse(localStorage.getItem(kd)); } catch { }
  if (sv?.length) {
    for (const [k, x] of sv) if (f.elements[k]) f.elements[k].value = x; S.dirty = true; toast('Đã khôi phục bản đang nhập dở');
    const b = document.createElement('button'); b.className = 'pill'; b.type = 'button'; b.textContent = 'Bỏ bản nhập dở'; b.onclick = () => { localStorage.removeItem(kd); S.dirty = false; S.refresh(); }; $('.ban .tools', f).append(b);
  }
  calc();
  f.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); const xs = [...f.elements].filter(i => i.name && i.type !== 'radio' && i.offsetParent); xs[xs.indexOf(e.target) + 1]?.focus(); } });

  // ----- Lưu -----
  for (const b of $$('[data-sv]', el)) b.onclick = async () => {
    const { data, ops, bad } = read(), st = b.dataset.sv; if (bad) return toast('Có ô nhập chưa đúng', true); if (st === 'entered' && !gross(data.g)) return toast('Chưa có doanh thu', true);
    if (r?.data.reason && st === 'draft') data.reason = r.data.reason;
    if (st === 'entered') { const k = checks({ data }, out, { taAvg: D.taAvg(o, d), ops: vo ? ops : null }), X = [...k.err, ...k.warn]; if (X.length) { const a = await dialog('Kiểm tra trước khi chốt', `<div class="tools">${k.err.map(x => chip(x, 'bad')).join('')}${k.warn.map(x => chip(x, 'warn')).join('')}</div><label class="fld">Lý do<textarea name="reason" rows="2" required maxlength="500">${esc(r?.data.reason || '')}</textarea></label>`, { ok: 'Vẫn chốt', cancel: 'Quay lại sửa' }); if (!a) return; data.reason = a.reason.trim(); } }
    busy(b, async () => {
      await S.api.saveDays([{ o, d, status: st, data, ops: vo ? ops : null, v: r ? r.v : null }]); localStorage.removeItem(kd); S.dirty = false; await S.reload();
      if (st === 'draft') { toast('Đã lưu nháp'); S.go('entry', { o, d, tab: 'form' }); S.refresh(); return; }
      const next = await party(S, o, d, target); if (location.hash.includes('/entry')) S.go(next ? 'entry' : 'daily', { o, d: next || d, tab: next ? 'form' : '' });
    });
  };
}

// Chúc mừng sau khi chốt, gợi ý ngày còn thiếu gần nhất
async function party(S, o, d, target) {
  const D = S.D, x = D.calc(o, d), p = target ? x.dt / target : null, today = todayVN(); let miss = null, streak = 0;
  for (let k = d.slice(0, 8) + '01'; k < today; k = addDays(k, 1)) if (!D.calc(o, k) && k !== d) { miss = k; break; }
  for (let k = d; D.calc(o, k); k = addDays(k, -1)) streak++;
  const cs = ['#f2a600', '#f47230', '#00b894', '#257de0', '#ee7fac', '#6a4ce2'], paper = calm() ? '' : `<div class="confetti" aria-hidden="true">${Array.from({ length: p >= 1 ? 70 : 36 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${cs[i % 6]};animation-delay:${(Math.random() * .7).toFixed(2)}s;animation-duration:${(1.8 + Math.random() * 1.4).toFixed(2)}s"></i>`).join('')}</div>`;
  const a = await dialog(p >= 1 ? 'Chốt số xong, đạt mục tiêu ngày!' : 'Chốt số xong!', `${paper}<div class="won"><span aria-hidden="true">${icon(p >= 1 ? 'goal' : 'party')}</span><b>${vnd(x.dt)}</b><div class="tools">${p == null ? '' : chip(pct(p) + ' mục tiêu', p >= 1 ? 'good' : 'info')}${chip(num(x.pax) + ' khách')}${streak > 1 ? chip(`${streak} ngày liên tiếp`, 'warn') : ''}</div></div>`, { ok: miss ? `Nhập tiếp ngày ${dm(miss)}` : 'Xem báo cáo', cancel: miss ? 'Xem báo cáo' : 'Đóng' });
  return a && miss ? miss : null;
}
