# Doanh thu Outlet

Ứng dụng tổng hợp và phân tích doanh thu KALA, 1920, OTR. HTML và JavaScript thuần, không cần build. Dữ liệu nằm trên Supabase.

## Triển khai
1. Chạy `supabase/migrations/*.sql` trên dự án Supabase.
2. Thêm người quản trị đầu tiên vào `rev_members` (`email`, `role_id = 'admin'`, `outlets = '{*}'`).
3. Điền địa chỉ dự án và publishable key vào `js/config.js`.
4. Bật GitHub Pages từ nhánh `main`, thêm địa chỉ trang vào Redirect URLs trong Supabase Authentication.

## Cấu trúc
- `js/calc.js`: toàn bộ công thức
- `js/importer.js`: đọc file CukCuk, Excel, Revenue Report
- `js/cukcuk.js`: báo cáo xuất từ CukCuk (bảng kê hoá đơn, chi tiết doanh thu theo hoá đơn và mặt hàng; vẫn đọc được doanh thu theo mặt hàng, theo thời gian)
- `js/views/`: các màn hình
- `supabase/migrations/`: bảng, phân quyền, hàm lưu số
- `supabase/functions/rev-notify/`: nhắc chốt số và thông báo target; `sw.js`, `js/notify.js` nhận và hiện thông báo

Bản triển khai của `rev-notify` là một file `index.ts` chỉ có một dòng `import` tới `supabase/functions/rev-notify/index.ts` trên raw.githubusercontent.com theo đúng mã commit. Sửa phần gửi hoặc công thức target trong `js/calc.js` thì triển khai lại với mã commit mới (`verify_jwt = false`, hàm tự kiểm khoá).

## Kiểm thử
`npm test` kiểm công thức. `tests/db.sql` rồi migration rồi `tests/db_test.sql` trên Postgres trống để kiểm phân quyền.

Đăng nhập bằng mật khẩu, hoặc link qua email cho lần đầu. Dịch vụ email có sẵn của Supabase chỉ gửi 2 email mỗi giờ; khi dùng cho cả team cần cấu hình SMTP riêng.

Không đưa số liệu doanh thu, email người dùng hay khoá bí mật vào kho mã này.
