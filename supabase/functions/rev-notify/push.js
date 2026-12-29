// Web Push chuẩn: mã hoá nội dung (RFC 8291, aes128gcm) và ký VAPID (RFC 8292), chỉ dùng WebCrypto
const S = crypto.subtle, te = new TextEncoder(), EC = { name: 'ECDH', namedCurve: 'P-256' }, DS = { name: 'ECDSA', namedCurve: 'P-256' };
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cat = (...a) => { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { r.set(x, i); i += x.length; } return r; };
const hkdf = async (salt, ikm, info, len) => new Uint8Array(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await S.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), len * 8));
export async function newKeys() { const k = await S.generateKey(DS, true, ['sign', 'verify']); return { pub: b64(await S.exportKey('raw', k.publicKey)), priv: await S.exportKey('jwk', k.privateKey) }; }
export async function encrypt(sub, text) {
  const ua = un64(sub.p256dh), me = await S.generateKey(EC, true, ['deriveBits']), as = new Uint8Array(await S.exportKey('raw', me.publicKey)), salt = crypto.getRandomValues(new Uint8Array(16));
  const ecdh = new Uint8Array(await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', ua, EC, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(un64(sub.auth), ecdh, cat(te.encode('WebPush: info\0'), ua, as), 32), cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, await S.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, as.length]), as, body);
}
export async function vapid(endpoint, keys, contact, now = Date.now()) {
  const j = o => b64(te.encode(JSON.stringify(o))), t = j({ typ: 'JWT', alg: 'ES256' }) + '.' + j({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact });
  const sig = await S.sign({ name: 'ECDSA', hash: 'SHA-256' }, await S.importKey('jwk', keys.priv, DS, false, ['sign']), te.encode(t)); return `vapid t=${t}.${b64(sig)}, k=${keys.pub}`;
}
// → 'ok' | 'gone' (thiết bị đã tắt thông báo) | mã lỗi
export async function send(sub, msg, keys, contact) {
  for (let i = 0; ; i++) {
    let s = 0; try { const r = await fetch(sub.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), headers: { Authorization: await vapid(sub.endpoint, keys, contact), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'high' }, body: await encrypt(sub, JSON.stringify(msg)) }); s = r.status; await r.body?.cancel(); } catch { s = 0; }
    if (s >= 200 && s < 300) return 'ok'; if (s === 404 || s === 410) return 'gone'; if (i || (s && s < 500 && s !== 429)) return String(s); await new Promise(r => setTimeout(r, 1500));
  }
}
