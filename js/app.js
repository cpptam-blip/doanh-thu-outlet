import * as api from './api.js';
import { Data, todayVN, period, shift } from './calc.js';
import { esc, dmy, dm, DOWL } from './fmt.js';
import { $, $$, paint, resetCharts, scroller, toast, initTip, busy, dialog } from './ui.js';
import overview from './views/overview.js'; import daily from './views/daily.js'; import analysis from './views/analysis.js';
import entry from './views/entry.js'; import io from './views/io.js'; import settings from './views/settings.js'; import * as bell from './notify.js';

const ic = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const VIEWS = {
  overview: { name: 'Tổng quan', short: 'Tổng quan', icon: ic('<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/>'), v: overview, perm: ['view'], bar: 1 },
  daily: { name: 'Báo cáo', short: 'Báo cáo', icon: ic('<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7M9 8h3"/>'), v: daily, perm: ['view'], bar: 1 },
  analysis: { name: 'Phân tích', short: 'Phân tích', icon: ic('<path d="M4 20V4M4 20h16M8 15l4-5 3 3 5-7"/>'), v: analysis, perm: ['view'], bar: 1 },
  entry: { name: 'Nhập liệu', short: 'Nhập liệu', icon: ic('<path d="M12 20h8M15 5l4 4L8 20H4v-4z"/>'), v: entry, perm: ['edit', 'approve', 'view_debts', 'view_ops', 'acct'], bar: 1 },
  io: { name: 'Import / Export', short: 'Import', icon: ic('<path d="M7 4v13M3 13l4 4 4-4M17 20V7M13 11l4-4 4 4"/>'), v: io, perm: ['import', 'export'] },
  settings: { name: 'Cài đặt', short: 'Cài đặt', icon: ic('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>'), v: settings, perm: ['settings', 'targets', 'users', 'audit'] }
};
export const KINDS = { day: 'Ngày', week: 'Tuần', month: 'Tháng', quarter: 'Quý', year: 'Năm' };
const REPORTS = ['day', 'week', 'month', 'year']; // q.r: kỳ của mục Báo cáo, mặc định là ngày
export const S = { me: null, role: null, raw: null, D: null, q: {}, view: 'overview', api };
const WRITE = ['edit', 'approve', 'import', 'targets', 'settings', 'acct', 'x_month', 'errs'], within = (xs, o) => o ? xs.includes('*') || xs.includes(o) : xs.length > 0;
S.can = (p, o) => !!S.role?.perms.includes(p) && within(S.me.outlets, o) && (!WRITE.includes(p) || within(S.role.write_outlets || ['*'], o));
S.ids = () => S.D.ids; S.sel = () => S.q.o === 'ALL' ? S.D.ids : [S.q.o];
S.go = (view, q = {}) => { const p = new URLSearchParams({ ...S.q, tab: '', r: '', ...q }); for (const [k, v] of [...p]) if (!v || (k === 'm' && v === 'dt') || (k === 'r' && v === 'day')) p.delete(k); location.hash = '#/' + view + '?' + p; };
S.link = (view, q = {}) => { const p = new URLSearchParams({ ...S.q, tab: '', r: '', ...q }); for (const [k, v] of [...p]) if (!v) p.delete(k); return '#/' + view + '?' + p; };
S.label = (k, d) => { const p = period(k, d); return k === 'day' ? `${DOWL[(new Date(d + 'T00:00Z').getUTCDay() + 6) % 7]}, ${dmy(d)}` : k === 'week' ? `${dm(p.from)} – ${dmy(p.to)}` : k === 'month' ? `Tháng ${+d.slice(5, 7)}/${d.slice(0, 4)}` : k === 'quarter' ? `Quý ${Math.ceil(+d.slice(5, 7) / 3)}/${d.slice(0, 4)}` : `Năm ${d.slice(0, 4)}`; };
S.reload = async () => { S.raw = await api.loadAll(); S.me = S.raw.members.find(m => m.email === S.email && m.active) || null; S.role = S.raw.roles.find(r => r.id === S.me?.role_id) || null; S.D = new Data(S.raw); };
S.refresh = async () => { await S.reload(); render(); bell.load(S); };
S.dirty = false;

