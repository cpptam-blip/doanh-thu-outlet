// Chuông thông báo trong app và thông báo đẩy ra điện thoại, máy tính
import { esc, dm } from './fmt.js';
import { $, busy, toast } from './ui.js';

const BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7M10 20a2 2 0 0 0 4 0"/></svg>';
const mem = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };
const wants = S => S.can('n_remind') || S.can('n_target'), seenKey = S => 'rev-seen-' + S.email;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), APP = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let list = [], reg = null, sub = null, ready = false, key = null;
const unread = S => list.filter(x => x.id > Number(mem.get(seenKey(S)) || 0)).length;
// on: máy này đang nhận; off: bật được; ios: phải thêm ra màn hình chính trước; deny: đã chặn; no: trình duyệt không hỗ trợ
const state = () => can ? Notification.permission === 'denied' ? 'deny' : sub && Notification.permission === 'granted' ? 'on' : 'off' : IOS && !APP ? 'ios' : 'no';

export const button = S => { if (!wants(S)) return ''; const n = unread(S); return `<button class="btn icon bellb" data-bell aria-label="Thông báo${n ? `, ${n} tin mới` : ''}">${BELL}${n ? `<b>${n > 9 ? '9+' : n}</b>` : ''}</button>`; };
const HELP = { ios: 'Trên iPhone, iPad: bấm nút Chia sẻ, chọn “Thêm vào MH chính”, rồi mở app từ biểu tượng vừa thêm để bật thông báo.', deny: 'Thông báo đang bị chặn. Hãy mở phần cài đặt thông báo của trình duyệt hoặc điện thoại, cho phép Doanh thu Outlet, rồi mở lại app.', no: 'Trình duyệt này không nhận được thông báo. Hãy dùng Chrome, Edge hoặc Safari bản mới.' };
export function invite(S) {
  const s = state(); if (!ready || !wants(S) || !['off', 'ios'].includes(s) || mem.get('rev-invite') === S.email) return '';
  return `<div class="invite noprint" id="invite"><p>${s === 'ios' ? HELP.ios : `Bật thông báo để nhận ${[S.can('n_remind') && 'nhắc chốt số', S.can('n_target') && 'tin target ngày'].filter(Boolean).join(' và ')} ngay trên máy này.`}</p><div class="tools">${s === 'off' ? '<button class="btn primary" data-on>Bật thông báo</button>' : ''}<button class="btn" data-later>Để sau</button></div></div>`;
}
function draw(S) {
  const b = $('[data-bell]'); if (b) b.outerHTML = button(S);
  $('#invite')?.remove(); const h = invite(S), v = $('#view'); if (!h || !v) return; v.insertAdjacentHTML('beforebegin', h);
}
document.addEventListener('click', e => {
  const b = e.target.closest('#invite button'); if (!b || !cur) return;
  if (b.dataset.later !== undefined) { mem.set('rev-invite', cur.email); return draw(cur); }
  busy(b, async () => { await on(cur); draw(cur); });
});
let cur = null;

export async function load(S) { if (!wants(S)) return; try { list = await S.api.notices(); draw(S); } catch (e) { console.warn(e); } }
export async function start(S) {
  cur = S; list = []; ready = false; if (!wants(S)) return; load(S);
  if (can) try {
    reg = await navigator.serviceWorker.register('sw.js'); sub = await reg.pushManager.getSubscription(); key = await S.api.pushKey();
    // Mở app thì cập nhật lại địa chỉ nhận của máy này cho đúng người đang đăng nhập
    if (sub && Notification.permission === 'granted') await S.api.pushSave(sub.toJSON());
  } catch (e) { console.warn(e); }
  ready = true; draw(S);
}
async function on(S) {
  const p = await Notification.requestPermission(); if (p !== 'granted') throw new Error(p === 'denied' ? HELP.deny : 'Chưa cho phép thông báo.');
  key ||= await S.api.pushKey(); if (!reg || !key) throw new Error('Chưa bật được thông báo, hãy tải lại trang rồi thử lại.');
  await navigator.serviceWorker.ready;
  try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); } catch (e) { console.warn(e); throw new Error('Trình duyệt chưa đăng ký được thông báo. Hãy thử lại, hoặc dùng Chrome, Edge, Safari bản mới.'); }
  await S.api.pushSave(sub.toJSON()); toast('Đã bật thông báo trên máy này'); S.api.pushTest(sub.endpoint).catch(console.warn);
}
// Tắt trên máy này; cũng gọi khi đăng xuất để người dùng sau không nhận nhầm
export async function off(S) { if (!sub) return; const e = sub.endpoint; await S.api.pushDrop(e); await sub.unsubscribe(); sub = null; }

const when = t => { const d = new Date(new Date(t).getTime() + 7 * 36e5).toISOString(); return d.slice(11, 16) + ' ' + dm(d.slice(0, 10)); };
export async function open(S) {
  await load(S); const last = Number(mem.get(seenKey(S)) || 0), d = document.createElement('dialog'), s0 = () => {
    const s = state(), box = $('.dbody>div', d); box.className = 'invite'; box.style.margin = 0;
    box.innerHTML = s === 'on' ? '<p>Máy này đang nhận thông báo.</p><div class="tools"><button type="button" class="btn tiny" data-test>Gửi thử</button><button type="button" class="btn tiny" data-off>Tắt</button></div>' : s === 'off' ? '<p>Máy này chưa bật thông báo.</p><button type="button" class="btn primary tiny" data-on>Bật thông báo</button>' : `<p>${HELP[s]}</p>`;
    const act = (q, f) => { const b = $(q, box); if (b) b.onclick = () => busy(b, async () => { await f(); s0(); draw(S); }); };
    act('[data-on]', () => on(S)); act('[data-off]', async () => { await off(S); toast('Đã tắt thông báo trên máy này'); }); act('[data-test]', async () => { await S.api.pushTest(sub.endpoint); toast('Đã gửi thử, chờ vài giây'); });
  };
  d.innerHTML = `<form method="dialog"><h2>Thông báo</h2><div class="dbody"><div></div>${list.length ? `<ul class="nots">${list.map(x => `<li class="${x.id > last ? 'new' : ''}"><a href="${esc(x.url)}"><b>${esc(x.title)}</b>${esc(x.body)}<br><small>${when(x.at)}</small></a></li>`).join('')}</ul>` : '<p class="empty">Chưa có thông báo</p>'}</div><footer><button class="btn">Đóng</button></footer></form>`;
  document.body.append(d); s0(); d.onclose = () => d.remove(); d.addEventListener('click', e => { if (e.target.closest('.nots a')) d.close(); }); d.showModal();
  if (list.length) mem.set(seenKey(S), list[0].id > last ? Math.max(...list.map(x => x.id)) : last); draw(S);
}
if (can) navigator.serviceWorker.addEventListener('message', e => { if (e.data?.go && /^#\//.test(e.data.go)) location.hash = e.data.go; if (cur?.me) load(cur); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && cur?.me) load(cur); });
