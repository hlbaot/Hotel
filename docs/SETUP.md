# Thiết lập Trọ Ơi

Yêu cầu Node.js 22 LTS trở lên, pnpm 11.20.0, Docker Compose. Từ root chạy các lệnh trong README. Sau khi cài dependency, `pnpm db:migrate` sinh Prisma Client và áp migration. Frontend dùng cổng 3000, API 4100. Dùng nhất quán origin `http://localhost:3000` hoặc chỉnh WEB_URL, do server kiểm Origin cho ghi dữ liệu.

## Development

| Dịch vụ | Cổng localhost | Ghi chú |
|---|---:|---|
| PostgreSQL/PostGIS/pgvector | 55439 | Compose tạo database trooi_dev và volume riêng. Image PostGIS hiện dùng linux/amd64, Apple Silicon chạy qua Docker Desktop |
| Redis | 56379 | BullMQ chạy nhập tệp, báo tin đã lưu và quá hạn |
| MinIO | 59000 | Bucket riêng cho ảnh, cấu hình STORAGE_ENDPOINT, STORAGE_ACCESS_KEY, STORAGE_SECRET, STORAGE_BUCKET |
| Mailpit | 51025, 58025 | SMTP thử và hộp thư trình duyệt. Email không gửi ra Internet |
| NestJS | 4100 | /api/v1/health và /docs |
| Next.js | 3000 | Phục vụ web và chuyển tiếp /api/v1 cùng origin |

Dùng Mailpit xem email xác minh hoặc đặt lại mật khẩu của tài khoản đăng ký mới. Để tạo tài khoản quản trị đầu tiên, dùng các biến `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` và lệnh trong [hướng dẫn triển khai](DEPLOYMENT.md).

## Dữ liệu kiểm thử

CI tạo database `trooi_test`, trỏ `DATABASE_URL` tới đó và chạy migration trước khi khởi động ứng dụng kiểm thử. Playwright tạo các bản ghi cần thiết trong lúc chạy. CI sử dụng bucket MinIO và Redis database riêng cho kiểm thử.

## Nhà cung cấp tùy chọn

- **AI** dùng AI_PROVIDER=openai hoặc google, AI_MODEL và AI_API_KEY server-only. Người dùng chọn cho phép gửi câu hỏi đã lọc. Nếu thiếu khóa, TroAI hiển thị bộ lọc theo quy tắc.
- **Embedding** yêu cầu thêm EMBEDDING_MODEL hỗ trợ 1.536 chiều. Worker gửi dữ liệu tóm tắt tra cứu của tin thật. Bật sau khi có quyền gửi dữ liệu và ngân sách. Khi thiếu kết quả vector, search vẫn có structured filters, full-text và trigram.
- **Bản đồ** frontend đọc NEXT_PUBLIC_MAP_STYLE từ .env.local hoặc môi trường build. Mặc định OpenStreetMap có attribution theo chính sách sử dụng tile. Tổ chức cần chọn tile provider phù hợp lưu lượng và giấy phép trước triển khai. Không prefetch tiles hoặc tải offline. [Tile usage policy](https://operations.osmfoundation.org/policies/tiles/)
- **Geocode** URL chính thức của adapter tương thích Nominatim, gồm dấu / cuối. GEOCODER_URL bỏ trống vẫn cho chọn campus, GPS, nhập tay hoặc dùng bản đồ.
- **Chỉ đường** ROUTING_URL tương thích OSRM, kèm ROUTING_PROFILE_WALKING/CYCLING/DRIVING rõ ràng với provider. Chỉ gọi nhóm ứng viên giới hạn sau consent. Nếu thiếu route, hiện khoảng cách thẳng và trạng thái chưa tính được.
- **SMTP triển khai** điền SMTP_URL và MAIL_FROM từ nhà cung cấp. Đổi mọi credential từ môi trường dev. JWT_SECRET và REFRESH_SECRET là giá trị ngẫu nhiên dài tối thiểu 32 ký tự.
- Hệ thống ghi nhận khoản thu thủ công. Không kết nối nhà cung cấp thanh toán hoặc thu tiền thay chủ trọ.