function parse() {
  const [v, qs] = location.hash.replace(/^#\/?/, '').split('?'), q = Object.fromEntries(new URLSearchParams(qs || ''));
  const allowed = Object.keys(VIEWS).filter(k => VIEWS[k].perm.some(p => S.can(p)));
  S.view = allowed.includes(v) ? v : allowed[0]; S.allowed = allowed;
  q.o = S.D.ids.includes(q.o) ? q.o : S.D.ids.length === 1 ? S.D.ids[0] : 'ALL'; q.p = KINDS[q.p] ? q.p : 'month'; q.m = q.m === 'net' ? 'net' : 'dt'; q.r = REPORTS.includes(q.r) ? q.r : 'day';
  if (!/^\d{4}-\d\d-\d\d$/.test(q.d || '') || isNaN(new Date(q.d))) q.d = S.D.last(q.o === 'ALL' ? S.D.ids : [q.o]) || todayVN();
  S.q = q;
}
const RELOAD = `<button class="btn icon reb" data-reload aria-label="Tải lại dữ liệu" title="Tải lại dữ liệu">${ic('<path d="M20 11a8 8 0 1 0-2.3 6.7M20 5v6h-6"/>')}</button>`;
function topbar() {
  const v = VIEWS[S.view], q = S.q, rep = S.view === 'daily', one = (S.view === 'entry' && !['cal', 'acct', 'fix'].includes(q.tab || 'cal')), cal = S.view === 'entry' && ['cal', 'acct', 'fix'].includes(q.tab || 'cal'), kind = rep ? q.r : one ? 'day' : cal ? 'month' : q.p; S.kind = kind;
  if (!v.bar) return `<div class="top"><h1>${v.name}</h1>${RELOAD}${bell.button(S)}</div>`;
  return `<div class="top"><div class="seg" role="group" aria-label="Outlet">${(S.D.ids.length > 1 ? `<button data-o="ALL" aria-pressed="${q.o === 'ALL'}">Tất cả</button>` : '') + S.D.ids.map(o => `<button data-o="${o}" aria-pressed="${q.o === o}"><i style="background:${esc(S.D.out[o].color)}"></i>${o}</button>`).join('')}</div>
  ${one || cal ? '' : `<div class="seg" role="group" aria-label="Kỳ">${Object.entries(KINDS).filter(([k]) => !rep || REPORTS.includes(k)).map(([k, n]) => `<button data-${rep ? 'r' : 'p'}="${k}" aria-pressed="${kind === k}">${n}</button>`).join('')}</div>`}
  ${['overview', 'daily', 'analysis'].includes(S.view) ? `<div class="seg" role="group" aria-label="Thước đo"><button data-m="dt" aria-pressed="${q.m === 'dt'}">DT++</button><button data-m="net" aria-pressed="${q.m === 'net'}">DT thuần</button></div>` : ''}
  <div class="date"><button class="btn icon" data-s="-1" aria-label="Kỳ trước">‹</button><label><strong>${S.label(kind, q.d)}</strong><input type="date" value="${q.d}" aria-label="Chọn ngày"></label><button class="btn icon" data-s="1" aria-label="Kỳ sau">›</button></div>${RELOAD}${bell.button(S)}</div>`;
}
let drawn = '';
export function render() {
  parse(); resetCharts(); const same = drawn === location.hash, y = scroller().scrollTop, v = VIEWS[S.view]; S.dirty = false;
  $('#app').innerHTML = `<div class="shell"><nav class="nav" aria-label="Chính"><div class="brand"><img src="icon.svg" alt="">Doanh thu Outlet</div>${S.allowed.map(k => `<a href="${S.link(k)}" ${k === S.view ? 'aria-current="page"' : ''}>${VIEWS[k].icon}<span class="nl">${VIEWS[k].name}</span><span class="ns">${VIEWS[k].short}</span></a>`).join('')}<details class="acc"><summary>${esc(S.me.name || S.role.name)}</summary><div class="pop"><p>${esc(S.email)}<br><span class="muted">${esc(S.role.name)}</span></p><button class="btn" data-theme-t>Đổi sáng, tối</button><button class="btn" data-pw>Đổi mật khẩu</button><button class="btn" data-out>Đăng xuất</button></div></details></nav><main>${topbar()}${bell.invite(S)}<div id="view"></div><div class="mob"><span class="muted">${esc(S.email)}</span><button class="btn tiny" data-theme-t>Sáng / tối</button><button class="btn tiny" data-pw>Mật khẩu</button><button class="btn tiny" data-out>Đăng xuất</button></div></main></div>`;
  document.title = v.name + ' · Doanh thu Outlet'; v.v($('#view'), S); paint(); scroller().scrollTop = same || drawn.split('?')[0] === location.hash.split('?')[0] ? y : 0; drawn = location.hash;
  const di = $('.date input'); if (di) { di.onchange = () => di.value && S.go(S.view, { ...S.q, d: di.value }); di.onclick = () => { try { di.showPicker(); } catch { } }; }
}
// iOS có lúc đẩy lệch cả trang khi mở bàn phím rồi không trả lại: gõ xong thì đưa về đúng chỗ
document.addEventListener('focusout', () => setTimeout(() => { if (scroller() !== document.scrollingElement && !document.activeElement?.matches('input,textarea,select')) scrollTo(0, 0); }, 120));
const leave = () => !S.dirty || confirm('Số liệu vừa nhập chưa được lưu. Rời trang này?');
document.addEventListener('click', e => {
  for (const a of $$('.acc[open]')) if (!a.contains(e.target)) a.open = false;
  const b = e.target.closest('button,[data-go],a'); if (!b) return;
  if (b.matches('a[href^="#/"]') && !leave()) return e.preventDefault();
  if (b.dataset.go) { if (leave()) location.hash = b.dataset.go; return; }
  if (b.dataset.tbl !== undefined) { const c = b.closest('.card'), on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); $('.tbl', c).hidden = !on; $('.viz', c).hidden = on; return; }
  if (b.dataset.bell !== undefined) return void bell.open(S);
  if (b.dataset.reload !== undefined) return void (async () => { // tải lại cả trang để lấy cả số liệu mới và bản app mới; địa chỉ giữ nguyên trang, kỳ đang xem
    if (!leave()) return; if (navigator.onLine === false) return toast('Đang mất mạng, chưa tải lại được.');
    S.dirty = false; b.classList.add('busy'); try { sessionStorage.setItem('rev-re', 1); } catch { } location.reload();
  })();
  if (b.closest('.top')) { const t = { ...S.q }; if (b.dataset.o) t.o = b.dataset.o; else if (b.dataset.p) t.p = b.dataset.p; else if (b.dataset.r) t.r = b.dataset.r; else if (b.dataset.m) t.m = b.dataset.m; else if (b.dataset.s) t.d = shift(S.kind, S.q.d, +b.dataset.s); else return; if (leave()) S.go(S.view, t); return; }
  if (b.dataset.themeT !== undefined) { const r = document.documentElement, n = r.dataset.theme === 'dark' ? 'light' : 'dark'; r.dataset.theme = n; try { localStorage.setItem('rev-theme', n); } catch { } return; }
  if (b.dataset.pw !== undefined) return void password(false);
  if (b.dataset.out !== undefined && leave()) busy(b, async () => { await bell.off(S).catch(() => { }); await api.logout(); start(null); });
});
addEventListener('hashchange', () => S.me && render()); let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(paint, 120); });
addEventListener('keydown', e => { if (e.key === 'Escape') for (const a of $$('.acc[open]')) a.open = false; });
addEventListener('beforeunload', e => { if (S.dirty) e.preventDefault(); });

