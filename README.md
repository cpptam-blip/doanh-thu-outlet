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
- `js/views/`: các màn hình
- `supabase/migrations/`: bảng, phân quyền, hàm lưu số

## Kiểm thử
`npm test` kiểm công thức. `tests/db.sql` rồi migration rồi `tests/db_test.sql` trên Postgres trống để kiểm phân quyền.

Không đưa số liệu doanh thu, email người dùng hay khoá bí mật vào kho mã này.
