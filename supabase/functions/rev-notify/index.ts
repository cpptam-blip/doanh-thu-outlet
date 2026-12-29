// Chạy mỗi 5 phút từ pg_cron. Chỉ nhận lời gọi có khoá nằm trong rev_private.push_conf
import { Data } from '../../../js/calc.js';
import { newKeys, send } from './push.js';
import { plan } from './plan.js';

const URL0 = Deno.env.get('SUPABASE_URL')!, KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
const CONTACT = 'https://cpptam-blip.github.io/doanh-thu-outlet/';
const rpc = async (f: string, a: unknown = {}) => {
  const r = await fetch(`${URL0}/rest/v1/rpc/${f}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json', ...(KEY.startsWith('eyJ') ? { Authorization: 'Bearer ' + KEY } : {}) }, body: JSON.stringify(a) });
  if (!r.ok) throw new Error(`${f} ${r.status} ${await r.text()}`); const t = await r.text(); return t ? JSON.parse(t) : null;
};
const same = (a: string, b: string) => { let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i); return d === 0; };

Deno.serve(async req => {
  try {
    const given = req.headers.get('x-cron-key') || ''; if (req.method !== 'POST' || given.length !== 64) return new Response('no', { status: 401 });
    let c = await rpc('rev_notify_conf'); if (!same(given, c.key)) return new Response('no', { status: 401 });
    if (!c.pub) { const k = await newKeys(); await rpc('rev_notify_init', { p_pub: k.pub, p_priv: k.priv }); c = await rpc('rev_notify_conf'); }
    const { test } = await req.json().catch(() => ({})); let list;
    if (test) { const s = await rpc('rev_notify_sub', { p_endpoint: test }); list = [{ key: 'test', title: '🔔 Thông báo đã hoạt động', body: 'Từ giờ có tin nhắc chốt số hay target là máy này báo ngay nha!', url: '#/overview', subs: s ? [s] : [] }]; }
    else { const rows = plan(await rpc('rev_notify_state'), Date.now(), Data); list = rows.length ? await rpc('rev_notify_add', { p_rows: rows }) : []; }
    const gone: string[] = [], res: Record<string, number> = {};
    await Promise.all(list.flatMap((m: any) => m.subs.map(async (s: any) => { const r = await send(s, { title: m.title, body: m.body, url: m.url, tag: m.key }, c, CONTACT); res[r] = (res[r] || 0) + 1; if (r === 'gone') gone.push(s.endpoint); })));
    if (gone.length) await rpc('rev_notify_gone', { p_endpoints: gone });
    const out = { notices: list.length, sent: res }; if (list.length) console.log(JSON.stringify(out)); return Response.json(out);
  } catch (e) { console.error(String(e)); return new Response('error', { status: 500 }); }
});
