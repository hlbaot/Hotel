# Hợp đồng REST hiện tại

Base /api/v1. Swagger dev trên /docs, JSON /docs-json. Viết qua cookie cùng origin kèm `X-Trooi: 1`. Key route thông thường dùng UUID. Chi tiết tin nhận slug hoặc UUID theo triển khai. JSON lỗi có status, message và requestId. Ước tính thuê bằng VND. Giá trong hóa đơn và khoản thu dạng chuỗi JSON để giữ chính xác.

| Module | Nhóm endpoint |
|---|---|
| Identity | /auth/register, login, refresh, logout, logout-all, forgot-password, reset-password, verify-email, send-verification, me, sessions. /me và /me/landlord ghi hồ sơ |
| Discovery | /listings, /listings/:slug, /universities, /universities/:id/campuses, /locations/autocomplete, geocode, reverse-geocode. /search/advanced, nearby, multi-destination, compare, estimate-cost |
| User | /me/preferences, recommendations, favorites, compare, recent, searches, appointments, notifications, notifications-settings |
| Appointments | /listings/:id/appointments yêu cầu slot_id và confirm. PATCH /appointments/:id đổi lịch, hủy hoặc quyết định theo quyền |
| Messaging | /listings/:id/conversations, /conversations, /conversations/:id/messages, read và block. Chỉ người tham gia |
| Landlord | /landlord/properties, rooms, listings, appointments, stats, imports. Room slots và listing media theo ID. Tin có /transition |
| Thanh toán | /landlord/contracts, invoices, payments, tenants. /me/contracts và invoices. PATCH /contracts/:id/state, GET /contracts/:id/history. POST /landlord/invoices/:id/payments ghi khoản đã thu |
| Trust | /listings/:id/reports, reviews. Admin queue và mutation cho người dùng, chủ trọ, tin, review, report, trường/cơ sở. /admin/stats, audit-logs, quality, ai-monitoring |
| TroAI | POST /ai/chat hỗ trợ Accept text/event-stream. GET /ai/conversations và /ai/conversations/:id. DELETE theo ID người dùng |

Filter và schema có kiểm tra trong `api/src/discovery.ts`. HTTP status 401 phiên hết, 403 thiếu quyền hoặc CSRF, 404 ID không thuộc phạm vi, 409 xung đột, 422 kiểm dữ liệu, 429 vượt quota và 503 thiếu phụ thuộc ngoài. Với request mạng bị gián đoạn, tải lại tài nguyên để kiểm tra trước khi lặp thao tác ghi.
