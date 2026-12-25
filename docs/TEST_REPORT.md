# Nghiệm thu Trọ Ơi

Đợt nghiệm thu ban đầu dùng PostgreSQL của Compose, dữ liệu DEMO, Mailpit, MinIO và Redis. Hai migration đã áp dụng, Prisma Client đã sinh và health API trả OK. MySQL legacy được giữ nguyên.

Lint, typecheck và **5 unit test** đã qua. Production build của Next.js và NestJS đã hoàn tất. Kiểm tra nhanh bản build Next.js với API development xác nhận HTTP 200 cho trang chủ, tìm kiếm, bản đồ, chi tiết phòng `demo-1`, danh sách trường, đăng nhập và health API.

Playwright chạy trên Chrome với viewport giả lập iPhone 13 và viewport desktop 1440 × 900. Cả **18 lượt kiểm thử đã qua** khi chạy lại trên database `trooi_test` mới áp migration, chia đều giữa hai cấu hình. Bộ kiểm thử nằm trong `tests/market.spec.ts`.

| Nhóm | Phạm vi kiểm tra |
| --- | --- |
| Khám phá | Tìm phòng, lọc giá, bảng bộ lọc, chi tiết và album ảnh |
| Vị trí | Chủ động cho phép GPS hoặc từ chối và dùng vị trí thủ công, tìm campus và lọc bán kính |
| Tài khoản | Đăng ký, đăng nhập qua UI, bỏ qua onboarding tùy chọn, mở trang khám phá |
| Người thuê | Lưu, so sánh, đặt lịch xem và tìm phòng trong TroAI qua chế độ theo quy tắc |
| Chủ trọ và duyệt listing | Tạo bất động sản và phòng, tải ảnh, gửi và duyệt listing, mở listing đã duyệt, từ chối truy cập chéo |
| Hợp đồng và hóa đơn | Kích hoạt hợp đồng, lập hóa đơn, ghi nhận thanh toán thủ công, kiểm tra cách ly dữ liệu người thuê |
| Phiên và phân quyền | Xoay vòng phiên, chặn can thiệp vai trò và từ chối thao tác thiếu CSRF |
| Nhập dữ liệu | Chủ trọ nhập CSV qua hàng đợi |

Đợt này chưa nghiệm thu trên thiết bị thật, chưa xác minh provider AI, routing, geocoding và embedding với khóa thật, và chưa đo tải production.

Lệnh chạy lại sau khi ứng dụng đã được khởi động với database `trooi_test` đã áp migration và đã cài Chromium cho Playwright. Xem [thiết lập dữ liệu kiểm thử](SETUP.md#dữ-liệu-kiểm-thử).

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
```
