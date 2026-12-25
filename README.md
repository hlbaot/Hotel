# Trọ Ơi

Nền tảng marketplace thuê trọ dài hạn dành cho nhiều chủ trọ, hỗ trợ tìm kiếm theo vị trí/bản đồ, ước tính tổng chi phí sinh hoạt, đặt lịch xem phòng và trợ lý tìm phòng **TroAI**.

---

## Tính năng chính

- **Tìm kiếm & bản đồ tương tác**: Lọc theo giá thuê, tổng chi phí hằng tháng, diện tích, tiện ích bắt buộc/ưu tiên, bán kính quanh cơ sở trường đại học hoặc vị trí GPS, chuyển đổi giữa danh sách và bản đồ (MapLibre).
- **Trợ lý TroAI**: Trích xuất yêu cầu tìm phòng từ tiếng Việt tự nhiên, hỏi làm rõ cơ sở/ngân sách, truy vấn dữ liệu phòng thật, so sánh phòng và gợi ý khung giờ xem phòng.
- **Đặt lịch xem phòng & quản lý vận hành**: Luồng riêng cho Người thuê, Chủ trọ (đăng tin, import CSV/XLSX, quản lý hợp đồng, hóa đơn & ghi nhận thu tiền thủ công) và Quản trị viên.

---

## Kiến trúc & Công nghệ

Dự án tổ chức theo dạng **pnpm monorepo**:

- **`frontend/`**: Next.js (App Router), React, TypeScript, React Query, React Hook Form + Zod, MapLibre, Recharts.
- **`api/`**: NestJS modular monolith, Prisma ORM, PostgreSQL (PostGIS + `pgvector` + `pg_trgm`), Redis + BullMQ, Vercel AI SDK.
- **`packages/shared/`**: Types, schema và hàm tính chi phí dùng chung giữa FE và BE.
- **`infrastructure/`**: Dockerfile cho PostgreSQL kèm PostGIS & pgvector.
- **`backend/`**: Mã nguồn Spring Boot cũ (không sử dụng cho luồng chạy mới).

---

## Yêu cầu hệ thống

- **Node.js** >= 22 LTS
- **pnpm** `11.20.0`
- **Docker Desktop** (hoặc Docker Engine + Docker Compose)

---

## Dịch vụ hạ tầng chạy bằng Docker

File [docker-compose.yml](docker-compose.yml) chỉ chạy **4 dịch vụ hạ tầng** (không chạy code FE/BE trong container):

| Dịch vụ | Công nghệ | Cổng localhost | Vai trò |
|---|---|---|---|
| `db` | PostgreSQL + PostGIS + pgvector | `55439` | Database chính (`trooi_dev`), lọc bán kính/bản đồ và tìm kiếm vector |
| `redis` | Redis 7 | `56379` | Hàng đợi BullMQ (import file, thông báo, nhắc hóa đơn) |
| `mail` | Mailpit | `51025` (SMTP), `58025` (Web UI) | Hộp thư test local (xem email xác minh, đặt lại mật khẩu) |
| `storage` | MinIO | `59000` | Lưu trữ ảnh upload tương thích S3 |

---

## Hướng dẫn cài đặt và chạy tại máy

Chạy các lệnh sau tại thư mục gốc của dự án:

```bash
# 1. Cài đặt toàn bộ dependencies
pnpm install --frozen-lockfile

# 2. Tạo file .env cục bộ với mật khẩu/secret ngẫu nhiên (giữ nguyên nếu đã có)
pnpm setup:local

# 3. Khởi động 4 dịch vụ hạ tầng (PostgreSQL, Redis, Mailpit, MinIO)
docker compose up -d --wait

# 4. Sinh Prisma Client và chạy database migration
pnpm db:migrate

# 5. Chạy song song cả Frontend và Backend (API NestJS)
pnpm dev
```

Sau khi khởi động thành công:
- **Web (Frontend)**: http://localhost:3000
- **API & Swagger OpenAPI**: http://localhost:4100/docs (Healthcheck: `/api/v1/health`)
- **Mailpit (xem email test)**: http://localhost:58025

### Tạo tài khoản Quản trị (Admin) đầu tiên

```bash
BOOTSTRAP_ADMIN_EMAIL=admin@trooi.local \
BOOTSTRAP_ADMIN_PASSWORD='MatKhauManh@123' \
pnpm --filter @tro/api admin:bootstrap
```

---

## Các lệnh thường dùng

