# Tình trạng triển khai Trọ Ơi

Ma trận ghi nhận các luồng đã chạy với PostgreSQL, Redis, MinIO và dữ liệu DEMO cục bộ. Xem [báo cáo nghiệm thu](TEST_REPORT.md) để biết phạm vi kiểm thử.

| Luồng | Trạng thái | Phạm vi và phần còn lại |
| --- | --- | --- |
| Khởi tạo môi trường | IMPLEMENTED_AND_VERIFIED | Compose, Prisma, PostGIS, pgvector, migration và health API. MySQL legacy được bảo toàn. |
| Đăng ký, đăng nhập, phiên truy cập và onboarding tùy chọn | IMPLEMENTED_AND_VERIFIED | Đăng ký, đăng nhập, bỏ qua onboarding, xoay vòng phiên, từ chối can thiệp vai trò và thiếu CSRF đã được kiểm. |
| Xác minh email, đặt lại mật khẩu và onboarding đầy đủ | IMPLEMENTED_NOT_VERIFIED | Có luồng ứng dụng. Chưa xác minh trọn luồng qua trình duyệt trong đợt nghiệm thu này. |
| Tìm phòng, GPS, nhập vị trí, campus và chi tiết phòng | IMPLEMENTED_AND_VERIFIED | Bộ lọc giá, bán kính, album và các nhánh cho phép/từ chối GPS đã được kiểm trên mobile và desktop. |
| Lưu phòng, so sánh và lịch xem | IMPLEMENTED_AND_VERIFIED | Có kiểm thử thao tác lưu, so sánh và đặt lịch với dữ liệu thật trong DB development. |
| Tin nhắn, thông báo, tìm kiếm đã lưu và đánh giá | IMPLEMENTED_NOT_VERIFIED | Có luồng ứng dụng. Chưa có kiểm thử E2E riêng trong đợt này. |
| Bất động sản, phòng, tải ảnh và gửi duyệt | IMPLEMENTED_AND_VERIFIED | Kiểm thử có tạo dữ liệu, tải ảnh, gửi duyệt, duyệt, mở listing và từ chối truy cập của chủ khác. |
| Hợp đồng, hóa đơn và thanh toán thủ công | IMPLEMENTED_AND_VERIFIED | Kiểm thử kích hoạt hợp đồng, lập hóa đơn, ghi tiền và từ chối truy cập chéo qua API và giao diện theo phạm vi trong báo cáo. |
| Duyệt listing | IMPLEMENTED_AND_VERIFIED | Listing đã duyệt xuất hiện trong danh mục công khai. |
| Các thao tác quản trị khác | IMPLEMENTED_NOT_VERIFIED | Chưa nghiệm thu riêng từng màn và quyền quản trị. |
| Nhập CSV và XLSX | PARTIAL | CSV đã chạy từ chủ trọ qua hàng đợi. XLSX chưa được kiểm thử E2E và cần giới hạn giải nén trước khi mở ra ngoài pilot. |
| TroAI với dữ liệu phòng | PARTIAL | Đã kiểm hội thoại trả phòng từ DB qua nhánh theo quy tắc. Chưa chạy provider có khóa thật hoặc bộ test provider được kiểm soát. |
| Routing, geocoding và đánh giá tìm kiếm vector với dữ liệu thật | BLOCKED | Cần cấu hình các provider tương ứng và tập dữ liệu thật có quyền sử dụng để kiểm thử chất lượng cũng như tình huống provider gián đoạn. |
| Hạ tầng public launch | PARTIAL | Có hướng dẫn deploy. Còn nghiệm thu accessibility, kiểm thử tải, dữ liệu thật và các quy trình vận hành. |
| MFA quản trị, OAuth, KYC và cổng thanh toán | NOT_IMPLEMENTED | Những tích hợp này nằm ngoài phạm vi đã nghiệm thu cục bộ. |

Xem [giới hạn đã biết](KNOWN_LIMITATIONS.md), [cấu hình](SETUP.md) và [triển khai](DEPLOYMENT.md).
