# Kiến trúc thực thi

- **Web** Next.js App Router, shell responsive, React Query, Zod/RHF, MapLibre, Recharts. Trang chi tiết lấy dữ liệu server cho SEO và hydrate dữ liệu đầu. Workspace người thuê, chủ và admin dùng các màn nghiệp vụ chung, mutation đi qua API.
- **NestJS modular monolith** có identity, discovery, inventory, engagement, billing, admin, assistant và jobs. API cùng origin, giao dịch đồng bộ trên PostgreSQL. Không chạy code Spring Boot cho luồng mới.
- **Dữ liệu** tiền VND, location geography có GiST, PostGIS lọc radius và bbox trước ranking. Tách hợp đồng, hóa đơn và tiền nhận thủ công. BullMQ duy trì nhận import, báo tin và nhắc hóa đơn.
- **TroAI** kết hợp bộ trích theo quy tắc và provider có consent, kiểm DTO, hỏi cơ sở và loại ngân sách, truy vấn tin công khai, tính phí chính xác, render thẻ từ kết quả thật. Khi provider thiếu, bộ lọc theo quy tắc tiếp tục phục vụ.
- **Trade-off** routing chạy cho shortlist giới hạn và hiển thị ngưỡng. Embedding tùy chọn, chưa dùng để nới hard filters. Dashboard dùng danh sách thẻ có thao tác phù hợp màn hình nhỏ.
- Thiết kế ban đầu và quyết định nghiệp vụ chi tiết nằm trong [TroOi_platform_design.md](../TroOi_platform_design.md). Tài liệu này và OpenAPI mô tả phần đang thực thi.