| Lệnh | Mô tả |
|---|---|
| `pnpm dev` | Chạy song song cả `frontend` (`3000`) và `@tro/api` (`4100`) |
| `pnpm dev:frontend` | Chỉ chạy Frontend (Next.js) |
| `pnpm dev:backend` | Chỉ chạy Backend (NestJS API) |
| `pnpm db:migrate` | Áp migration database cho `@tro/api` |
| `pnpm build` | Build toàn bộ workspace |
| `pnpm typecheck` | Kiểm tra kiểu TypeScript toàn bộ workspace |
| `pnpm lint` | Chạy ESLint toàn bộ workspace |
| `pnpm test` | Chạy unit/integration test cho `@tro/api` |
| `pnpm test:e2e` | Chạy end-to-end test bằng Playwright |

---

## Cấu hình AI, GPS, Bản đồ & Chỉ đường (`.env`)

Mặc định sau khi chạy `pnpm setup:local`, các nhà cung cấp bên thứ 3 trong `.env` đang để trống. Hệ thống vẫn chạy được ở chế độ dự phòng (fallback), cụ thể:

### 1. Trợ lý TroAI & Semantic Search
- **Khi chưa điền key**: TroAI dùng bộ lọc theo quy tắc (regex tiếng Việt), vẫn tìm và lọc phòng từ dữ liệu thật.
- **Để bật LLM**: Điền vào `.env` và tích chọn *"Cho phép gửi câu hỏi đã lọc cho dịch vụ AI"* trên giao diện TroAI:
  ```env
  AI_PROVIDER=google           # hoặc openai
  AI_MODEL=gemini-2.5-flash    # hoặc gpt-4o-mini
  AI_API_KEY=your_api_key
  ```
- **Để bật tìm kiếm ngữ nghĩa (`pgvector`)**: Điền thêm model embedding hỗ trợ 1.536 chiều:
  ```env
  EMBEDDING_MODEL=text-embedding-3-small
  ```

### 2. GPS, Geocode & Chỉ đường thực tế
- **GPS trình duyệt**: Hoạt động trực tiếp trên `http://localhost:3000` hoặc HTTPS khi người dùng cấp quyền vị trí. Nếu từ chối quyền, có thể chọn cơ sở trường hoặc nhập tọa độ thủ công.
- **Bản đồ**: Mặc định dùng OpenStreetMap. Có thể đổi style qua biến `NEXT_PUBLIC_MAP_STYLE`.
- **Tra cứu địa chỉ (Geocode)**: Điền URL tương thích Nominatim (có dấu `/` ở cuối):
  ```env
  GEOCODER_URL=https://nominatim.openstreetmap.org/
  ```
- **Tính thời gian di chuyển thực tế (Routing)**: Mặc định hiển thị khoảng cách đường chim bay bằng PostGIS. Để tính thời gian đi bộ/xe đạp/xe máy, cấu hình máy chủ tương thích OSRM:
  ```env
  ROUTING_URL=https://router.project-osrm.org/
  ROUTING_PROFILE_DRIVING=driving
  ROUTING_PROFILE_WALKING=foot
  ROUTING_PROFILE_CYCLING=bike
  ```

> **Lưu ý**: Không commit file `.env` lên Git. Với môi trường production, bắt buộc thay đổi toàn bộ secret và cấu hình `SMTP_URL`, `WEB_URL` (HTTPS).

---

## Cấu trúc thư mục

```text
manageRoom/
├── api/                 # Backend NestJS + Prisma + BullMQ
├── frontend/            # Frontend Next.js App Router
├── packages/shared/     # Shared types & utilities
├── infrastructure/      # Dockerfile PostgreSQL (PostGIS + pgvector)
├── scripts/             # Script khởi tạo môi trường local (setup-local.mjs)
├── tests/               # Playwright E2E tests
├── docs/                # Tài liệu kỹ thuật chi tiết
├── backend/             # Backend Spring Boot cũ (legacy)
├── docker-compose.yml   # Cấu hình 4 dịch vụ hạ tầng dev
└── package.json         # Scripts điều phối monorepo
```

---

## Tài liệu chi tiết

- [Thiết lập và nhà cung cấp](docs/SETUP.md)
- [Kiến trúc hệ thống](docs/ARCHITECTURE.md)
- [Tài liệu API](docs/API.md)
- [Thiết kế Database & ERD](docs/DATABASE.md)
- [Tiến độ triển khai](docs/IMPLEMENTATION_PROGRESS.md)
- [Báo cáo kiểm thử](docs/TEST_REPORT.md)
- [Giới hạn đã biết](docs/KNOWN_LIMITATIONS.md)
- [Bảo mật](docs/SECURITY.md)
- [Hướng dẫn triển khai](docs/DEPLOYMENT.md)
