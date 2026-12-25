# Triển khai

1. Dùng một Postgres riêng có postgis, vector, pg_trgm, btree_gist. Backup volume, restore thử trên môi trường cô lập.
2. Cài bằng lockfile. Sinh Prisma Client và build. Ghim Node và pnpm. Cấu hình secrets trong runtime, không commit .env. Dùng migration role riêng để áp SQL trước khi chuyển traffic.
3. Khởi động Nest với `NODE_ENV=production pnpm --filter @tro/api start`. Cấu hình API_HOST cho mạng nội bộ nếu chạy khác máy. Hạn chế ingress vào API. Start Next bằng `pnpm --filter frontend start`, đặt API_INTERNAL tới Nest và WEB_URL là origin HTTPS thật.
4. Cấp Redis, object bucket private, SMTP, style map theo giấy phép và provider cần thiết. Production cần chủ trọ và dữ liệu đã kiểm thật. Để cấp ADMIN đầu tiên, đưa BOOTSTRAP_ADMIN_EMAIL và BOOTSTRAP_ADMIN_PASSWORD qua secret manager rồi chạy pnpm --filter @tro/api admin:bootstrap trên database mới. Xóa biến bootstrap sau khi dùng.
5. Kiểm tra health, test end-to-end trên staging và chạy smoke public/role. Theo dõi requestId, 5xx, áp lực DB, quota map và AI, số lịch trùng, lỗi worker, queue age.
6. Khi rollback, ngừng ghi, snapshot PostgreSQL và object storage, chọn artifact gần nhất đã kiểm. Xử lý các giao dịch mới trước khi chuyển lại. Không dùng backend Java đang lỗi compile làm fallback runtime.
