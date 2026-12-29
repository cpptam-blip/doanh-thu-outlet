import assert from 'node:assert/strict'; import * as calc from '../js/calc.js'; import { plan, tierOf } from '../supabase/functions/rev-notify/plan.js'; import * as P from '../supabase/functions/rev-notify/push.js';
const out = ['KALA', '1920'].map((id, i) => ({ id, name: id, sort: i, active: true, svc_rate: .05, svc_incl: true, vat_eff: .1, coef: [1, 1, 1, 1, 1, 1, 1] })), T = '2026-12-28T10:00:00Z';
const day = (o, d, dt, status = 'entered', updated_at = T) => ({ o, d, status, updated_at, data: { g: { beer: 100 }, pos: dt } }), tg = [{ o: 'KALA', ym: '2026-12', data: { dt: 3100 } }, { o: '1920', ym: '2026-12', data: { dt: 3100 } }]; // 100 mỗi ngày
const run = (vn, daily, keys = []) => plan({ since: '2026-12-01', outlets: out, targets: tg, daily, keys }, Date.parse(vn + '+07:00'), calc.Data), ks = x => x.map(r => r.key);
// Nhắc: đúng ba mốc, chỉ outlet chưa chốt, nháp tính là chưa chốt
assert.deepEqual(ks(run('2026-12-29T02:59:00', [])), []); assert.deepEqual(ks(run('2026-12-29T03:00:00', [])), ['remind|KALA|2026-12-28|3', 'remind|1920|2026-12-28|3']);
assert.deepEqual(ks(run('2026-12-29T10:05:00', [day('KALA', '2026-12-28', 100), day('1920', '2026-12-28', 90, 'draft')], ['target|KALA|2026-12-28|hit'])), ['remind|1920|2026-12-28|10']);
assert.deepEqual(ks(run('2026-12-29T14:10:00', [], ['remind|KALA|2026-12-28|14'])), ['remind|1920|2026-12-28|14']); assert.deepEqual(run('2026-12-29T14:55:00', []), []); assert.deepEqual(run('2026-12-29T22:00:00', []), []);
// Target: đạt, vượt, chưa đạt; mỗi kết quả một lần; vừa lưu thì đợi 3 phút
assert.deepEqual([1.3, 1.05, 1.049, 1, .9999, .9, .2].map(tierOf), ['over', 'over', 'hit', 'hit', 'near', 'near', 'miss']);
const R = run('2026-12-29T20:00:00', [day('KALA', '2026-12-28', 112), day('1920', '2026-12-28', 99.99)]); assert.deepEqual(ks(R), ['target|KALA|2026-12-28|over', 'target|1920|2026-12-28|miss']); assert.match(R[0].body, /28\/12 đạt 112% target/); assert.match(R[1].body, /đạt 99% target/);
assert.deepEqual(ks(run('2026-12-29T20:00:00', [day('KALA', '2026-12-28', 101)], ['target|KALA|2026-12-28|miss'])), ['target|KALA|2026-12-28|hit']);
assert.deepEqual(run('2026-12-28T17:02:00', [day('KALA', '2026-12-28', 101)]), []); assert.equal(run('2026-12-28T17:03:00', [day('KALA', '2026-12-28', 101)]).length, 1);
for (let i = 1; i < 29; i++) for (const v of [50, 95, 101, 150]) for (const r of run(`2026-12-31T20:00:00`, [day('KALA', '2026-12-' + String(i).padStart(2, '0'), v)])) assert.ok(!/[{}]|undefined/.test(r.title + r.body + r.url));
// Mã hoá: giải mã lại được bằng khoá của thiết bị; chữ ký VAPID đúng
const S = crypto.subtle, te = new TextEncoder(), ua = await S.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), pub = new Uint8Array(await S.exportKey('raw', ua.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16)), msg = JSON.stringify({ title: '🚀 KALA vượt target!' });
const c = await P.encrypt({ p256dh: P.b64(pub), auth: P.b64(auth) }, msg), salt = c.slice(0, 16), as = c.slice(21, 86), hk = async (s, k, i, n) => new Uint8Array(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info: i }, await S.importKey('raw', k, 'HKDF', false, ['deriveBits']), n * 8));
const sec = new Uint8Array(await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', as, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, ua.privateKey, 256)), ikm = await hk(auth, sec, Buffer.concat([te.encode('WebPush: info\0'), pub, as]), 32);
const pt = new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: await hk(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12) }, await S.importKey('raw', await hk(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']), c.slice(86))); assert.equal(pt.at(-1), 2); assert.equal(new TextDecoder().decode(pt.slice(0, -1)), msg);
const k = await P.newKeys(), v = await P.vapid('https://web.push.apple.com/abc', k, 'https://x.vn'), [, h, b, s] = v.match(/t=([^.]+)\.([^.]+)\.([^,]+), k=/); assert.equal(JSON.parse(Buffer.from(b, 'base64url')).aud, 'https://web.push.apple.com');
assert.ok(await S.verify({ name: 'ECDSA', hash: 'SHA-256' }, await S.importKey('raw', P.un64(k.pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), P.un64(s), te.encode(h + '.' + b)));
console.log('notify: ok');
