# Database thực thi

PostgreSQL 17. Schema chính ở `api/prisma/schema.prisma`, SQL nguồn ở `api/prisma/migrations/`. PostgreSQL giữ foreign key, trạng thái, money CHECK, unique slot, chỉ mục và constraints PostGIS/pgvector. Prisma Client 6 cho ghi thông thường. Truy vấn không gian dùng tham số bind, dữ liệu geography trả thông qua số lon/lat hoặc khoảng cách. SQL migrations có các tính năng ngoài Prisma DSL.

```mermaid
erDiagram
 USERS ||--o{ USER_ROLES : holds
 USERS ||--o{ REFRESH_SESSIONS : starts
 USERS ||--o| LANDLORD_PROFILES : owns
 LANDLORD_PROFILES ||--o{ PROPERTIES : owns
 PROPERTIES ||--o| PROPERTY_LOCATIONS : locates
 PROPERTIES ||--o{ ROOMS : contains
 ROOMS ||--o{ LISTINGS : advertises
 ROOMS ||--o{ ROOM_AMENITIES : offers
 ROOMS ||--o| PRICING_DETAILS : specifies
 LISTINGS ||--o{ LISTING_MEDIA : shows
 UNIVERSITIES ||--o{ CAMPUSES : contains
 CAMPUSES ||--o| CAMPUS_LOCATIONS : locates
 USERS ||--o{ FAVORITES : saves
 LISTINGS ||--o{ FAVORITES : references
 ROOMS ||--o{ SLOTS : schedules
 SLOTS ||--o{ APPOINTMENTS : reserves
 USERS ||--o{ APPOINTMENTS : requests
 USERS ||--o{ CONVERSATIONS : starts
 LISTINGS ||--o{ CONVERSATIONS : contextualizes
 CONVERSATIONS ||--o{ MESSAGES : contains
 ROOMS ||--o{ CONTRACTS : rents
 USERS ||--o{ CONTRACTS : signs
 CONTRACTS ||--o{ INVOICES : generates
 INVOICES ||--o{ INVOICE_ITEMS : details
 INVOICES ||--o{ METER_READINGS : measures
 INVOICES ||--o{ PAYMENTS : settles
 USERS ||--o{ SEARCHES : saves
 USERS ||--o{ NOTIFICATIONS : receives
 USERS ||--o{ AI_CONVERSATIONS : starts
 AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains
 LISTINGS ||--o| LISTING_EMBEDDINGS : indexes
```

Owner → property → room → listing là trục quyền quản lý. View `public_inventory` kiểm trạng thái chủ, tài khoản, khu, phòng và tuổi tin. Vị trí công khai theo tọa độ làm tròn. Giá quay về chuỗi hoặc số nguyên an toàn theo API, phép tính hóa đơn dùng BigInt.

MySQL cũ đã được kiểm chỉ đọc. Có 4 phòng, chưa rõ nguồn. Người quản lý phải phân loại và xác nhận chủ trước khi trích xuất bản sao. Không có dữ liệu MySQL nào được chép tự động sang PostgreSQL.
