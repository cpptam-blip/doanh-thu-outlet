// Quyết định thông báo nào cần gửi. Hàm thuần: cùng dữ liệu và giờ thì cùng kết quả
export const SLOTS = [3, 10, 14]; // giờ Việt Nam của ngày hôm sau
const dm = d => d.slice(8, 10) + '/' + d.slice(5, 7), add = (d, k) => new Date(Date.parse(d + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
const REMIND = {
  3: [['🌙 {o} ơi, còn báo cáo nè', 'Báo cáo ngày {d} chưa chốt. Chốt nhanh rồi về ngủ ngon nha cả nhà!'], ['🌙 {o} chốt sổ thôi', 'Nhạc tắt rồi mà số ngày {d} vẫn chưa chốt. Vài phút thôi là xong!']],
  10: [['☕ Chào buổi sáng {o}', 'Báo cáo ngày {d} vẫn đang chờ. Cà phê một ngụm, chốt số một cái nhé!'], ['☀️ {o} dậy chưa nào', 'Số ngày {d} chưa chốt. Mình chốt xong cho nhẹ đầu nha!']],
  14: [['⏰ {o} ơi, 2 giờ chiều rồi', 'Báo cáo ngày {d} vẫn chưa chốt. Cả nhà chốt giúp trước khi vào ca tối nhé!'], ['⏰ Nhắc lần cuối nè {o}', 'Số ngày {d} còn thiếu. Chốt ngay kẻo tối đông khách lại quên nha!']]
};
const TARGET = {
  over: [
    ['🚀 {o} vượt target!', 'Ngày {d} đạt {p}% target. Máy POS xin nghỉ phép vì bấm mỏi tay, còn team xin nhận một tràng pháo tay!'],
    ['🔥 {o} cháy quá!', 'Ngày {d} đạt {p}% target. Ai đó mang bình chữa cháy tới, team đang nóng máy lắm rồi!'],
    ['🏆 {o} bỏ xa target', 'Ngày {d} đạt {p}% target. Target nhìn theo mà không kịp vẫy tay. Cả nhà đỉnh quá!'],
    ['🎉 {o} mở tiệc thôi!', 'Ngày {d} đạt {p}% target. Vượt đẹp thế này thì ngày mai cứ phong độ cũ mà chơi nhé!']],
  hit: [
    ['🎯 {o} trúng đích!', 'Ngày {d} đạt {p}% target. Vừa khít như giày Lọ Lem, cả nhà giỏi quá!'],
    ['✅ {o} đạt target rồi!', 'Ngày {d} đạt {p}% target. Làm tốt lắm, mai mình lại tiếp tục nha!'],
    ['👏 {o} cán đích!', 'Ngày {d} đạt {p}% target. Không thừa không thiếu, chuẩn như công thức pha chế!'],
    ['🥳 {o} xong nhiệm vụ', 'Ngày {d} đạt {p}% target. Cảm ơn cả nhà, đập tay một cái nào!']],
  near: [
    ['😅 {o} hụt xíu xiu', 'Ngày {d} đạt {p}% target. Thêm vài bàn nữa là ăn mừng rồi, mai mình gỡ nhé!'],
    ['🤏 {o} suýt nữa thôi', 'Ngày {d} đạt {p}% target. Target nghe tiếng chân team rồi đó, mai bắt kịp nha!'],
    ['🙌 {o} gần tới rồi', 'Ngày {d} đạt {p}% target. Còn một chút nữa thôi, cả nhà cố thêm một nhịp nhé!']],
  miss: [
    ['💪 {o} nạp pin cho ngày mai', 'Ngày {d} đạt {p}% target. Khách đi lạc hơi nhiều, mai mình ra đón về nhé. Cả nhà cố lên!'],
    ['🌱 {o} lấy đà thôi', 'Ngày {d} đạt {p}% target. Lùi một bước để mai nhảy xa hơn, cả nhà mình làm được!'],
    ['🎧 {o} đổi nhịp nào', 'Ngày {d} đạt {p}% target. Bài này hơi chậm, mai mình chuyển sang bài sôi động hơn nha!'],
    ['☔ {o} mai trời lại sáng', 'Ngày {d} đạt {p}% target. Ngày khó cũng qua rồi, cảm ơn cả nhà. Mai mình gỡ lại!']]
};
// Đủ 100% mới là đạt, từ 105% là vượt, từ 90% là gần đạt
export const tierOf = r => r >= 1.05 ? 'over' : r >= 1 ? 'hit' : r >= .9 ? 'near' : 'miss';
export function plan(st, now, Data) {
  const D = new Data(st), vn = new Date(+now + 7 * 36e5), today = vn.toISOString().slice(0, 10), min = vn.getUTCHours() * 60 + vn.getUTCMinutes(), seen = new Set(st.keys), out = [];
  const put = (key, kind, o, d, [t, b], v, url) => { if (seen.has(key)) return; const f = s => s.replace('{o}', o).replace('{d}', dm(d)).replace('{p}', v); out.push({ key, kind, o, d, title: f(t), body: f(b), url }); };
  const pick = (L, o, d) => L[(Date.parse(d + 'T00:00:00Z') / 864e5 + D.ids.indexOf(o)) % L.length];
  // Nhắc ngày hôm qua; mỗi mốc có 55 phút để gửi, lỡ thì đợi mốc sau
  const y = add(today, -1), slot = SLOTS.find(h => min >= h * 60 && min < h * 60 + 55);
  if (slot !== undefined && y >= st.since) for (const o of D.ids) if (!D.calc(o, y)) put(`remind|${o}|${y}|${slot}`, 'remind', o, y, pick(REMIND[slot], o, y), '', `#/entry?o=${o}&d=${y}&tab=form`);
  // Số vừa lưu xong được 3 phút mới báo, để kịp sửa. Sửa số làm đổi kết quả thì báo lại đúng một lần cho kết quả mới
  for (const r of st.daily) {
    if (r.d < st.since || !D.ids.includes(r.o) || +now - Date.parse(r.updated_at) < 18e4) continue;
    const x = D.calc(r.o, r.d), t = D.target(r.o, r.d); if (!x || !(t > 0)) continue;
    const v = x.dt / t, k = tierOf(v), g = k === 'near' ? 'miss' : k; put(`target|${r.o}|${r.d}|${g}`, 'target', r.o, r.d, pick(TARGET[k], r.o, r.d), String(Math.floor(v * 100 + 1e-9)), `#/daily?o=${r.o}&d=${r.d}`);
  }
  return out;
}
