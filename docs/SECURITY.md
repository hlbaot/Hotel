# Security review

- Cookie access JWT HttpOnly, refresh opaque có digest và rotation, revoke session khi đăng xuất hoặc đổi trạng thái tài khoản. Production bật Secure. API có CSRF header và Origin allowlist, không trả token ở JSON.
- Guard bắt buộc trước endpoint private. Prisma repository lọc theo owner hoặc participant. Đăng ký chỉ sinh TENANT. Admin quyết định được audit và không tự duyệt.
- Zod kiểm body, Swagger mô tả đầu vào login, class-validator kiểm một số field login. Tất cả filter dữ liệu SQL được bind. Chọn tên field từ allowlist cố định.
- Ảnh private object storage, kiểm MIME và decode qua Sharp, re-encode bỏ EXIF, giới hạn kích thước và số lượng, phục vụ public qua kiểm trạng thái tin.
- TroAI giới hạn lượt, token, dữ liệu gửi provider và dùng kết quả đã truy vấn. Tách URL, liên hệ khỏi câu gửi model. Giữ kiểm tra authorization trên server cho cả công cụ.
- Trước launch cần đánh giá MFA cho admin, retention và xóa dữ liệu, CSP nonce, chia quyền migrate/runtime, theo dõi upload mồ côi, quota chung cho nhiều instance, scan credential legacy và xoay credential. Các test xác minh hiện tại xem ở TEST_REPORT.md.
- Giữ `.legacy/` ngoài Git. Backup này có thể chứa cấu hình cũ. Hạn chế quyền hệ điều hành, mã hóa trước khi sao chép sang máy khác.
