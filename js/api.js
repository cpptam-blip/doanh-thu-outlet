import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
export const badLink = /error_code=otp_expired|error=access_denied/.test(location.hash);
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const ok = ({ data, error }) => { if (error) throw new Error(vi(error.message)); return data; };
function vi(m) {
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Mất kết nối mạng. Số liệu chưa được lưu.';
  if (/row-level security|permission denied/i.test(m)) return 'Bạn không có quyền thực hiện thao tác này.';
  if (/foreign key/i.test(m)) return 'Mục này đang được sử dụng nên không xoá được.';
  if (/duplicate key/i.test(m)) return 'Mục này đã tồn tại.';
  if (/email rate limit/i.test(m)) return 'Đã hết lượt gửi email trong giờ này. Hãy đăng nhập bằng mật khẩu hoặc thử lại sau 1 giờ.';
  if (/rate limit|only request this after/i.test(m)) return 'Thao tác quá nhanh. Vui lòng thử lại sau 1 phút.';
  if (/invalid login credentials/i.test(m)) return 'Email hoặc mật khẩu chưa đúng. Nếu chưa đặt mật khẩu, hãy dùng link qua email.';
  if (/email not confirmed/i.test(m)) return 'Email chưa được xác nhận. Hãy dùng link qua email cho lần đầu.';
  if (/different from the old/i.test(m)) return 'Mật khẩu mới phải khác mật khẩu cũ.';
  if (/password/i.test(m) && /weak|at least|contain|pwned/i.test(m)) return 'Mật khẩu quá yếu. Hãy dùng ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký hiệu.';
  if (/reauthenticat/i.test(m)) return 'Phiên đăng nhập đã cũ. Hãy đăng nhập lại rồi đặt mật khẩu.';
  return m;
}
async function all(t, order) { // đọc hết, mỗi lượt 1000 dòng
  const r = []; for (let i = 0; ; i += 1000) { let q = sb.from(t).select('*'); for (const c of order) q = q.order(c); const x = ok(await q.range(i, i + 999)); r.push(...x); if (x.length < 1000) return r; }
}
export const session = async () => (await sb.auth.getSession()).data.session?.user?.email?.toLowerCase() || null;
export const onAuth = f => sb.auth.onAuthStateChange((e, s) => { if (e === 'SIGNED_IN' || e === 'SIGNED_OUT') setTimeout(() => f(s?.user?.email?.toLowerCase() || null), 0); });
export const login = async email => ok(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } }));
export const loginPw = async (email, password) => ok(await sb.auth.signInWithPassword({ email, password }));
export const hasPw = async () => !!(await sb.auth.getSession()).data.session?.user?.user_metadata?.has_pw;
export const setPw = async password => ok(await sb.auth.updateUser({ password, data: { has_pw: true } }));
export const logout = () => sb.auth.signOut({ scope: 'local' });
export async function loadAll() {
  const [members, roles, outlets, daily, ops, targets, history, debts, itemMap, acct] = await Promise.all([
    all('rev_members', ['email']), all('rev_roles', ['sort', 'id']), all('rev_outlets', ['sort', 'id']), all('rev_daily', ['o', 'd']), all('rev_ops', ['o', 'd']),
    all('rev_targets', ['o', 'ym']), all('rev_history', ['o', 'ym']), all('rev_debts', ['d', 'id']), all('rev_item_map', ['o', 'key']), all('rev_acct', ['o', 'd'])]);
  return { members, roles, outlets, daily, ops, targets, history, debts, itemMap, acct };
}
export const saveDays = async (rows, file = null) => ok(await sb.rpc('rev_save_days', { p_rows: rows, p_file: file }));
// Chi tiết món từng ngày, chỉ tải khi cần xem
export const items = async (os, a, z = a) => { const r = []; for (let i = 0; ; i += 100) { const x = ok(await sb.from('rev_items').select('o,d,items').in('o', os).gte('d', a).lte('d', z).order('d').order('o').range(i, i + 99)); r.push(...x); if (x.length < 100) return r; } };
export const itemSum = async (os, a, z) => ok(await sb.rpc('rev_item_sum', { p_os: os, p_a: a, p_z: z }));
export const itemHours = async (os, a, z) => ok(await sb.rpc('rev_item_hours', { p_os: os, p_a: a, p_z: z }));
export const saveItems = async rows => ok(await sb.rpc('rev_save_items', { p_rows: rows }));
export const setStatus = async (o, days, st) => ok(await sb.rpc('rev_set_status', { p_o: o, p_days: days, p_status: st }));
export const undoImport = async id => ok(await sb.rpc('rev_undo_import', { p_id: id }));
export const imports = async () => ok(await sb.from('rev_imports').select('id,file,outlets,days,by_email,at,undone_at').order('at', { ascending: false }).limit(30));
export const audit = async () => ok(await sb.from('rev_audit').select('*').order('id', { ascending: false }).limit(200));
// Thông báo: danh sách và thiết bị nhận
export const notices = async () => ok(await sb.from('rev_notices').select('id,kind,o,d,title,body,url,at').order('at', { ascending: false }).order('id', { ascending: false }).limit(40));
export const pushKey = async () => ok(await sb.rpc('rev_push_key'));
export const pushSave = async s => ok(await sb.rpc('rev_push_save', { p_endpoint: s.endpoint, p_p256dh: s.keys.p256dh, p_auth: s.keys.auth }));
export const pushDrop = async e => ok(await sb.rpc('rev_push_drop', { p_endpoint: e }));
export const pushTest = async e => ok(await sb.rpc('rev_push_test', { p_endpoint: e }));
export const upsert = async (t, rows) => ok(await sb.from(t).upsert(rows).select());
export const insert = async (t, rows) => ok(await sb.from(t).insert(rows).select());
export async function remove(t, match) { const r = ok(await sb.from(t).delete().match(match).select()); if (!r.length) throw new Error('Bạn không có quyền thực hiện thao tác này.'); return r; }
