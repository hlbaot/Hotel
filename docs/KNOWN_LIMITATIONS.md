# Giới hạn đã biết

- Danh mục `trooi_dev` sẵn sàng cho dữ liệu tự nhập. Khi công bố campus, hãy kiểm chứng địa chỉ và tọa độ. Ảnh đăng cần có quyền sử dụng. Bốn phòng MySQL local chưa xác định nguồn.
- TroAI hiện trả lời từ nội dung được kiểm soát trên server. SSE cập nhật giao diện sau bước truy vấn, khác với streaming token trực tiếp từ nhà cung cấp. Không có thông tin lộ trình nếu chưa cấu hình provider. Tool search, ranking, gợi ý khung giờ không đặt lịch tự động.
- Xác minh chủ do quản trị viên xử lý. Chưa triển khai OAuth, MFA, KYC hoặc webhook thanh toán. Trước public launch cần bổ sung MFA quản trị và chính sách vận hành theo hồ sơ thật.
- Hóa đơn ghi nhận thanh toán thủ công. Một số màn điều hành có bộ lọc trên trang đã tải và giới hạn số dòng. Tin nhắn và thông báo dùng polling. Lịch có chế độ theo ngày và danh sách.
- Nhập dữ liệu được chủ cho phép từ CSV và XLSX, giới hạn 200 dòng/lô. Tọa độ do người nhập xác nhận. Chưa tích hợp API đối tác hoặc tự động geocode lô. Đề xuất giới hạn ZIP đã giải nén trước khi cho người dùng ngoài pilot tải XLSX.
- Routing dùng shortlist tối đa 24 cặp, hiển thị giới hạn. Search vector là tính năng bật bằng môi trường, chưa có kết quả đánh giá liên quan trên corpus thật.
- Cần chạy thử với người dùng thật, đo tải đích, rà soát điều khoản, retention, accessibility và phương án vận hành nhiều instance trước khi coi là production-ready.