function login(msg = '') {
  $('#app').innerHTML = `<div class="center"><form class="login"><img src="icon.svg" alt=""><h1>Doanh thu Outlet</h1>${msg ? `<p class="muted">${esc(msg)}</p>` : ''}<label class="fld">Email<input type="email" name="email" required autocomplete="username" autofocus></label><label class="fld">Mật khẩu<input type="password" name="pw" required autocomplete="current-password"></label><button class="btn primary">Đăng nhập</button><button type="button" class="btn" data-link>Gửi link qua email</button></form></div>`;
  const f = $('form.login'), em = () => f.email.value.trim().toLowerCase();
  f.onsubmit = e => { e.preventDefault(); busy($('.primary', f), () => api.loginPw(em(), f.pw.value)); };
  $('[data-link]', f).onclick = e => { if (!f.email.reportValidity()) return; const m = em(); busy(e.currentTarget, async () => { await api.login(m); f.innerHTML = `<img src="icon.svg" alt=""><h1>Kiểm tra email</h1><p>Link đăng nhập đã được gửi tới <b>${esc(m)}</b>. Hãy mở email mới nhất.</p><button type="button" class="btn" data-back>Quay lại</button>`; $('[data-back]', f).onclick = () => login(); }); };
}
async function password(first) {
  for (let err = ''; ;) {
    const r = await dialog(first ? 'Đặt mật khẩu' : 'Đổi mật khẩu', `${err ? `<p class="bad" role="alert">${esc(err)}</p>` : ''}${first ? '<p>Lần sau đăng nhập bằng mật khẩu, không cần chờ email.</p>' : ''}<input type="email" autocomplete="username" value="${esc(S.email)}" hidden><label class="fld">Mật khẩu mới (từ 8 ký tự)<input type="password" name="a" minlength="8" maxlength="72" required autocomplete="new-password"></label><label class="fld">Nhập lại mật khẩu<input type="password" name="b" required autocomplete="new-password"></label>`, { cancel: first ? 'Để sau' : 'Huỷ' });
    if (!r) return; if (r.a !== r.b) { err = 'Hai mật khẩu chưa giống nhau.'; continue; }
    try { await api.setPw(r.a); return toast('Đã lưu mật khẩu'); } catch (e) { err = e.message; }
  }
}
async function start(email) {
  S.email = email; if (!email) { S.me = null; return login(api.badLink && !start.n ? 'Link đăng nhập đã hết hạn hoặc đã được dùng.' : ''); }
  try { await S.reload(); } catch (e) { $('#app').innerHTML = `<div class="center"><div class="login"><h1>Không tải được dữ liệu</h1><p>${esc(e.message)}</p><button class="btn primary">Thử lại</button></div></div>`; $('.login button').onclick = () => start(email); return; }
  if (!S.me || !S.role) { S.me = null; $('#app').innerHTML = `<div class="center"><div class="login"><img src="icon.svg" alt=""><h1>Chưa được cấp quyền</h1><p>${esc(email)} chưa có trong danh sách người dùng. Liên hệ quản trị để được thêm.</p><button class="btn" data-out>Đăng nhập email khác</button></div></div>`; return; }
  if (!S.D.ids.length) { $('#app').innerHTML = `<div class="center"><p>Tài khoản chưa được giao outlet.</p></div>`; return; }
  start.n = 1; render(); try { if (sessionStorage.getItem('rev-re')) { sessionStorage.removeItem('rev-re'); toast('Đã tải lại dữ liệu'); } } catch { } bell.start(S); if (!await api.hasPw().catch(() => true)) password(true);
}
initTip(); api.onAuth(e => { if (e !== S.email) start(e); }); start(await api.session());
