// Chỉ nhận và mở thông báo. Không lưu đệm trang, nên app luôn là bản mới nhất
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch { }
  e.waitUntil(Promise.all([
    self.registration.showNotification(m.title || 'Doanh thu Outlet', { body: m.body || '', icon: 'icon-192.png', tag: m.tag, lang: 'vi', data: { url: m.url } }),
    self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => c.postMessage({ notice: 1 })))]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const u = e.notification.data?.url, hash = /^#\//.test(u || '') ? u : '#/overview';
  e.waitUntil((async () => {
    const c = (await self.clients.matchAll({ type: 'window' })).find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({ go: hash }); return c.focus(); } return self.clients.openWindow(self.registration.scope + hash);
  })());
});
