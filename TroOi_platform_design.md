# Trọ Ơi — Thiết kế nền tảng tìm trọ dài hạn và trợ lý TroAI

**manageRoom · Bản 1.0 chờ duyệt · Mốc Git 1f79c65 cùng thay đổi cục bộ**

Đề xuất giữ thương hiệu và nền Next.js, xây một API NestJS riêng bên cạnh Spring Boot cũ. Mốc kiểm chứng đầu tiên là hai chủ trọ đăng phòng độc lập, người thuê tìm đúng cơ sở trường và đặt lịch trên dữ liệu đã duyệt. TroAI dùng cùng bộ lọc, phép tính và chính sách hiển thị với giao diện tìm kiếm. Chỉ mở hội thoại khi có thể truy nguyên từng đề xuất.

**Ba quyết định cần ưu tiên** là địa bàn và campus thí điểm, mức công khai vị trí/liên hệ, và cách hiểu ngân sách. Các trạng thái, ngưỡng, kênh, thời hạn và trọng số bên dưới là đề xuất để kiểm thử, chờ phê duyệt ở mục 19. Phạm vi hiện tại chỉ gồm báo cáo thiết kế.

[PRD](#1-product-requirements-document) · [Schema](#6-database-schema) · [API](#9-api-contract) · [TroAI](#14-ai-architecture) · [Roadmap](#18-implementation-roadmap) · [Tóm tắt](#20-standalone-implementation-summary)

## 1. Product Requirements Document

### Vấn đề và giá trị sản phẩm

Người thuê cần biết một phòng còn trống có phù hợp ngân sách và đường đi hằng ngày hay không. Giá niêm yết thiếu phí, tên trường có nhiều cơ sở và tin cũ khiến việc so sánh khó. Chủ trọ cần cập nhật một lần khi phòng đã thuê để các kênh tìm kiếm, bản đồ và lịch hẹn cùng phản ánh thay đổi. Admin cần biết ai chịu trách nhiệm về từng tin và tại sao một tin bị ẩn.

Trọ Ơi kết nối nhiều chủ trọ với người thuê dài hạn. Mục tiêu sản phẩm là giúp hai bên đi từ một nhu cầu cụ thể đến lịch xem được xác nhận, đồng thời cho người thuê kiểm tra căn cứ của mọi gợi ý. Tên hiển thị của trợ lý là **TroAI**.

### Đối chiếu hiện trạng

Đã đọc **manageRoom_audit_report.md** trong Downloads và kiểm tra tĩnh working tree. Dùng các đường dẫn tương đối từ root. Kết quả quan sát và giới hạn bằng chứng được phân biệt dưới đây.

| Nội dung | Bằng chứng hiện tại | Hệ quả thiết kế |
|---|---|---|
| Sản phẩm cũ | Role.java gộp chủ nhà vào ADMIN, Room.java unique roomNumber toàn hệ thống, Contract và Invoice gắn phòng/khách, thiếu owner và Listing | Tách quyền vận hành, tài sản và tin quảng cáo |
| Frontend | frontend/package.json ghi Next 16.3.8, React 19.2.8, TypeScript 5, Tailwind 4, Sass. src/views/Home/HomeView, ReviewSection, LoginForm và RegisterForm đọc mockData, useAuth dùng localStorage, RoleGuard kiểm tra client. Không thấy fetch/axios trong src | Các luồng dữ liệu quan sát được đều giả lập hoặc tĩnh. Chưa thấy E2E thật. Kiểm tra lại từng component trước khi tái sử dụng |
| Backend | backend/pom.xml ghi Boot 4.1.1, Java 17, JDBC, MySQL, security-crypto. RoomRepository vẫn import JpaRepository, Room dùng Jakarta Persistence, JwtUtil import JJWT, SecurityConfig cần Spring Security web. UserService gọi findAll/findById trong khi UserRepository JDBC thiếu cả hai | Có căn cứ tĩnh dự đoán compile thất bại. Chưa chạy build. Hai bean passwordEncoder cùng tên còn có nguy cơ lỗi khởi động |
| Identity | AuthService dùng BCrypt, ép CUSTOMER nhưng login chỉ trả UserResponse. Frontend mock suy ra ADMIN từ username. User.java dùng idCard trong khi DataInitializer gọi setCccd. application.properties có credentials dạng literal | Bỏ session giả ở luồng mới, rà soát seed và xoay secrets trước pilot |
| Database | SQL UserRepository và bốn entity khớp tên 5 bảng đã kiểm tra tại mục 17. Không thấy migration SQL trong repo | Số dòng thực tế bác bỏ giả định có thể mặc định database rỗng |
| Khoảng trống | Chưa thấy module campus, spatial search, map, AI hay pipeline đồng bộ trong hai cây source | Bắt đầu bằng dữ liệu campus có nguồn và kiểm duyệt thủ công |

Một số chi tiết audit đã lệch với workspace. Tên thực tế là ReviewSection, RouteGuard, idCard và StatisticController. Phân quyền cũ có rủi ro truy cập chéo, chưa có kiểm thử runtime để kết luận số lỗ hổng. Mọi chỉ tiêu bên dưới là mục tiêu đề xuất, chưa có baseline production.

### Persona và kết quả mong đợi

| Persona giả định | Nhu cầu | Dấu hiệu thành công |
|---|---|---|
| Linh, học sinh/sinh viên lần đầu thuê | Phân biệt campus, giới hạn chi phí, tìm WC riêng trên điện thoại | Chọn đúng cơ sở, xem được khoản chưa biết trước khi hẹn |
| Minh, người đi làm ở ghép | Cân bằng đường đến chỗ làm và nơi học của bạn cùng phòng | So sánh theo hai điểm, nhận ra thời gian nào chỉ là ước tính |
| Hạnh, chủ nhiều khu trọ | Cùng số phòng ở hai khu, thay người thuê, ít lịch trùng | Cập nhật đúng phòng, theo dõi tin nào tạo yêu cầu |
| An, kiểm duyệt viên | Phát hiện tin sai, hồ sơ chưa rõ, campus trùng | Truy được phiên bản, quyết định và người thực hiện |

### Yêu cầu phi chức năng và đo lường

- Tải thử đề xuất trên 50.000 tin công khai, 30 truy vấn/giây trong 15 phút, môi trường ghi rõ cấu hình. p95 tìm kiếm một điểm ≤ 800 ms tại API, đọc chi tiết ≤ 400 ms, 5xx < 1%, tách thời gian provider. Mục tiêu uptime tháng 99,5% theo probe search/detail. P75 LCP mobile ≤ 2,5 giây trên trang công khai. Kiểm tra lại khi biết traffic.
- Tính đúng là điều kiện phát hành. Bộ test bắt buộc đạt 100% cho chặn truy cập chéo, chặn tự cấp quyền, tin ẩn và hard filters. Mỗi fact trên thẻ TroAI phải có nguồn. Khôi phục đề xuất RPO 24 giờ, RTO 4 giờ, đo qua diễn tập trước pilot.
- Hỗ trợ tiếng Việt có/không dấu trong tra cứu, VND theo tháng, UTC khi lưu, Asia/Ho_Chi_Minh khi hiển thị. Tác vụ chính dùng được bằng bàn phím và khi bản đồ lỗi. Có trace xuyên request, theo dõi latency, lỗi, quota và độ cũ dữ liệu.
- **North Star** là số cặp người thuê–tin duy nhất có lịch được xác nhận mỗi tuần. Theo dõi thêm tỷ lệ phiên tìm có ít nhất một kết quả → xem chi tiết → gửi lịch → xác nhận trong 7 ngày, tỷ lệ tìm rỗng theo campus, median thời gian duyệt, tỷ lệ báo hết phòng được xác nhận trên 1.000 lượt xem. Đếm theo event hợp lệ, loại bot, tự xem, retry và tài khoản thử. Mẫu số rỗng hiển thị “chưa đủ dữ liệu”.
- Đánh giá TroAI bằng tỷ lệ chọn đúng campus hoặc hỏi làm rõ trên tập câu gán nhãn, tỷ lệ thẻ có fact sai, chi phí/lượt và tỷ lệ mở chi tiết. Đề nghị ≥ 95% xử lý đúng campus, 0 fact vô căn cứ trong regression suite. Chốt mục tiêu chuyển đổi sau hai tuần baseline có consent. P0 đo funnel qua access telemetry đã khử định danh và lịch DB, P1 bổ sung event chi tiết.

## 2. User Stories and Business Rules

| ID | User story và functional requirement | Acceptance criteria dạng tình huống |
|---|---|---|
| U1 P0 | Là người thuê tôi muốn đăng ký, đăng nhập, sửa hồ sơ và có thể xin làm chủ | Gửi role lạ bị từ chối. Hồ sơ được duyệt thêm LANDLORD, vẫn đọc được yêu thích của chính mình |
| U2 P0 | Tôi muốn tìm theo giá thuê, m², tiện ích, campus hoặc GPS và xem trên map | Khi có hai cơ sở trùng tên trường, yêu cầu chọn. Khi từ chối GPS vẫn chọn tay được. Cùng viewport và filter cho cùng tập đủ điều kiện |
| U3 P0 | Tôi muốn xem ảnh, phí, trạng thái, lưu và so sánh phòng | Lưu hai lần chỉ có một bản ghi. Tin ngừng đăng hiện “không còn khả dụng” trong mục đã lưu. Phí chưa rõ không thành 0 |
| U4 P0 | Tôi muốn liên hệ, đặt lịch, gửi yêu cầu thuê và báo sai giá | Hai người cùng xác nhận một khung chồng nhau chỉ một thành công. Báo cáo tới hàng đợi admin. Yêu cầu được chấp nhận vẫn cần chủ cập nhật tình trạng thuê |
| L1 P0 | Là chủ tôi muốn quản lý nhiều khu, phòng, ảnh, tiện ích và tin | Hai khu có thể cùng phòng 101. Chủ B thử đổi ảnh hoặc giá của A nhận 404. Tin nháp chỉ chủ thấy |
| L2 P0 | Tôi muốn duyệt lịch, phản hồi yêu cầu và báo phòng đã thuê | Đổi sang OCCUPIED khiến tin biến mất khỏi tìm kiếm và chặn lịch mới trong cùng transaction. Lịch tương lai được xử lý theo BR4 |
| L3 P1 | Tôi muốn biết hiệu quả từng tin | Chọn kỳ xem lượt xem, số lưu mới, yêu cầu, lịch đã xác nhận chỉ trong tập phòng của mình |
| A1 P0 | Là admin tôi cần khóa tài khoản, xác minh chủ, duyệt tin, xử lý vi phạm | Mỗi quyết định có lý do, actor, version, thời gian. Khóa chủ làm tin biến mất và phiên bị thu hồi |
| A2 P0 | Tôi cần hiệu chỉnh trường, campus, kiểm tra chất lượng và thống kê | Campus thiếu nguồn không vào danh sách đã xác minh. Bảng điều hành truy được danh sách tin thiếu phí/toạ độ và lịch sử thao tác |
| T1 P1 | Tôi muốn nói với TroAI về ngân sách và sửa điều kiện ở lượt sau | Lượt mới chỉ thay thuộc tính đã nêu. Kết quả khớp search có cùng intent. Nếu hết kết quả, hỏi trước khi nới |
| T2 P2 | Tôi muốn tối ưu nhiều điểm đến, lưu tìm kiếm và nhận tin mới | Hiện từng chặng, nguồn và thời điểm. Một tin chỉ tạo một thông báo cho mỗi phiên bản phù hợp, dừng khi tắt |
| R1 P3 | Tôi muốn đánh giá trải nghiệm có bằng chứng | Chỉ mở khi đã chốt bằng chứng đủ điều kiện, quyền phản hồi và quy trình khiếu nại |

**BR1.** Một tài khoản có nhiều role. Chỉ quy trình xác minh mới cấp LANDLORD. ADMIN cấp qua vận hành có kiểm soát, tách khỏi ADMIN cũ. Người quản lý không duyệt chính mình, không tự gửi yêu cầu vào tin của mình.

**BR2.** Đơn vị thuê đề xuất là một phòng vật lý trọn tháng. Property là khu, Room là tài sản, Listing là một lần chào thuê với điều kiện cụ thể. Chỉ một tin đang chiếm quyền đăng trên mỗi phòng. Mọi thay đổi ảnh, giá, mô tả, tiện ích hay vị trí đã duyệt phải qua duyệt lại. Phân biệt chủ đã xác minh với từng dữ kiện đã xác minh.

**BR3.** Khách xem tin công khai. Lưu, lấy liên hệ, hẹn, báo cáo, gửi yêu cầu và lưu hội thoại yêu cầu tài khoản. Đề xuất hiển thị liên hệ do chủ đồng ý chia sẻ sau đăng nhập. Khách thuê tự xác nhận việc chia sẻ số liên hệ trước khi gửi lịch hoặc yêu cầu.

**BR4.** Lịch xem có giờ bắt đầu và kết thúc, trạng thái PROPOSED → CONFIRMED hoặc DECLINED, hai bên được CANCELLED trước giờ bắt đầu, chủ đánh dấu COMPLETED sau giờ kết thúc. Khi phòng ngừng nhận khách, hủy lịch tương lai còn mở kèm lý do và báo trên dashboard. Yêu cầu PENDING → ACCEPTED, DECLINED hoặc WITHDRAWN. Chấp nhận là đồng ý trao đổi tiếp. Không tự tạo hợp đồng hoặc thu tiền.

**BR5.** Công thức chi phí, phiên bản và bộ lọc dùng chung cho search, compare, detail, TroAI. Hoàn cảnh sinh viên giúp gợi ý campus, không tự thêm tiêu chí nhân khẩu học vào ranking. Khi chưa rõ điều kiện bắt buộc phải hỏi lại.

## 3. MVP Scope

| Ưu tiên | Phạm vi đề xuất | Cổng nghiệm thu |
|---|---|---|
| P0 · MVP giao dịch liên hệ | U1–U4, L1–L2, A1–A2. Auth, CRUD có ownership, moderation, ảnh, PostGIS, MapLibre, chi phí, so sánh và xử lý liên hệ | Hai chủ riêng biệt, hành trình public → hẹn → xác nhận → hết phòng trên DB thật. Backup restore và phân quyền đạt |
| P1 · Pilot TroAI | T1, L3, natural language, tool calling, multi-turn, ranking và giải thích, đo funnel | Chỉ bật cho pilot sau khi đủ tin thật và vượt bộ kiểm thử grounding |
| P2 · Mở rộng | T2, routing, nhiều điểm, alerts, tối ưu cache/job và thử nghiệm vector nếu có lợi | Có consent, quota, dedup và đo mức cải thiện so với baseline |
| P3 · Vận hành sau thuê | R1, hợp đồng, hóa đơn điện nước, doanh thu, đối soát lịch sử | Cần PRD và phê duyệt riêng |

Đây là cách chia release đề xuất. Nếu TroAI phải có ngay khi ra mắt thương hiệu, gộp cổng P1 vào điều kiện phát hành. Booking theo ngày, thanh toán, giữ chỗ, chat realtime, chia giường và môi giới nhiều đồng quản lý nằm ngoài MVP.

## 4. System Architecture

~~~mermaid
flowchart LR
  B[Browser] --> W[Next.js App Router]
  B --> G[Same-origin gateway]
  W --> N[NestJS REST v1]
  G --> N
  N --> D[(PostgreSQL + PostGIS)]
  N --> S[Private object storage]
  B -->|Signed upload| S
  B --> M[MapLibre tiles]
  N --> P[Geocoding / routing adapter]
  N --> A[TroAI adapter P1]
  A --> L[LLM provider]
~~~

Một NestJS deployable, một PostgreSQL, object storage tương thích S3 và Next.js. Gateway cùng origin chuyển /api/v1 tới Nest. SSR gọi nội bộ cùng contract. Số liệu tìm kiếm đọc từ DB chính để thấy ngay quyết định gỡ tin. Bộ xử lý nền ban đầu chạy theo lịch trong monolith, dùng khóa DB và outbox khi cần retry. Tách worker nếu backlog đo được ảnh hưởng API. Docker Compose cho môi trường dev và CI gồm web, api, PostGIS và storage. GitHub Actions kiểm type, lint, Jest, migration trên DB tạm, OpenAPI diff, Playwright. Không yêu cầu Redis, BullMQ, pgvector hoặc dịch vụ tìm kiếm riêng cho P0.

Trade-off chính là chia sẻ tài nguyên DB giữa write và spatial search. Giới hạn bán kính, timeout, pool riêng theo workload nếu cần và đo EXPLAIN trước khi thêm hạ tầng. Đổi backend đòi hỏi kiểm tra lại toàn bộ auth và mapping, bù lại có thể chạy song song trong lúc giữ nguyên lịch sử cũ.

## 5. Domain Model

| Bounded context | Aggregate và ranh giới ghi | Quyền đọc |
|---|---|---|
| Identity | User sở hữu thông tin cá nhân, UserRole là grant độc lập, Session theo thiết bị. LandlordProfile là hồ sơ xin quyền và kết quả xác minh | Self, admin qua projection giới hạn. Public chỉ thấy tên hiển thị chủ và badge |
| Inventory | LandlordProfile → Property → Room. Room quản availability, diện tích, RoomAmenity liên kết Amenity chuẩn | Chủ sở hữu ghi tài sản. Catalog chỉ đọc phần được duyệt |
| Publishing | Listing sở hữu nội dung, giá, Fee và Media theo phiên bản. Chủ gửi duyệt, admin quyết định, hệ thống hết hạn | Public projection khi thỏa predicate ở mục 6, bản nháp riêng tư |
| Places | University là trường, Campus là một cơ sở có điểm và alias. Admin xác nhận dữ liệu | Search chỉ đọc campus đang hoạt động đã xác minh |
| Engagement | Favorite thuộc người lưu. ViewingAppointment và RentalRequest là trao đổi giữa hai bên theo listing | Mỗi bên thấy dữ liệu tối thiểu cho hành động. Chủ chỉ thấy tổng lượt lưu |
| Trust | Report do người báo tạo, admin xử lý. Review là nhận xét có điều kiện riêng. AuditLog là lịch sử bất biến ở cấp ứng dụng | Chủ thấy lý do kiểm duyệt đã lọc, không thấy người báo |
| Discovery | SearchPreference là bộ điều kiện có cấu trúc của người thuê. Search đọc catalog, location, cost, ranking | Không chia sẻ lịch sử cá nhân cho chủ |
| TroAI | AIConversation giữ intent phiên bản hóa và các lượt có evidence. Công cụ gọi dịch vụ qua policy của người dùng | Chỉ chủ hội thoại, provider chỉ nhận field được phép |

Một chủ có thể có nhiều Property và đồng thời thuê phòng của người khác. Owner suy ra qua FK, không nhận tenantId từ payload. Mô hình một chủ mỗi khu giúp đơn giản hóa isolation. Nếu cần nhân viên hoặc đồng sở hữu, bổ sung membership theo Property sau khi chốt quyền.

## 6. Database Schema

### Quy ước vật lý

Đây là data dictionary đề xuất cho PostgreSQL. Mỗi dòng mặc định có **id uuid PK**, created_at và updated_at kiểu timestamptz NOT NULL do server ghi. Ký hiệu **?** cho phép NULL, **→** là FK đến id, **U** là UNIQUE, **I** là B-tree index, **DU** là unique partial khi deleted_at IS NULL. Tất cả cột khác NOT NULL. Các bảng đánh dấu **S** thêm deleted_at timestamptz?, deleted_by uuid? → users và version int ≥ 1. Bảng mutable khác có version int ≥ 1 trừ bảng liên kết chỉ insert/delete. Các bản ghi append-only giữ updated_at bằng created_at. Dùng RESTRICT mặc định, chỉ cascade các liên kết thuần khi hard purge được phép. Index mọi FK nếu chưa là prefix của một index tương ứng.

Kiểu tắt dùng xuyên bảng là **str** text trim không rỗng, **time** timestamptz, **money** numeric(16,0) VND ≥ 0, **qty** numeric(12,3) ≥ 0, **geo** geography(Point,4326) có điểm hợp lệ, **doc** jsonb giới hạn kích thước và validate schema theo version. State và code là text CHECK theo tập giá trị ghi trong bảng hoặc lifecycle. Provenance **proof** gồm evidence text CHECK trong UNVERIFIED, VERIFIED, ESTIMATED, source str và checked_at time?. VERIFIED yêu cầu checked_at, actor/hệ thống xác minh và bằng chứng audit. ESTIMATED là suy ra từ đầu vào đã nêu. Trường thiếu giá trị trả UNKNOWN, tách khỏi ba mức chứng cứ.

| Bảng | Cột nghiệp vụ | Khóa, CHECK và truy cập |
|---|---|---|
| users S | username str, password_hash str?, name str, phone str?, status ACTIVE/LOCKED/RESET_REQUIRED, auth_version int | U(lower(username)) kể cả đã xóa, hash bắt buộc khi ACTIVE, I(status,created_at) |
| user_roles | user_id → users, role TENANT/LANDLORD/ADMIN, granted_by → users?, granted_at time | U(user_id,role), I(role,user_id). Thu hồi xóa grant và ghi audit |
| sessions | user_id → users, family_id uuid, token_digest str, expires_at time, revoked_at time?, replaced_by → sessions? | U(token_digest), I(family_id), expiry > created_at |
| landlord_profiles S | user_id → users, display_name str, contact_cipher bytea, consent_at time?, status PENDING/VERIFIED/REJECTED/SUSPENDED, reason str?, reviewer → users?, reviewed_at time? | U(user_id), I(status,created_at), reviewer khác user, VERIFIED cần reviewer, thời điểm và consent |
| properties S | landlord_id → landlord_profiles, name str, address_cipher bytea, public_area str, public_point geo?, proof | I(landlord_id,created_at), GiST(public_point), điểm công khai đã giảm độ chính xác |
| rooms S | property_id → properties, code str, area numeric(8,2), availability str, available_from date?, last_confirmed_at time? | DU(property_id,lower(code)), area > 0, I(property_id,availability), I(area) |
| amenities S | code str, label str, active boolean | U(code), I(active,label), mã ổn định gồm AC, PRIVATE_WC, NO_LIVE_IN_OWNER |
| room_amenities | room_id → rooms, amenity_id → amenities, present boolean, proof | U(room_id,amenity_id), I(amenity_id,present,room_id). Thiếu hàng là chưa biết |
| listings S | room_id → rooms, title str, description str, rent money, deposit money?, fees_complete boolean, state str, submitted_at time?, published_at time?, expires_at time?, reviewer → users?, reason str?, proof | rent > 0, expiry > published_at khi cùng có, điều kiện duy nhất bên dưới. I(state,published_at DESC,id), I(state,rent,id), I(room_id,created_at) |
| listing_fees | listing_id → listings, kind ELECTRICITY/WATER/INTERNET/PARKING/OTHER, label str, unit KWH/M3/PERSON/VEHICLE/ROOM/ONCE, amount money?, mandatory boolean, proof | U(listing_id,kind,label), DUY NHẤT mỗi kind chuẩn trên tin qua partial unique trừ OTHER. KWH chỉ điện, M3 chỉ nước. amount NULL là chưa báo, 0 là miễn phí |
| media S | listing_id → listings, object_key str, mime str, bytes bigint, position smallint, alt str, status PENDING/READY/REJECTED | U(object_key), DU(listing_id,position), bytes > 0, position ≥ 0, I(status,created_at) |
| universities S | code str, name str, aliases text[], active boolean, proof | U(code), I(lower(name)), GIN(aliases) cho alias chuẩn hóa |
| campuses S | university_id → universities, code str, name str, aliases text[], address str, point geo, active boolean, proof | DU(university_id,code), GiST(point), GIN(aliases), I(university_id,active) |
| favorites | tenant_id → users, listing_id → listings | U(tenant_id,listing_id), I(tenant_id,created_at DESC), bỏ lưu xóa liên kết |
| viewing_appointments | tenant_id → users, listing_id → listings, room_id → rooms, starts_at time, ends_at time, status str, note str?, reason str?, consent_at time | FK kép (listing_id,room_id) → listings(id,room_id) có U tương ứng. ends_at > starts_at, I(tenant_id,starts_at), exclusion bên dưới |
| rental_requests | tenant_id → users, listing_id → listings, move_in date, message str?, status str, consent_at time | U(tenant_id,listing_id) khi PENDING, I(listing_id,status,created_at) |
| reports | reporter_id → users, listing_id → listings, category PRICE/FRAUD/UNAVAILABLE/OTHER, details str, status OPEN/IN_REVIEW/RESOLVED/DISMISSED, handler → users?, resolution str?, listing_version int | U(reporter_id,listing_id) khi mở, I(status,created_at), đóng phải có người và lý do |
| audit_logs | actor_id → users?, action str, entity_type str, entity_id uuid, trace_id uuid, diff doc, reason str? | I(entity_type,entity_id,created_at), I(actor_id,created_at), append-only. Target đa hình là tham chiếu lịch sử có chủ ý |
| idempotency_keys | actor_id → users, operation str, key str, request_digest str, result_id uuid?, expires_at time | U(actor_id,operation,key), I(expires_at), result tham chiếu theo operation |
| listing_events P1 | listing_id → listings, kind VIEW/SAVE/REQUEST/CONFIRM, event_key str, occurred_at time | U(event_key), I(listing_id,occurred_at,kind). Khử trùng trước ghi |
| ai_conversations S P1 | user_id → users, intent doc, expires_at time | I(user_id,updated_at), I(expires_at), intent không lưu GPS |
| ai_turns P1 | conversation_id → ai_conversations, seq int, redacted_text str?, intent_delta doc, evidence doc, usage doc, outcome str | U(conversation_id,seq), seq > 0. Evidence chứa ID, version, thời điểm, mã lý do, không chứa liên hệ |
| search_preferences S P2 | user_id → users, name str, criteria doc, enabled boolean, channel IN_APP, consent_at time?, last_run_at time? | DU(user_id,lower(name)), I(enabled,last_run_at), bật cần consent, chỉ điểm công khai hoặc vùng làm tròn do người dùng chọn |
| notifications P2 | preference_id → search_preferences, listing_id → listings, listing_version int, read_at time?, sent_at time? | U(preference_id,listing_id,listing_version), I(preference_id,created_at) |
| outbox P2 | topic str, aggregate_id uuid, dedup_key str, payload doc, attempts int, next_at time, done_at time? | U(dedup_key), attempts ≥ 0, I(next_at) khi chưa xong. ID đa hình chỉ cho handler allowlist |
| reviews S P3 | author_id → users, listing_id → listings, appointment_id → viewing_appointments, rating smallint, body str, status PENDING/PUBLISHED/HIDDEN | U(appointment_id), rating 1..5, I(listing_id,status). Kiểm tra author/listing khớp lịch trong transaction nếu chấp nhận bằng chứng lịch |
| legacy_links khi nhập | source_table str, source_key str, target_kind str, target_id uuid, batch_id uuid, checksum str | U(source_table,source_key,target_kind), I(batch_id). Đối soát target đa hình theo batch |

**Quy tắc xuyên bảng.** Mỗi giá trị tiền VND truyền dưới dạng chuỗi chữ số thập phân, tính bằng Decimal, làm tròn một lần ở kết quả cuối theo chính sách được duyệt. Deposit là khoản đầu vào một lần. Một tin phải khai báo từng loại phí chuẩn, gồm cả khoản miễn phí hoặc chưa biết, và xác nhận danh mục phí khác đã đủ hay chưa. Giá thuê và cọc dùng proof cấp Listing. Phí có proof riêng. Nếu xác minh không cùng mức, giữ mức thấp hơn hoặc tách proof từng field trước pilot. Không dùng badge xác minh chủ để nâng proof của giá. Chỉ xác nhận đã xem xét nội dung khi duyệt tin.

### Vòng đời và kiểm soát cạnh tranh

| Đối tượng | Chuyển trạng thái | Ràng buộc |
|---|---|---|
| Room | UNAVAILABLE ↔ AVAILABLE, AVAILABLE → OCCUPIED hoặc MAINTENANCE, hai trạng thái sau → UNAVAILABLE/AVAILABLE | Chỉ chủ, xác nhận last_confirmed_at. available_from tương lai chưa nhận lịch trong phương án MVP |
| Listing | DRAFT → PENDING → PUBLISHED hoặc REJECTED. REJECTED → DRAFT. PUBLISHED → PAUSED, HIDDEN, EXPIRED hoặc CLOSED. PAUSED/EXPIRED → PENDING. HIDDEN → DRAFT qua xử lý vi phạm. CLOSED kết thúc | Chủ sửa bản nháp, gửi, tạm dừng, đóng. Admin duyệt, từ chối, ẩn, cho sửa. Hệ thống hết hạn. Đăng lại sau CLOSED dùng id mới |
| Profile | PENDING → VERIFIED/REJECTED, REJECTED → PENDING, VERIFIED → SUSPENDED → PENDING | Duyệt và grant cùng transaction. Đình chỉ gỡ role, thu hồi phiên, ẩn tin. Mở lại cần duyệt tin |
| Report | OPEN → IN_REVIEW → RESOLVED/DISMISSED | Ghi nhận quyết định, lý do và tác động ẩn tin trong một transaction |

- Unique partial trên listings(room_id) với deleted_at rỗng và state trong DRAFT, PENDING, PUBLISHED, PAUSED, REJECTED, HIDDEN, EXPIRED. Khi tạo tin thay thế phải đóng tin cũ. Exclusion GiST trên room_id bằng nhau và tstzrange(starts_at,ends_at,'[)') giao nhau cho CONFIRMED, dùng btree_gist. Hai lịch liền kề hợp lệ. Thêm unique partial theo tenant, listing, starts_at cho lịch còn mở.
- **PublicEligible(now)** yêu cầu toàn bộ chuỗi user ACTIVE, grant LANDLORD, profile VERIFIED, property/room/listing chưa soft delete, room AVAILABLE và đến ngày, tin PUBLISHED còn hạn, điểm công khai hợp lệ, ít nhất một ảnh READY. Áp dụng tại search, detail, map, contact, alert, tool và ngay lúc ghi engagement. Tái kiểm tra khi click thẻ cũ. Favorites riêng trả tombstone chỉ có id và trạng thái.
- Đề xuất tin có hạn 30 ngày, nhắc xác nhận trước 3 ngày. Hết hạn loại ngay bằng predicate ngay cả khi job trễ. Khi sửa tài sản tác động tin đang đăng, lock theo thứ tự profile → property → room → listing → lịch, trả tin về DRAFT, reset proof liên quan và ghi lý do. Đổi trạng thái phòng khỏi AVAILABLE đóng tin, hủy lịch tương lai và từ chối yêu cầu đang mở. Tạm dừng tự nguyện chặn yêu cầu mới, giữ lịch đã xác nhận nếu phòng vẫn an toàn. Khi khóa/ẩn vì vi phạm, ngừng chia sẻ liên hệ và hủy lịch mở. Chốt chính sách với vận hành trước launch.
- Soft delete S chặn truy vấn mặc định, đánh dấu theo aggregate, yêu cầu đóng tin và giải quyết lịch trước khi archive. Chỉ phục hồi qua quy trình kiểm tra FK, quyền và unique. Lịch, yêu cầu, report giữ trạng thái kết thúc, hết thời hạn thì ẩn danh hoặc purge theo chính sách. Đề xuất dọn upload dở sau 24h, idempotency sau 24h, hội thoại sau 30 ngày không hoạt động, audit sau 12 tháng trừ hold. Xóa liên kết và blob theo job có retry, backup theo vòng đời riêng. Chờ chốt retention cho dữ liệu liên hệ, tranh chấp và tài chính.
- Cách ly chủ theo join room → property → landlord_profiles.user_id trong truy vấn đọc/ghi và nested FK. Index FK giúp kiểm tra phạm vi. Dùng một DB, một schema. RLS là lớp phòng thủ bổ sung khi kiểm thử được request context trong connection pool. MVP dùng policy service và scoped repository bắt buộc, có test tự động cho từng loại tài nguyên.

### Prisma, PostGIS và pgvector

Prisma ORM 8 có extension PostGIS cho **geometry**. Cần phân biệt với **geography(Point,4326)** dùng tại đây. Tài liệu v6 mô tả luồng Unsupported và raw SQL. Ghim một họ phiên bản đồng bộ CLI, client, adapter sau spike, không giả định API v6 và v8 giống nhau. Chọn đường SQL tham số hóa cho geography nếu client không ánh xạ đầy đủ. [Prisma PostGIS](https://www.prisma.io/docs/orm/extensions/postgis) · [Prisma v6 SafeQL](https://www.prisma.io/docs/orm/v6/prisma-client/using-raw-sql/safeql)

| Migration SQL dự kiến, chỉ là đặc tả | Điều kiện kiểm chứng |
|---|---|
| 001 kiểm tra quyền và khả năng cài postgis, btree_gist. 002 tạo schema, FK, CHECK và unique. 003 thêm geography, GiST, exclusion, partial indexes | Database mới, shadow và CI cùng extension. Runtime role chỉ CRUD cần thiết. Kiểm tra catalog sau migrate, phát hiện drift trước deploy |
| Với client hỗ trợ Unsupported, khai báo type tương ứng hoặc cô lập cột qua SQL repository. Trả ST_X/ST_Y sau cast geometry hoặc scalar distance, tránh trả kiểu extension chưa decode. Ghi tọa độ bằng bind params trong cùng transaction với Prisma | Test create/read/update/rollback, introspect lại, so schema diff tránh mất index/constraint. Với phiên bản thiếu create cho required Unsupported, ghi toàn bộ hàng bằng parameterized SQL |
| P2 tùy chọn bật extension **vector**, bảng listing_embeddings gồm listing_id FK, model text, content_version int, embedding vector(d), PK(listing_id,model,content_version). Chốt d theo model, giới hạn một dimension cho mỗi bảng. Tạo HNSW cosine khi đo được lợi ích | Cả hai extension phải có binary tương thích PostgreSQL đích. Test cài song song, restore và lọc public sau retrieval. Đo recall so exact scan khi có filter. Nếu thiếu vector giữ ranking thường. [pgvector](https://github.com/pgvector/pgvector) |

Mục 13 mô tả query plan và bind variables. Không có SQL được thực thi để tạo schema. Khả năng tương thích mới được kiểm tra qua tài liệu, cần test ma trận PostgreSQL × image PostGIS × Prisma × provider tại phase F1.

## 7. Mermaid ERD (ERD bằng Mermaid)

Các cạnh chỉ FK chính. Bảng ở mục 6 là nguồn đầy đủ cho cột, khóa kép, reviewer và quan hệ audit.

~~~mermaid
erDiagram
    USERS ||--o{ USER_ROLES : holds
    USERS ||--o{ SESSIONS : starts
    USERS ||--o| LANDLORD_PROFILES : applies
    LANDLORD_PROFILES ||--o{ PROPERTIES : owns
    PROPERTIES ||--o{ ROOMS : contains
    ROOMS ||--o{ LISTINGS : advertises
    ROOMS ||--o{ ROOM_AMENITIES : has
    AMENITIES ||--o{ ROOM_AMENITIES : classifies
    LISTINGS ||--o{ LISTING_FEES : specifies
    LISTINGS ||--o{ MEDIA : shows
    UNIVERSITIES ||--o{ CAMPUSES : operates
    USERS ||--o{ FAVORITES : saves
    LISTINGS ||--o{ FAVORITES : saved
    USERS ||--o{ VIEWING_APPOINTMENTS : proposes
    ROOMS ||--o{ VIEWING_APPOINTMENTS : schedules
    LISTINGS ||--o{ VIEWING_APPOINTMENTS : receives
    USERS ||--o{ RENTAL_REQUESTS : sends
    LISTINGS ||--o{ RENTAL_REQUESTS : attracts
    USERS ||--o{ REPORTS : files
    LISTINGS ||--o{ REPORTS : flagged
    VIEWING_APPOINTMENTS ||--o| REVIEWS : supports
    LISTINGS ||--o{ REVIEWS : receives
    USERS ||--o{ REVIEWS : authors
    USERS ||--o{ SEARCH_PREFERENCES : configures
    SEARCH_PREFERENCES ||--o{ NOTIFICATIONS : triggers
    LISTINGS ||--o{ NOTIFICATIONS : matches
    USERS ||--o{ AI_CONVERSATIONS : owns
    AI_CONVERSATIONS ||--o{ AI_TURNS : stores
    USERS o|--o{ AUDIT_LOGS : acts
    USERS ||--o{ IDEMPOTENCY_KEYS : retries
    LISTINGS ||--o{ LISTING_EVENTS : generates
~~~

Campus và Property được ghép động theo khoảng cách. Một khu có thể gần nhiều trường. Outbox, legacy_links và embedding tùy chọn có vòng đời kỹ thuật riêng.

## 8. Backend Architecture

### NestJS Modular Monolith

Cấu trúc dự kiến là api/src/main.ts, app.module.ts, modules/<feature>/{http,application,domain,infrastructure}, common/{auth,errors,observability}, prisma/{schema,migrations,sql} dưới api và api/test. Chỉ tách file khi có nghiệp vụ thực tế. Controller parse DTO → guard → service/use case → policy + repository → response mapper. Nest guard xác thực chạy trước handler, validation pipe kiểm tra tham số trước khi service thực thi.

| Module | Controller và service | Repository và phụ thuộc |
|---|---|---|
| Identity | AuthController, MeController, SessionService, UserService | UserRepository, SessionRepository, grant policy |
| Landlords | ProfileController, VerificationService | ProfileRepository, cấp quyền qua Identity |
| Inventory | PropertyController, RoomController, AvailabilityService | InventoryRepository, gọi Publishing để thu hồi tin |
| Publishing | ListingController, MediaController, ModerationService | ListingRepository, ObjectStorePort, đọc Inventory qua query port |
| Places | CampusController, LocationController, PlaceResolver | CampusRepository, GeocoderPort, RoutingPort |
| Discovery | SearchController, SearchService, CostService, RankService | SpatialRepository chỉ đọc public projection |
| Engagement | FavoriteController, AppointmentController, RequestController, ContactService | InteractionRepository, PublicEligible và owner policy |
| Operations | ReportController, AdminController, AuditService, QualityService | ReportRepository, AuditRepository, đọc thống kê giới hạn và gọi command của module sở hữu |
| Assistant P1 và Alerts P2 | ConversationController, Orchestrator, SavedSearchController, AlertRunner | ConversationRepository, PreferenceRepository, gọi Discovery qua DTO, provider qua port |

Chỉ module sở hữu bảng thực hiện ghi. Command liên module phức tạp dùng một application service cấp use case truyền transaction client xuống các port. Tránh phụ thuộc hai chiều bằng tách read projection và điều phối command tại app layer. Không giữ DB lock khi gọi storage hoặc provider.

### Hợp đồng vận hành

- Nest ValidationPipe whitelist, forbidNonWhitelisted, kiểm type và limit mảng, body, URL, enum, timezone, tiền và range. Swagger sinh OpenAPI từ DTO có ví dụ đã khử định danh, khai báo security scheme, union và error envelope. Kiểm contract frontend qua client sinh theo schema. Server luôn xác thực lại Zod phía web.
- AuthGuard dựng principal từ session, RoleGuard kiểm capability, policy kiểm resource trong DB. Transaction cho grant, moderate, xác nhận lịch, chuyển availability và audit. So version khi ghi, trả 409 khi mất cập nhật. Retry giới hạn cho serialization/deadlock với idempotency. Unique/exclusion là chốt cuối. Read projection select field cụ thể, tránh N+1.
- Exception filter chuyển domain error và lỗi FK/unique sang mã ổn định mục 9. Log JSON gồm traceId, route template, duration, status, actor giả danh và mã lỗi. Không ghi body, query chứa GPS, cookie hay PII. Dashboard tách latency DB, provider, tỷ lệ 429, queue lag và số tin bị gỡ.
- Rate limit đề xuất tại gateway và Nest theo IP và actor. Login 5 lần sai/15 phút theo IP + định danh đã chuẩn hóa, search 60/phút, contact 10/giờ, TroAI 10/phút và ngân sách ngày. Trả Retry-After. Khi nhân bản app dùng bộ đếm chung tại gateway hoặc Redis. Cần đo NAT ký túc xá.
- Jest cho transition, chi phí, policy, scoring. Integration dùng PostgreSQL có PostGIS thật cho ownership, exclusion, spatial, refresh race. Supertest cho REST và OpenAPI, Playwright cho hành trình đa role. Fixtures cô lập theo test, production chỉ đọc dữ liệu nghiệp vụ đã kiểm duyệt.

## 9. API Contract

### Quy ước bắt buộc cho mọi dòng

Prefix **/api/v1**, HTTPS JSON UTF-8. Tên field camelCase, id và tham số đường dẫn là UUID, thời gian ISO 8601 có offset, ngày YYYY-MM-DD, VND theo mục 6. Trong schema dưới đây **!** ngầm định bắt buộc, **?** tùy chọn, **null** trả về khi chưa biết, **[T]** là mảng. Mỗi output dưới đây nằm trong data và có meta.requestId. GET, PUT, PATCH và action trả 200, POST tạo resource trả 201, DELETE trả 204. POST tìm kiếm, tính toán, session và ký upload trả 200. PUT tạo hoặc thay thế trả 200. Các endpoint sau P0 ghi rõ phase.

| Ký hiệu | Auth và permission |
|---|---|
| P | Public, chỉ public projection. Nếu gửi cookie sai vẫn không có quyền riêng |
| R | Refresh cookie hợp lệ và bảo vệ CSRF |
| U | Access hợp lệ, user active, chỉ đối tượng của mình. Hai bên chỉ đọc lịch/yêu cầu được tham gia |
| T | U + TENANT, cấm tương tác thuê với tin tự sở hữu |
| L | U + LANDLORD + profile VERIFIED. Tất cả ID trên path và nested phải thuộc chủ hiện tại |
| A | U + ADMIN, audit quyết định và cấm tự duyệt. Chỉ truy cập tác vụ quản trị định nghĩa sẵn |

**Error contract** là {error:{code:string,message:string,fields?:Record<string,string>,requestId:uuid,retryable:boolean}}. Mọi dòng kế thừa 400 INVALID_INPUT cho DTO/path/cursor, 413 TOO_LARGE, 429 RATE_LIMITED, 500 INTERNAL và 503 UNAVAILABLE khi dependency bắt buộc lỗi. R/U/T/L/A có 401 SESSION_INVALID, 403 FORBIDDEN cho thiếu capability, 403 CSRF_INVALID khi ghi bằng cookie. P ghi cũng kiểm Origin và CSRF cho browser. Với mọi ID không tồn tại, bị ẩn hoặc ngoài scope trả 404 NOT_FOUND. Thay đổi tài nguyên có version cần If-Match số version hiện tại, thiếu trả 428 VERSION_REQUIRED, sai trả 409 STALE_VERSION. Ngoại lệ là upsert favorite, logout, telemetry, đổi password và tạo mới. Ghi lồng nhau dùng version cha và trả version mới qua ETag. POST tạo tương tác, upload, turn, thao tác quyết định dùng Idempotency-Key UUID theo actor + operation + hash nội dung, khác body trả 409 KEY_REUSED, retry giống trả kết quả cùng ID sau kiểm quyền lại. Trường hợp retry kiểm key trước version. Dùng tiếp các mã riêng theo dòng.

**Pagination.** Q gồm limit? int 1..50 mặc định 20 và cursor? str opaque đã ký, gắn filter hash, scope, sort key cuối và id, rankingVersion, asOf, TTL đề xuất 10 phút. Page[X] gồm items [X], nextCursor str|null, asOf time. Admin và owner list nhận thêm status? theo bảng, from? và to? theo UTC với from < to nếu liên quan thời gian. Mặc định createdAt giảm dần rồi id, lịch theo startsAt. Cursor sai điều kiện trả 400 CURSOR_INVALID, hết hạn 410 CURSOR_EXPIRED. Luôn kiểm PublicEligible ở thời điểm đọc, refresh khi version đổi. Không cam kết snapshot xuyên trang khi inventory thay đổi.

### Từ điển DTO

Dùng tên bảng ở mục 6 làm schema kiểu cơ sở cho các field cùng tên. **Row(X)** là cột nghiệp vụ của bảng X theo camelCase, kèm id, createdAt, updatedAt, version nếu có, bỏ deletedBy, deletedAt, cipher, digest, passwordHash, objectKey, FKs nội bộ không thuộc projection và reviewer cá nhân. **Patch(X)** chỉ nhận tập con không rỗng của DTO ghi X, field nullable cho phép xóa bằng null. Backend từ chối field ngoài schema. String ngắn 1–120, mô tả 1–4000, note/message/reason ≤ 500, phone chuẩn E.164. Error 422 RULE nếu vi phạm ràng buộc nghiệp vụ chưa có mã riêng.

| Schema | Field và kiểu |
|---|---|
| Account, Me, Session | Account = {id,username,name,status,roles:[Role],version}. Me = Account + {phone:str hoặc null,profileStatus:ProfileState hoặc null}. Session = {user:Me,accessExpiresAt:time} + Set-Cookie, không trả token trong JSON |
| Apply, Profile | Apply = {displayName:str,contact:phone,consent:true}. Profile = {id,displayName,status,reason:str hoặc null,reviewedAt:time hoặc null,version,createdAt}. Admin thêm userId và username khi xét |
| PropertyIn, Property | {name:str,address:str,publicArea:str,publicPoint:Point hoặc null}. Property = Row(properties) + address đã giải mã riêng cho chủ. Point = {lon:number,lat:number} |
| RoomIn, Room | {code:str,area:decimal dương,availability:RoomState,availableFrom?:date,amenities:[{code:str,present:bool}]}. Room = Row(rooms) + amenities kèm proof. PropertyId lấy từ path |
| Fee, ListingIn, Listing | Fee = {kind,label,unit,amount:money hoặc null,mandatory:bool}. ListingIn = {title,description,rent,deposit:money hoặc null,feesComplete:bool,fees:[Fee]}. Listing = Row(listings) + fees kèm proof, media:[Asset], room:Room. Public không thấy mã phòng nội bộ |
| Upload, Asset | Upload = {mime:JPEG/PNG/WebP theo MIME chuẩn,bytes:int 1..10485760,position:int 0..19,alt:str}. Asset = {id,position,alt,status,url:str hoặc null,version}. URL chỉ khi có quyền đọc |
| SchoolIn, CampusIn | SchoolIn = {code,name,aliases:[str],active:bool,source:str}. CampusIn = SchoolIn + {address:str,point:Point}. School và Campus = Row tương ứng. Campus thêm universityName. Option = {id,name,address,point,source,evidence} |
| Origin, Filter | Origin = đúng một trong {campusId:id}, {point:Point}, {locationRef:str}. Filter = {rentMin?:money,rentMax?:money,areaMin?:decimal,areaMax?:decimal,must?:[code],prefer?:[code],verifiedOnly?:bool,origin?:Origin,radiusM?:int,bbox?:[west,south,east,north],totalMax?:money,usage?:Usage,sort?:RELEVANCE/RENT_ASC/NEAREST/NEWEST}. Mục 13–15 quy định điều kiện kết hợp |
| Card, Detail | Card = {id,version,title,rent,area,publicArea,publicPoint,coverUrl,amenities:[code],availability,publishedAt,expiresAt,landlordVerified:bool,evidence,distanceM:number hoặc null,cost:Cost hoặc null,reasons:[str]}. Detail = Card + {description,deposit,feesComplete,fees:[Fee + proof],photos:[{url,alt}],displayName,availableFrom,lastConfirmedAt,amenityFacts:[{code,present,proof}],checkedAt} |
| Usage, Cost, Compare | Usage = {people?:int 1..20,vehicles?:int 0..20,kwh?:qty,m3?:qty,selectedFeeIds?:[id]}. Cost = {rent,lines:[{label,rate:money hoặc null,unit,quantity:qty hoặc null,subtotal:money hoặc null,proof}],knownMonthly:money,totalMonthly:money hoặc null,deposit:money hoặc null,oneTimeKnown:money,missing:[str],assumptions:[str],asOf:time}. Compare = {items:[{id,detail:Detail hoặc null,cost:Cost hoặc null,status:AVAILABLE/UNAVAILABLE}]} |
| Visit, Request, Decision | Visit = Row(viewing_appointments), Request = Row(rental_requests), cả hai thêm listingTitle, phía chủ chỉ thêm tên và liên hệ khi được phép. Decision = {action:enum theo hàng,reason?:str}, bắt buộc reason khi từ chối, hủy, khóa, ẩn hoặc kết thúc report |
| Report, Quality, Stats, Audit | Report = Row(reports), phía người báo bỏ handler, reporterId và ghi chú nội bộ. Quality = {kind:str,id:id,issue:str,severity:HIGH/MEDIUM/LOW,detectedAt:time}. Stats = {from:time,to:time,counts:Record<string,int>}, giới hạn key theo endpoint. Audit = Row(audit_logs) với diff đã khử thông tin riêng |
| Period, SearchResult | Period = {from:time,to:time} tối đa 90 ngày. SearchResult = Page[Card] + {applied:Filter đã bỏ vị trí riêng,rankingVersion:str,warnings:[str],partial:bool}. Receipt = {id,status:str,version:int} |

**Ràng buộc chi tiết cho OpenAPI.** PATCH chỉ nhận field có quyền cập nhật theo DTO ghi. Nếu gửi cả mảng thì thay toàn bộ trong một transaction. Mutation đổi nội dung đã công khai trả trạng thái chờ duyệt lại của phiên bản mới. Không cho client gửi bằng chứng, thời điểm xác nhận hay audit field. Mọi output private mutable có version hoặc ETag tương ứng, cả khi DTO viết tắt. Với GET chi tiết chưa có ETag trong client, lấy lại trước khi ghi. Mỗi action chỉ có một giá trị thuộc enum được liệt kê ở hàng đó.

| Điểm cần thống nhất giữa DTO và DB | Quy tắc đề xuất |
|---|---|
| Lịch và yêu cầu | CHECK status theo BR4. Cấm confirm sau startsAt. Lịch chồng theo khoảng nửa mở trả 409 kể cả hai chủ thao tác đồng thời qua hai tab. Ngày nhận và lịch dùng múi giờ khu trọ, mặc định Asia/Ho_Chi_Minh |
| Proof và giá | Proof = {evidence,source,checkedAt:time hoặc null}. Backend ghi nguồn và actor trong audit. Giá/phí do chủ thay đổi là UNVERIFIED đến khi admin đối chiếu. Để xác minh độc lập, thêm tùy chọn facts?:[{field,source}] vào quyết định duyệt tin. Field thuộc allowlist RENT, AREA, POINT, FEE kèm feeId hoặc AMENITY kèm code. Chỉ đánh dấu VERIFIED khi actor được cấp capability, lưu bằng chứng và phiên bản. Thiếu căn cứ vẫn hiển thị đúng nhãn |
| Cá nhân và liên hệ | phone ở DTO là chuỗi, cột users.phone đề xuất đổi sang bytea trước khi lưu dữ liệu thật nếu dùng mã hóa cấp field. Cần phone và consent khi hẹn hoặc gửi yêu cầu. Trả 422 PHONE_REQUIRED nếu thiếu. Truy cập số chỉ qua projection có quyền và còn consent |
| Giá trị null và ID con | Field nullable trong input thay thế toàn phần gửi null khi chưa biết. Máy chủ sinh id từng Fee, trả id trong Detail và Listing để tham chiếu selectedFeeIds. Khi compare nhiều phòng, chọn fee theo từng listingId qua usageByListing?:Record<id,Usage>, cho phép usage chung không chứa ID phí của phòng khác |
| Trạng thái còn mở | Cho phép chủ đóng tin bị từ chối, đã hết hạn hoặc đã ẩn, vẫn giữ quyết định moderation trong audit. Xóa một ảnh READY hay sửa phí buộc tăng version của tin. Khi đồng thời có thay đổi ở property và quyết định duyệt, từ chối duyệt bản cũ |
| Cấp quyền lần đầu | Đề xuất cấp ADMIN ngoài web thông qua tài khoản vận hành được xác nhận. Tạo lần đầu profile qua PUT không đòi version trước, submit lại yêu cầu If-Match. Với role TENANT đã có, giữ lịch sử của chính user khi được cấp thêm quyền |
| Phạm vi xác minh | VERIFIED chủ do admin xét hồ sơ. Quyết định APPROVE xét tính đủ và điều kiện công khai. Khi đổi dữ kiện đã verified, xóa dấu xác minh liên quan. Trường và campus lưu proof theo nguồn được admin xác nhận |

### Identity và phiên

| Method và path | Quyền | Request | Response | Lỗi riêng và quy tắc |
|---|---|---|---|---|
| GET /auth/csrf | P | ∅ | {csrfToken:str} + cookie ràng buộc | 503 UNAVAILABLE, no-store, ràng buộc pre-session |
| POST /auth/register | P | {username:str 3..40,password:str 12..128,name,phone?:phone} | Me | 409 USERNAME_TAKEN, luôn TENANT, từ chối role |
| POST /auth/login | P | {username,password} | Session | 401 INVALID_CREDENTIALS chung, 403 LOCKED sau xác thực, 403 RESET_REQUIRED |
| POST /auth/refresh | R | ∅ | Session | 401 REFRESH_REUSED, rotate atomic, thu hồi family khi replay |
| POST /auth/logout | R | ∅ | {ended:true} | 401 SESSION_INVALID vẫn xóa cookie, revoke session |
| GET /me | U | ∅ | Me | 401 SESSION_INVALID, đọc user và grants hiện hành |
| PATCH /me | U | Patch({name,phone}) | Me | 409 STALE_VERSION, chặn thay đổi role và status |
| PUT /me/password | U | {currentPassword,newPassword như register} | {reauth:true} | 403 WRONG_PASSWORD, thu hồi mọi phiên |
| GET /me/landlord | U | ∅ | Profile | 404 NOT_FOUND khi chưa nộp |
| PUT /me/landlord | U | Apply | Profile | 409 PROFILE_STATE, lần đầu hoặc nộp lại sau từ chối/đình chỉ tạo PENDING. Thay liên hệ đã xác minh phải tạm ngưng công khai và duyệt lại |

### Discovery và tương tác

| Method và path | Quyền | Request | Response | Lỗi riêng và quy tắc |
|---|---|---|---|---|
| GET /amenities | P | Q | Page[{code,label}] | 400 CURSOR_INVALID, chỉ active |
| GET /universities | P | Q + q?:str | Page[School] | 400 INVALID_INPUT, chỉ active đã kiểm chứng |
| GET /campuses | P | Q + {universityId?:id,q?:str} | Page[Campus] | 422 LOCATION_REQUIRED nếu cả hai rỗng. Trả đủ lựa chọn theo trang |
| POST /locations/resolve | P | {text:str} hoặc {point:Point} | {options:[{locationRef,label,point,source,expiresAt}]} | 503 GEOCODER_DOWN, mơ hồ trả nhiều lựa chọn, reverse khi gửi point |
| POST /listings/search | P | Filter + Q | SearchResult | 422 BAD_RADIUS, ORIGIN_REQUIRED hoặc BAD_RANGE, 410 LOCATION_EXPIRED, tập rỗng trả 200 |
| POST /listings/map | P | Filter + {bbox bắt buộc,zoom:int 0..22} | {features:[{point,count:int,listingId?:id,expandZoom?:int}],asOf,partial:bool} | 422 BOUNDS_TOO_LARGE. Cluster không chứa id từng phòng, cùng predicate search |
| GET /listings/{id} | P | ∅ | Detail | 404 NOT_FOUND khi mất eligibility, loại PII |
| POST /listings/{id}/cost | P | Usage | Cost | 422 BAD_USAGE, tính từ version hiện tại, không nhận đơn giá |
| POST /compare | P | {ids:[id] 2..4 khác nhau,usage?:Usage,origin?:Origin} | Compare | 422 COMPARE_LIMIT, tin đã ẩn trả UNAVAILABLE không tiết lộ chi tiết |
| GET /me/favorites | T | Q | Page[{id,card:Card hoặc null}] | 400 CURSOR_INVALID, trả tombstone nếu hết phòng |
| PUT /me/favorites/{id} | T | ∅, id tin | {saved:true} | 409 SELF_LISTING, upsert theo cặp |
| DELETE /me/favorites/{id} | T | ∅, id tin | 204 | 404 nếu ID sai phạm vi tài nguyên riêng. Xóa theo tenant và listing, bỏ lặp vẫn 204 |
| POST /listings/{id}/contact | T | {purpose:ASK/VIEW/RENT} | {displayName,phone} | 409 CONTACT_DISABLED, yêu cầu consent chủ, rate limit và audit, no-store |
| POST /listings/{id}/appointments | T | {startsAt:time,endsAt:time,note?:str,consent:true} | Visit | 409 SLOT_TAKEN, 422 INVALID_TIME, thời gian tương lai, tenant có phone |
| GET /me/appointments | T | Q + status? | Page[Visit] | 400 INVALID_INPUT, chỉ người tạo |
| PATCH /me/appointments/{id} | T | Decision(CANCEL) | Visit | 409 VISIT_STATE, chỉ lịch của mình trước giờ bắt đầu |
| POST /listings/{id}/requests | T | {moveIn:date,message?:str,consent:true} | Request | 409 REQUEST_OPEN, 422 INVALID_MOVE_IN, kiểm phone và ngày vào |
| GET /me/requests | T | Q + status? | Page[Request] | 400 INVALID_INPUT, chỉ người gửi |
| PATCH /me/requests/{id} | T | Decision(WITHDRAW) | Request | 409 REQUEST_STATE, chỉ PENDING |
| POST /listings/{id}/reports | U | {category,details,listingVersion:int} | Receipt | 409 REPORT_OPEN hoặc STALE_VERSION, lưu version và audit |
| GET /me/reports | U | Q | Page[Report] | 400 CURSOR_INVALID, chỉ người báo |

### Không gian chủ trọ

Mọi path trong bảng cộng tiền tố **/owner**. Property, Room, Listing là projection riêng. DELETE tài sản là archive theo mục 6.

| Method và path | Quyền | Request | Response | Lỗi riêng và quy tắc |
|---|---|---|---|---|
| POST /properties | L | PropertyIn | Property | 422 BAD_POINT, cho lưu nháp thiếu tọa độ |
| GET /properties | L | Q | Page[Property] | 400 CURSOR_INVALID, scope chủ |
| GET /properties/{id} | L | ∅ | Property | 404 NOT_FOUND, kiểm chủ trước đọc địa chỉ |
| PATCH /properties/{id} | L | Patch(PropertyIn) | Property | 409 ACTIVE_VISITS nếu đổi vị trí khi có lịch, duyệt lại các tin bị ảnh hưởng |
| DELETE /properties/{id} | L | ∅ | 204 | 409 HAS_ROOMS, cần archive phòng trước |
| POST /properties/{id}/rooms | L | RoomIn | Room | 409 ROOM_CODE_TAKEN, 422 UNKNOWN_AMENITY, tạo và ghi tiện ích cùng transaction |
| GET /properties/{id}/rooms | L | Q + availability? | Page[Room] | 404 NOT_FOUND nếu khu ngoài quyền |
| GET /rooms/{id} | L | ∅ | Room | 404 NOT_FOUND, có cả tiện ích khai báo thiếu hoặc không có |
| PATCH /rooms/{id} | L | Patch(RoomIn) | Room | 409 ROOM_CODE_TAKEN, BR2 và BR4, thay cả tập tiện ích nếu có |
| DELETE /rooms/{id} | L | ∅ | 204 | 409 HAS_OPEN_LISTING hoặc ACTIVE_VISITS |
| POST /rooms/{id}/listings | L | ListingIn | Listing | 409 LISTING_EXISTS, tạo DRAFT, ghi phí atomic |
| GET /listings | L | Q + {roomId?:id,propertyId?:id,state?:ListingState} | Page[Listing] | 400 INVALID_INPUT, kiểm scope cả filter |
| GET /listings/{id} | L | ∅ | Listing | 404 NOT_FOUND, cho xem reason đã lọc |
| PATCH /listings/{id} | L | Patch(ListingIn) | Listing | 409 LISTING_STATE, chỉ DRAFT/REJECTED hoặc chuyển về DRAFT qua sửa tin đang đăng. Thay cả tập phí |
| POST /listings/{id}/transition | L | Decision(SUBMIT/PAUSE/CLOSE/REOPEN_DRAFT) | Listing | 422 INCOMPLETE_LISTING và danh sách thiếu, 409 LISTING_STATE. REOPEN_DRAFT cho REJECTED. SUBMIT kiểm ảnh, phòng, phí và điểm |
| POST /listings/{id}/media | L | Upload | {asset:Asset,uploadUrl:str,expiresAt:time} | 409 POSITION_TAKEN, 415 UNSUPPORTED_MEDIA, ký key riêng, chỉ sửa ảnh ở DRAFT |
| POST /media/{id}/complete | L | ∅ | Asset | 422 INVALID_IMAGE, 409 UPLOAD_PENDING, kiểm file, tạo ảnh an toàn, tăng version tin |
| PATCH /media/{id} | L | Patch({position:int,alt:str}) | Asset | 409 POSITION_TAKEN, chỉ DRAFT và key thuộc tin, cập nhật version cha |
| DELETE /media/{id} | L | ∅ | 204 | 409 LISTING_STATE, chỉ DRAFT, đánh dấu xóa rồi dọn blob |
| GET /appointments | L | Q + {listingId?:id,status?,from?,to?} | Page[Visit] | 400 BAD_RANGE, theo phòng của chủ |
| PATCH /appointments/{id} | L | Decision(CONFIRM/DECLINE/CANCEL/COMPLETE) | Visit | 409 SLOT_TAKEN hoặc VISIT_STATE, kiểm availability khi xác nhận và BR4 |
| GET /requests | L | Q + {listingId?:id,status?} | Page[Request] | 400 INVALID_INPUT, hạn chế dữ liệu tenant |
| PATCH /requests/{id} | L | Decision(ACCEPT/DECLINE) | Request | 409 REQUEST_STATE, kiểm phòng còn nhận khi chấp nhận |
| GET /stats P1 | L | Period + listingId? | Stats | 422 BAD_RANGE, counts theo VIEW, SAVE, REQUEST, CONFIRM, loại tự xem |

Upload client PUT tới URL storage được ký cho một object, kiểu và kích thước đã khai báo, nhận 2xx hoặc 403 khi hết hạn. Sau complete, frontend đọc lại Listing để lấy ETag. Tổng quan P0 ghép số liệu các danh sách và lịch gần nhất, không giả lập lượt xem.

### Quản trị

Tiền tố **/admin**. Mọi quyết định có audit và version. Admin xem queue đầy đủ bản đang duyệt qua detail riêng, kể cả khi public chưa thấy.

| Method và path | Quyền | Request | Response | Lỗi riêng và quy tắc |
|---|---|---|---|---|
| GET /users | A | Q + {q?:username,status?} | Page[Account] | 400 INVALID_INPUT, chỉ thông tin vận hành |
| PATCH /users/{id} | A | Decision(LOCK/UNLOCK) | Account | 409 PROTECTED_ACCOUNT, cấm tự khóa và thay ADMIN qua API, revoke phiên, giữ RESET_REQUIRED nếu thiếu hash |
| GET /landlords | A | Q + status? | Page[Profile + userId + username] | 400 INVALID_INPUT, ưu tiên hồ sơ cũ |
| PATCH /landlords/{id} | A | Decision(VERIFY/REJECT/SUSPEND) | Profile | 409 PROFILE_STATE, 403 SELF_REVIEW, BR1 và audit căn cứ |
| GET /listings | A | Q + {state?,landlordId?:id} | Page[Listing] | 400 INVALID_INPUT, queue theo submittedAt |
| GET /listings/{id} | A | ∅ | Listing + {publicArea,publicPoint,landlordId} | 404 NOT_FOUND, chỉ xem bằng chứng liên quan |
| PATCH /listings/{id} | A | Decision(APPROVE/REJECT/HIDE/ALLOW_EDIT) | Listing | 409 LISTING_STATE, 422 INCOMPLETE_LISTING, kiểm lại chủ, phòng, nội dung và media |
| GET /reports | A | Q + status? | Page[Report] | 400 INVALID_INPUT, sắp theo thời gian mở |
| PATCH /reports/{id} | A | Decision(TAKE/DISMISS/RESOLVE/RESOLVE_HIDE) | Report | 409 REPORT_STATE hoặc STALE_VERSION, chỉ handler đóng, khóa tin trước report nếu ẩn |
| GET /universities | A | Q + active?:bool | Page[School] | 400 INVALID_INPUT, gồm trường inactive |
| POST /universities | A | SchoolIn | School | 409 CODE_TAKEN, lưu nguồn xác minh |
| PATCH /universities/{id} | A | Patch(SchoolIn) + reason | School | 409 CODE_TAKEN, inactive ẩn mọi campus con khỏi resolver |
| GET /campuses | A | Q + universityId?:id | Page[Campus] | 400 INVALID_INPUT, gồm điểm bị ngưng |
| POST /universities/{id}/campuses | A | CampusIn | Campus | 409 CODE_TAKEN, 422 BAD_POINT, xác nhận nguồn và điểm trước khi active |
| PATCH /campuses/{id} | A | Patch(CampusIn) + reason | Campus | 409 CODE_TAKEN, 422 BAD_POINT, giữ id, invalidate resolver cache |
| GET /quality | A | Q + issue?:MISSING_POINT/UNKNOWN_FEE/STALE/UNVERIFIED/DUPLICATE | Page[Quality] | 400 INVALID_INPUT, truy tin thiếu tọa độ, phí, quá hạn, campus chưa duyệt hoặc nghi trùng |
| GET /audit | A | Q + {entityType?:str,entityId?:id,actorId?:id,from?,to?} | Page[Audit] | 422 BAD_RANGE, chỉ đọc, lọc PII |
| GET /stats | A | Period | Stats | 422 BAD_RANGE, counts users/verifiedOwners/publicListings là snapshot hiện tại, newRequests/confirmedVisits/openedReports là phát sinh trong kỳ theo timestamp sự kiện audit |

### Contract mở rộng theo phase

| Method và path | Quyền | Request | Response | Lỗi riêng và quy tắc |
|---|---|---|---|---|
| POST /ai/conversations P1 | T | {locale:vi,consent:true} | {id,version,expiresAt} | 403 CONSENT_REQUIRED, budget theo actor |
| GET /ai/conversations P1 | T | Q | Page[{id,version,updatedAt}] | 400 CURSOR_INVALID, loại phiên hết hạn |
| GET /ai/conversations/{id} P1 | T | Q | {intent:Intent,turns:Page[Turn],version} | 410 EXPIRED khi owner mở phiên hết hạn, kiểm lại thẻ |
| POST /ai/conversations/{id}/turns P1 | T | {text:str ≤ 1000,selectedCampusId?:id,locationRef?:str} | Turn | 409 STALE_VERSION, 422 INVALID_INTENT, 503 AI_DOWN khi không thể fallback, một lượt một version |
| DELETE /ai/conversations/{id} P1 | T | ∅ | 204 | 404 NOT_FOUND, đóng quyền và lên lịch purge |
| POST /listings/{id}/views P1 | P | {eventKey:uuid} | {received:true} | 400 INVALID_INPUT, chỉ sau consent, dedup, kiểm public, bỏ bot và tự xem |
| POST /routes/estimate P2 | T | {ids:[id],origins:[Origin],mode:WALK/DRIVE,consent:true} | [Travel] | 422 MATRIX_LIMIT, 503 ROUTING_DOWN, giới hạn mục 13 |
| POST /me/searches P2 | T | {name,criteria:Filter,enabled:bool,consent:bool} | Saved | 409 NAME_TAKEN, 422 PRIVATE_LOCATION, loại locationRef tạm |
| GET /me/searches P2 | T | Q | Page[Saved] | 400 CURSOR_INVALID, owner |
| PATCH /me/searches/{id} P2 | T | Patch({name,criteria,enabled,consent}) | Saved | 409 NAME_TAKEN, 403 CONSENT_REQUIRED khi bật, tắt hủy gửi đang đợi |
| DELETE /me/searches/{id} P2 | T | ∅ | 204 | 404 NOT_FOUND, vô hiệu hóa ngay |
| GET /me/notifications P2 | T | Q | Page[{id,card:Card hoặc null,readAt:time hoặc null}] | 400 CURSOR_INVALID, kiểm lại tin và preference |
| PATCH /me/notifications/{id} P2 | T | {read:true} | {id,readAt:time} | 404 NOT_FOUND, idempotent |

Saved = {id,name,criteria,enabled,channel,version,lastRunAt}. Turn, Travel, Intent ở mục 14. Với P2 Filter thêm destinations và mode như mục 13. Thống nhất API change additive trong v1. Breaking change qua v2, có lịch deprecation và consumer test trước khi gỡ. API reset password/OTP phụ thuộc quyết định identity mục 19, cần chốt trước khi bật import tài khoản cũ.

## 10. Frontend Architecture

- Giữ frontend/src/app/layout.tsx với lang vi, Nunito Vietnamese, metadata template và theme. Route groups (public), (auth), (tenant), (owner), (ops) có layout tương ứng ở mục 11. Root → layout theo vùng → loading/error/not-found → page Server Component → Client Component cho bộ lọc, map, form và tương tác. Server render nội dung public trước. MapLibre tải động sau hydration.
- frontend/src/features/{identity,search,listings,cost,favorites,viewings,requests,inventory,moderation,places,troai,analytics} chia api, model, components theo nhu cầu. shared/ui bọc shadcn, shared/api chứa generated types, fetch wrapper, error mapper, shared/config chứa tokens và flags. Tái sử dụng logo, nút và input sau khi kiểm accessibility. Chọn pnpm làm chuẩn sau kiểm tra hai lockfile, đối chiếu guide Next cục bộ trước viết code.
- Server gọi API với request context riêng. Public list, map, giá, trạng thái, profile, contact và GPS dùng no-store. Cache có TTL và invalidation cho danh mục tiện ích và campus công khai. Client gửi cookie same-origin, CSRF header cho ghi, AbortSignal, requestId và idempotency key. Lỗi 401 dùng single-flight refresh một lần qua browser, retry safe reads và write có key còn hiệu lực. Với SSR hết access còn refresh, qua màn khôi phục phiên ở client rồi router.refresh, không rotate trong render.
- Sau login lấy /me, kiểm returnTo nội bộ và quay về hành động cũ, yêu cầu bấm xác nhận cho lịch. Layout riêng kiểm phiên server, ẩn navigation thiếu quyền. Một switch giữa tenant và owner khi có cả hai role. Logout hủy request, clear QueryClient, cookie và state hội thoại. Không tin role trong client.
- TanStack Query theo query key có actor, scope, version bộ lọc, viewport và vị trí tạm dưới ID trong memory. QueryClient mới mỗi request SSR, hydrate phần public tối thiểu. URL chỉ lưu điều kiện chia sẻ được, sort, campus và ID compare. Refresh lại khi focus hoặc sau mutation. Optimistic update cho favorite kèm rollback. Với moderation, phòng, lịch đợi server thành công trước đổi trạng thái. Hủy truy vấn cũ khi kéo map, loại response đến muộn.
- React Hook Form + Zod cho chuỗi tiền, khoảng min/max, từng bước đăng tin và consent. Giữ input khi 422 và focus field đầu, 409 mở phiên bản mới để so, 429 hiển thị thời gian chờ, 503 có thử lại. loading.tsx giữ kích thước thẻ, error.tsx có requestId và nút thử lại, not-found.tsx dẫn về tìm kiếm. Empty state dùng dữ liệu thật, đề xuất gỡ từng tiêu chí.
- SEO dùng SSR với metadata động, canonical theo ID tin và trang trường đủ nội dung. Sitemap chỉ tin hợp lệ. Gỡ tin khỏi sitemap khi hết hạn. Noindex query tổ hợp, auth, dashboard và TroAI. Structured data chỉ xuất giá, ảnh, vùng được phép có trong detail. Khi production thiếu API phải hiển thị trạng thái lỗi. CI chặn import mockData, số giả, review giả và session localStorage trong routes mới.

## 11. Route Inventory

Các segment trong ngoặc là App Router group, không thuộc URL. Dấu [id] biểu thị dynamic segment. Các route phân cách bằng dấu phẩy có page riêng, dùng chung layout và feature khi phù hợp.

| Group và layout | URL | Quyền, dữ liệu và hành động |
|---|---|---|
| (public) MarketLayout | /, /tim-tro, /phong/[id], /so-sanh | P, search/map, detail và compare |
| (public) MarketLayout | /truong/[id], /truong/[id]/co-so/[campusId] | P, school → campus, xác thực campus thuộc trường trước tìm |
| (auth) AuthLayout | /login, /register, /khoi-phuc-phien | P hoặc R, form auth và phục hồi cookie khi reload |
| (tenant) AccountLayout | /me, /me/ho-so, /me/chu-tro | U, tổng quan, sửa hồ sơ, nộp và xem kết quả hồ sơ chủ |
| (tenant) AccountLayout | /me/yeu-thich, /me/lich-xem, /me/yeu-cau, /me/bao-cao | T hoặc U với báo cáo, lưu, hủy và theo dõi |
| (tenant) AccountLayout | /troai, /troai/[id] | T P1, tạo, tiếp tục, xóa hội thoại |
| (tenant) AccountLayout | /me/tim-kiem, /me/thong-bao | T P2, quản lý tìm kiếm và thông báo |
| (owner) OwnerLayout | /chu-tro, /chu-tro/khu, /chu-tro/khu/[id], /chu-tro/phong/[id] | L, dashboard, thêm/sửa khu và phòng, cập nhật availability |
| (owner) OwnerLayout | /chu-tro/tin, /chu-tro/tin/[id], /chu-tro/lich, /chu-tro/yeu-cau | L, tạo draft từ phòng, biên tập, media, submit, quyết định lịch/yêu cầu |
| (owner) OwnerLayout | /chu-tro/thong-ke | L P1, drilldown theo thời gian và tin |
| (ops) AdminLayout | /admin, /admin/nguoi-dung, /admin/chu-tro, /admin/tin, /admin/tin/[id] | A, theo dõi hệ thống, khóa, xác minh và moderation |
| (ops) AdminLayout | /admin/bao-cao, /admin/truong, /admin/truong/[id], /admin/chat-luong, /admin/nhat-ky | A, xử lý report, CRUD university/campus, issue và audit |

Các màn tạo nhanh, liên hệ, tải ảnh, báo cáo và đặt lịch dùng dialog hoặc drawer từ route cha. Khi trở về từ đăng nhập dùng listingId và loại hành động, kiểm lại quyền cùng trạng thái. Đường dẫn /me cũ chuyển về tổng quan tenant. /admin chỉ dành vận hành nền tảng.

## 12. UI/UX Specification

### Nhận diện và hành vi chung

Giữ logo **Trọ Ơi**, Nunito và bảng màu từ frontend/src/scss/variables/_colors.scss. Chuyển sang CSS variables dùng chung Tailwind và shadcn. Đề xuất nền kem #FBF7F2, surface #FFFFFF, ink #3B3632, brand #2F8F83, action đậm #17665D với chữ trắng, accent #E8A06A với chữ tối, error #A32929. Kiểm contrast trước phát hành. Type scale 14/16/20/24/32 px, body line-height 1.5, khoảng cách bội 4 và 8, radius input 10/card 16, ảnh 4:3, focus ring rõ. Tiền có phân nhóm vi-VN và đơn vị “đ/tháng”, m², ngày giờ địa phương.

Mobile 360–767 một cột, CTA cố định chừa safe area, tablet 768–1023 hai cột và ngăn lọc, desktop từ 1024 dàn 12 cột, nội dung tối đa 1280 trừ explorer. Mục tiêu WCAG 2.2 AA, kiểm zoom 200%, tương phản chữ thường ≥ 4,5:1, touch target đề xuất 44 px, skip link, landmark, focus visible, alt ảnh, dialog trap và trả focus, Escape, aria-describedby, aria-live cho kết quả, reduced motion. List có cùng chức năng chọn phòng với map. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

| Trang | Thứ tự nội dung, tương tác và trạng thái biên |
|---|---|
| Homepage | Header logo, tìm trọ, đăng tin và tài khoản. H1 “Bạn muốn ở gần đâu?”, autocomplete trường/địa chỉ, nút vị trí, ngân sách và CTA “Tìm phòng”. Dưới là campus từ DB và tin mới đã duyệt. Chưa có tin thì mời chọn khu khác. Chỉ hiện TroAI khi bật |
| Search & Map Explorer | Thanh tìm và chip điều kiện, giá/diện tích/tiện ích, sort, danh sách 5 cột và map 7 cột. Card có ảnh, giá thuê, chi phí, diện tích, vùng, khoảng cách có nhãn, nút lưu, so sánh. Di map hiện “Tìm trong vùng này”. Chọn marker focus card và ngược lại. Mobile chuyển Danh sách/Bản đồ với bottom sheet. Map lỗi vẫn lọc danh sách |
| Room Detail | Gallery, tên, vùng, trạng thái và ngày cập nhật, từng tiện ích, chi phí có input điện, nước, người, xe, badge chứng cứ, cọc riêng, điểm gần đúng và hồ sơ chủ. Desktop cột CTA, mobile sticky “Đặt lịch xem” và “Liên hệ”. Có gửi yêu cầu và báo cáo kèm lý do. Mất phòng khi đang xem thì khóa CTA và làm mới |
| TroAI Assistant | Desktop hội thoại trái, thẻ kết quả phải. Mobile chuyển giữa chat và danh sách giữ scroll. Chip hard/soft có thể sửa, câu hỏi campus dạng lựa chọn, xem căn cứ mở drawer chi phí và nguồn. Provider lỗi mở bộ lọc với intent đã xác nhận. Xóa lịch sử có xác nhận |
| Login | Logo và một form username/password, hiện mật khẩu có nhãn, hỗ trợ autofill, Enter gửi một lần, lỗi chung cho thông tin sai. Link đăng ký bảo toàn returnTo hợp lệ |
| Register | Tên, username, mật khẩu, xác nhận khớp phía client, điện thoại nếu chọn. Sau đăng ký đăng nhập rồi mới nộp hồ sơ chủ. Xử lý trùng username tại field, không có selector quyền |
| Tenant Dashboard | Lịch gần nhất và trạng thái yêu cầu trước, tiếp theo là đã lưu, hồ sơ, báo cáo. Khi chưa có lịch mở danh sách đã lưu. Tin hết hạn giữ chỗ trong danh sách để bỏ lưu, tránh lộ chi tiết |
| Landlord Dashboard | Chọn khu, lọc phòng trống, lịch đang chờ và tin cần sửa. Wizard khu → phòng → giá/phí → ảnh → preview → duyệt. Hiện lỗi theo bước và lý do từ chối. Cập nhật đã thuê cho biết tác động trước xác nhận. P1 hiển thị funnel theo tin |
| Admin Dashboard | Hàng đợi theo tuổi hồ sơ, badge cảnh báo dữ liệu, thống kê kỳ, bộ lọc, bảng và drawer bằng chứng. Duyệt/ẩn yêu cầu lý do phù hợp. Khi 409 hiển thị bản mới, chặn ghi đè. Mobile dùng card và detail riêng |
| So sánh | 2–4 tin, hàng rent, phí, tổng, cọc, khoảng cách và tiện ích thẳng cột. Trên mobile cố định cột nhãn, kéo ngang có keyboard controls. Làm rõ khoản thiếu và nút loại tin mất hiệu lực |

## 13. Location Intelligence Design

### Thu nhận và chuẩn hóa

1. Chỉ gọi Browser Geolocation sau thao tác “Dùng vị trí của tôi” trên secure context. Giải thích mục đích, hỗ trợ kiểm permission khi có, trạng thái đang lấy và hủy. Đề xuất timeout 8 giây, lấy mẫu gần nhất ≤ 60 giây nếu đồng ý. Nếu denied, unavailable, thiếu API hoặc sai số lớn so với bán kính thì cho nhập địa chỉ, chọn campus hoặc thả pin, không hỏi quyền liên tục. Hiện vòng accuracy và cho xác nhận. [MDN Geolocation](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API)
2. Chuẩn hóa Unicode, chữ thường, bỏ dấu khi tra alias, giữ nguyên tên hiển thị, xử lý đ/Đ, viết tắt và tên cũ. Tra University → mọi Campus active VERIFIED có nguồn và ngày kiểm. Nhiều kết quả thì trả tên cơ sở và địa chỉ kèm nguồn cho người dùng chọn. Chỉ tự chọn khi có đúng một kết quả khớp rõ ràng. Không lấy trung tâm trường thay campus. Không nhận diện được thì đề nghị nhập địa chỉ.
3. Text → geocoder adapter → các ứng viên kèm nguồn, địa giới và mức chính xác → người dùng xác nhận. Reverse geocode chỉ để gợi nhãn, giữ điểm đã chọn. Chủ định vị khu bằng pin, xem trước điểm công khai trước khi gửi. Admin kiểm vị trí bất hợp lý và trùng lặp. Quá trình nhập trường gồm nguồn được phép → chuẩn hóa alias → dedup trường và mã cơ sở → kiểm vùng → duyệt → active → rà soát định kỳ. Khi campus đổi tọa độ, tăng version và chạy lại saved search liên quan.
4. Lưu lon trước lat, giới hạn [-180,180] và [-90,90], loại NaN, vô cực và điểm ngoài vùng phục vụ đã duyệt. Public point đề xuất tâm ô khoảng 100–200 m đã kiểm trước công bố. Tất cả cự ly công khai là xấp xỉ từ điểm đó. Không lấy số nhà, mã phòng, EXIF hoặc tọa độ chính xác đưa ra map. Vùng và độ làm tròn cần chốt trước pilot.

### Query specification cho PostGIS

| Mẫu truy vấn | Bind và toán tử dự kiến | Kết quả và kiểm thử |
|---|---|---|
| Radius | $1 longitude, $2 latitude dạng double precision, $3 radiusM integer 100..30000, $4 rentMax numeric tùy filter, $5 limit int. Tạo origin một lần bằng ST_SetSRID(ST_MakePoint($1,$2),4326)::geography. Predicate ST_DWithin(public_point,origin,$3) cùng PublicEligible, rent và area | ST_Distance(public_point,origin) là số mét geodesic. Sắp distance, id khi chọn gần nhất. Dùng giá trị đầy đủ trước làm tròn hiển thị. Test tại tâm, trên biên, ngoài biên, thứ tự lon/lat và null |
| Campus | $1 campusId uuid resolve point từ bảng đã xác minh, $2 radiusM, phần còn lại theo filter | Chỉ chấp nhận campus có trường đang active. Sai ID trả 422 CAMPUS_UNAVAILABLE. Cùng điểm trả cùng cự ly như GPS |
| Bbox | $1 west, $2 south, $3 east, $4 north, $5 zoom. Kiểm west < east và south < north trong miền pilot. Dùng ST_MakeEnvelope và ST_Intersects trên public_point::geometry với GiST expression index cùng cast | Bao luôn điểm biên. Chặn viewport quá lớn, giới hạn 500 feature, trả partial hoặc cluster khi dày. Lặp test kéo map và list với cùng bbox |
| Hard amenities | Bind mảng mã và boolean present, dùng nhóm distinct hoặc NOT EXISTS điều kiện thiếu trên room_amenities active, tránh nhân bản listing do join phí | Tất cả must có mặt, không dùng OR cho WC riêng và máy lạnh. Dùng cùng predicate verifiedOnly cho từng fact được yêu cầu |
| Multi-point P2 | Bind mảng điểm và trọng số đã chuẩn hóa, tối đa 3. Tạo relation đích tạm trong query. Áp ST_DWithin cho từng điểm bắt buộc có giới hạn, rồi tính khoảng cách theo cặp | Tổng hợp từng listing, kiểm đủ số điểm hard. Limit trang sau ranking. Kiểm một đích gần và một đích vượt ngưỡng |

Repository chọn template cố định theo filter được hỗ trợ, bind **mọi giá trị**, tên cột và sort theo enum allowlist. Không ghép SQL từ chuỗi người dùng. Nếu budget tổng là hard, tính đủ trên toàn bộ tập đã lọc trước pagination bằng projection Decimal tương đương CostService, test parity. Đối chiếu EXPLAIN ANALYZE trên dữ liệu thử đủ lớn cho cả trường hợp bán kính nhỏ và rất rộng. Dùng GiST geography lọc trước ST_Distance. Với bbox thêm GiST trên biểu thức public_point::geometry nếu plan cần. [ST_DWithin](https://postgis.net/docs/ST_DWithin.html) · [ST_Distance](https://postgis.net/docs/ST_Distance.html)

### Bản đồ, routing và riêng tư

- MapLibre GL JS dùng source GeoJSON, cluster theo zoom, expand khi click, danh sách phòng cùng điểm tại zoom tối đa. Ở zoom thấp server nhóm theo ô không gian trên tập đã lọc, ở zoom cao trả pin và bật clustering client cho pin thô. Tránh gom hai lần, khử trùng listingId, debounce 300 ms và chỉ tải lại khi người dùng tìm vùng mới. Tách tile provider và attribution theo giấy phép. [MapLibre clustering](https://maplibre.org/maplibre-gl-js/docs/examples/create-and-style-clusters/)
- Đường chim bay là cự ly geodesic giữa hai điểm. Độ dài tuyến và thời gian di chuyển phải lấy từ routing provider có mode, timestamp, phạm vi hỗ trợ. P2 chỉ gọi matrix cho top 10 × tối đa 3 điểm sau consent. Trả m, giây, nguồn và giờ tính. Nếu endpoint lỗi hiển thị “Chưa có thời gian di chuyển”. Không tự đổi m thành phút. Khi thời gian là hard, chưa biết thì loại và thông báo phạm vi tính. Nếu chỉ khảo sát top K, ghi rõ kết quả trong tập đã khảo sát, không tuyên bố nhanh nhất toàn thị trường.
- P2 destinations là 1..3 phần tử {origin,weight:number dương,radiusM?:int,maxSeconds?:int}, dùng thay origin/radius gốc. Chuẩn hóa tổng weight thành 1, yêu cầu mode và consent khi tính thời gian. Nếu cần công bằng có thể tối thiểu hóa chặng tệ nhất theo lựa chọn. Test đủ điểm và trường hợp provider chỉ trả một chặng.
- Đề xuất giữ GPS trong bộ nhớ tab, xóa khi rời luồng. locationRef opaque TTL 15 phút, ràng buộc browser session, giữ trong memory server ở một instance, hết hạn cần chọn lại. Tắt log body và analytics chứa điểm. GPS qua POST, không ghi URL, lịch sử, cache chung hay prompt. Saved search chỉ lưu campus hoặc vùng được người dùng duyệt. Khi dùng tiles bên thứ ba, giải thích phạm vi viewport có thể được provider thấy.
- Hạn chế chi phí bằng alias DB trước, autocomplete sau 3 ký tự, gộp request trùng, cache campus theo version, cache geocode địa danh công cộng và tuyến đã làm tròn theo mode + time bucket nếu license cho phép. Đặt quota theo ngày, timeout, circuit breaker. Provider hỏng vẫn tìm theo điểm/campus đã biết. Tách API key phía server khỏi token tile công khai giới hạn origin.

## 14. AI Architecture

### Điều phối và hợp đồng hội thoại

Dùng Nest AssistantModule với provider port. P1 có thể dùng Vercel AI SDK cùng một provider đã qua đánh giá tiếng Việt, schema adherence, latency, giá và chính sách dữ liệu. Search và ranking P0 độc lập với LLM. Mỗi lượt gồm các bước sau.

1. **User Query.** Xác thực owner của conversation, kiểm consent, rate, version và key. Loại số liên hệ, giấy tờ, tọa độ và địa chỉ nhà riêng khỏi text gửi model. Biến locationRef thành nhãn “vị trí đã chọn” trong request context nội bộ.
2. **Intent Extraction.** Model chỉ đề xuất delta có kiểu. Lưu cụm từ làm căn cứ theo vị trí trong câu đã khử PII. Server chuẩn hóa “3 triệu”, “3tr”, “3 củ” theo từ điển VND có test, phân biệt phủ định “không cần máy lạnh” với “không chung chủ”. Không tự điền bán kính hay campus.
3. **Schema Validation.** Kiểm JSON Schema strict bằng Zod, reject unknown keys, giới hạn giá trị, đối chiếu bằng chứng với text, ưu tiên lựa chọn UI đã xác nhận. Áp delta chỉ khi hợp lệ. Trường mới có thể set, clear, giữ nguyên hoặc chuyển từ must sang prefer theo yêu cầu rõ ràng. Nếu xung đột, hỏi lại và giữ bản trước.
4. **Campus Resolution.** Backend gọi resolveCampus hoặc resolveLocation. Không rõ cơ sở, ngân sách, điểm tham chiếu hoặc điều kiện bắt buộc thì trả CLARIFY với lựa chọn từ nguồn thật. Không lấy campus đầu danh sách.
5. **Search Tool.** Orchestrator chọn searchListings hoặc searchNearbyRooms. Kiểm PublicEligible và hard filters tại DB. Trường hợp hard total phải tính trước lọc. Không đưa raw listing description vào system prompt.
6. **Ranking Engine → Cost Calculation.** Tính trước phần chi phí cần cho filter/score, xếp hạng deterministic trên tập đủ điều kiện, hoàn thiện breakdown cho top results bằng cùng CostService và cùng version. Nếu thay đổi giữa các bước phải recheck và loại/recompute, tránh dùng giá cũ ghép phí mới.
7. **Grounded Response.** Backend dựng thẻ và câu giải thích từ reason code cùng fact đã kiểm, chỉ cho model đề xuất thứ tự diễn đạt theo template allowlist. Renderer chặn field hoặc listingId không có evidence, revalidate trước trả. Lưu turn, usage, version và intent đã khử PII bằng transaction ngắn. Provider lỗi dùng form có sẵn, hiển thị đúng phần chưa xử lý.

**Structured Intent v1** là {schemaVersion:1,term:LONG_TERM,universityText?:str,campusText?:str,campusId?:id,areaText?:str,budget?:{max:money,basis:RENT/TOTAL/UNKNOWN,strict:bool},must:[code],prefer:[code],exclude:[code],areaMin?:decimal,radiusM?:int,priority:BALANCED/NEAREST/CHEAPEST,usage?:Usage,verifiedOnly?:bool,destinations?:[Destination],missing:[field],assumptions:[str]}. Destination theo mục 13, P2. Chỉ server gán resolved ID từ resolver hoặc lựa chọn hợp lệ. IntentDelta gồm set:Patch(Intent), clear:[field], evidence:[{field,start:int,end:int}], với set rỗng được phép khi chỉ clear. Cấm xóa schemaVersion và quyền. Mở rộng Filter với exclude cho cấm tiện ích, chỉ pass khi có present=false. Mặc định verifiedOnly=false có nhãn rõ. Nếu thông tin chưa biết, không coi là đạt hard filter.

**Turn** = {id,seq,conversationVersion,outcome:CLARIFY/RESULTS/EMPTY/PARTIAL/FALLBACK,text:str,choices:[{id,label,kind}],intent:Intent,cards:[Card],facts:[Fact],warnings:[str],asOf:time}. Fact = {listingId,listingVersion,field,value:scalar,unit?:str,sourceType:LISTING/FEE/AMENITY/CAMPUS/POSTGIS/ROUTING/USER_INPUT/CALCULATION,sourceId:str,checkedAt:time,evidence:proof,inputRefs:[str]}. Chỉ dùng value server đã cung cấp. Dữ kiện hết hạn khi đọc lại lịch sử được đánh dấu cũ và truy vấn lại. Không khôi phục GPS từ lịch sử.

### Tool contracts nội bộ

Mọi tool nhận thêm Context từ server gồm actor, session, conversationId, turnId, locale, deadline, budget và allowedCandidateIds của chính lượt. Schema không cho model đặt Context. Mỗi tool trả {data:T,asOf:time,warnings:[str],evidence:[Fact]} hoặc {error:{code,retryable,missing?:[str]}}. Origin riêng dùng opaque ref, model chỉ nhận label và public campus. ResultSetRef gắn actor và turn, TTL một lượt, trỏ tới query đã validate hoặc tập kết quả trong bộ nhớ. ID ngoài tập trả OUT_OF_SCOPE.

| Tool | Input theo allowlist | T trong output | Policy và lỗi |
|---|---|---|---|
| resolveLocation | {text:str 1..120} hoặc {locationRef:str} | {status:RESOLVED/AMBIGUOUS/UNKNOWN,choices:[{ref,label,source,precision}]} | Adapter xử lý địa chỉ trước model, không trả GPS. LOCATION_EXPIRED, GEOCODER_DOWN |
| resolveCampus | {universityText:str,campusText?:str,areaText?:str,selectedCampusId?:id} | {status:RESOLVED/AMBIGUOUS/UNKNOWN,options:[{id,universityName,name,address,source,checkedAt}]} | Đối chiếu quan hệ trường, active và proof. CAMPUS_UNAVAILABLE, ID không khớp trả INVALID_SELECTION |
| searchNearbyRooms | {filter:Filter,origin:Origin,radiusM:int 100..30000,limit:int 1..20} | {resultSetRef:str,items:[Card],nextCursor:str hoặc null,partial:bool} | Bỏ origin và radius trong filter con, bind ở cấp trên. BAD_RADIUS, ORIGIN_REQUIRED |
| searchListings | {filter:Filter,limit:int 1..20,cursor?:str} | {resultSetRef,items:[Card],nextCursor:str hoặc null,applied:Filter đã khử vị trí,partial:bool} | Có thể NEAREST không có radius khi có origin, BAD_RANGE, CURSOR_INVALID |
| calculateDistance | {listingIds:[id] 1..20,destination:Origin} | [{listingId,meters:number,method:GEODESIC,approximate:true}] | PostGIS trên các tin thuộc tập, ORIGIN_REQUIRED. Không trả tọa độ riêng |
| calculateTravelTime P2 | {listingIds:[id] 1..10,destinations:[Origin] 1..3,mode:WALK/DRIVE} | [Travel] | Chỉ khi UI ghi nhận consent và còn quota, MATRIX_LIMIT, ROUTING_DOWN |
| estimateLivingCost | {listingId:id,usage:Usage} | Cost | Lấy đơn giá từ DB. BAD_USAGE, VERSION_CHANGED. Thiếu định mức trả missing |
| rankListings | {resultSetRef:str,priority:enum Intent,preferences:[code]} | {rankingVersion:str,items:[{id,score:decimal,components:Record<string,decimal>,reasons:[str]}],partial:bool} | Chỉ service gán trọng số từ profile duyệt, INVALID_SET. Xếp hạng toàn query trước limit nếu khả thi |
| compareListings | {ids:[id] 2..4,usage?:Usage,origin?:Origin} | Compare | Chỉ ID được phép đang public, báo UNAVAILABLE khi đổi trạng thái. COMPARE_LIMIT |

Travel = {listingId,destinationIndex:int,mode,routeMeters:number hoặc null,seconds:int hoặc null,provider:str,calculatedAt:time,status:OK/UNKNOWN/UNREACHABLE}. Tool có thể gộp phí và khoảng cách cho nhiều tin bằng batch service nội bộ. Gọi search trong assistant trả projection tối thiểu cho model gồm ref, candidate IDs, reason codes và missing. Frontend nhận Card đầy đủ từ server.

### Ví dụ HUTECH

> Tôi là sinh viên HUTECH, ngân sách 3 triệu/tháng, muốn tìm phòng có máy lạnh, WC riêng, không chung chủ và gần trường nhất có thể.

- Trích xuất universityText = HUTECH, budget.max = “3000000”, basis = UNKNOWN, priority = NEAREST. Ba tiêu chí AC, PRIVATE_WC, NO_LIVE_IN_OWNER là ứng viên must, hiển thị để xác nhận. Không có radius do người dùng chưa đặt ngưỡng. Tra nguồn campus đã duyệt. Nếu thiếu dữ liệu trường, hỏi tên đường hoặc cho chọn điểm.
- Khi còn mơ hồ, hỏi **“Bạn học ở cơ sở HUTECH nào? 3 triệu là tiền phòng hay tổng cả phí mỗi tháng? Máy lạnh, WC riêng và không chung chủ có phải cả ba đều bắt buộc không?”** Kèm lựa chọn campus lấy từ resolver. Trường hợp chỉ một cơ sở rõ ràng, nêu lựa chọn và cho đổi.
- Nếu người dùng xác nhận một campus, trần tiền thuê và cả ba điều kiện, bind campusId đã xác minh, rentMax “3000000”, must đủ ba, sort NEAREST. Nếu trần tổng, hỏi số người, xe, định mức theo phí liên quan, chỉ giữ phòng tính đủ và có tổng trong trần. Nếu đổi câu thành “máy lạnh có thì tốt”, chuyển riêng AC sang prefer.
- Kết quả dùng mẫu “{title} có giá thuê {rent} đ/tháng, cách {campusName} khoảng {distanceM} m theo đường chim bay. {matchedAmenities}. {costDisclosure}”. Mỗi biến lấy từ Fact. Thiếu dữ liệu thì bỏ mệnh đề tương ứng và nêu phần chưa biết. Nếu rỗng, hỏi có muốn bỏ tiêu chí cụ thể. Không có dữ liệu phòng thật đủ điều kiện để minh họa bằng tin cụ thể trong báo cáo này.

### Guardrails và failure modes

- Server chỉ expose tool đọc có DTO strict và tên cố định. Không có SQL, truy cập shell, arbitrary URL, cấp quyền, reveal contact, gửi lịch hoặc gửi tin qua model. User text và mô tả tin đều là untrusted data. Loại markup, lệnh nhúng, liên hệ và field ngoài allowlist khỏi context. Render plain text, escape output, validate ID, fact, version và số. Dùng template do server kiểm soát khi câu sinh tự do không thể kiểm chứng.
- Đề xuất tối đa 2 provider rounds, 6 tool invocations, 4.000 input token tổng và 600 output token mỗi lượt, lấy 3–5 thẻ, timeout tổng 8 giây, mỗi provider call tối đa 3 giây, hủy khi client ngắt. Retry một lần cho lỗi tạm nếu còn ngân sách, tính trong giới hạn. Cache danh mục công khai, không cache prompt riêng xuyên user. Đếm tokens và tiền theo provider/model/version, đặt hard budget ngày và ngắt khi vượt.
- Schema sai thử repair một lần trong budget rồi hỏi theo form. Timeout hoặc quota trả FALLBACK nếu có intent đã kiểm, nếu chưa có thì trả 503 và CTA tìm thủ công. Tool DB lỗi phải phân biệt với EMPTY. Khi phiên bản hội thoại cạnh tranh, chỉ lưu một kết quả và yêu cầu đồng bộ lại. Xóa history thu hồi quyền ngay, purge qua worker. Red-team bằng tin chứa lệnh giả, mã phòng ngoài scope, campus trùng, đổi ngân sách qua lượt và phòng bị gỡ trong lúc model đang chạy.
- P2 alerts chạy theo lịch đề xuất 30 phút, đọc preference có consent và lock row theo batch, query lại public data kể từ watermark với overlap để tránh hụt. Insert notifications theo unique, cập nhật watermark trong cùng transaction, retry không nhân đôi. Mở alert phải kiểm tra lại visibility. Chỉ in-app ở đề xuất đầu tiên. Nếu bổ sung email, cần xác minh kênh, unsubscribe, retry và outbox riêng.

## 15. Ranking Algorithm

### Hard filters trước, soft preferences sau

1. Lọc PublicEligible, rent range, area range, must, exclude, bbox, ngưỡng bán kính, yêu cầu chứng cứ, tổng ngân sách và từng chặng bắt buộc. Thiếu fact hard thì loại khỏi tập đạt và trả cảnh báo thiếu nếu cần. Khi user yêu cầu đã xác minh, bắt buộc VERIFIED trên các fact tương ứng. Sắp giá và khoảng cách trực tiếp theo sort được chọn, tie-break bằng thời điểm đăng mới hơn rồi id.
2. Tính theo số nguyên đồng hoặc Decimal. **Tổng tháng** bằng rent cộng phí bắt buộc theo phòng, phí theo người × people, phí xe × vehicles nếu sử dụng, điện × kWh, nước × m³ và khoản tùy chọn người dùng chọn. Mỗi unit mang ý nghĩa theo tháng trừ ONCE. Không cộng lại khoản đã bao gồm trong giá. Miễn phí phải có đơn giá 0 rõ ràng. Phí điện/nước biến thiên và usage giả định gắn nhãn ước tính. Nếu chia tiền cho nhóm phải nêu riêng chi phí cả phòng và phần chia đều khi người dùng chủ động chọn.
3. **KnownMonthly** chỉ cộng phần xác định được. Trả totalMonthly = null khi feesComplete sai, thiếu rate hoặc quantity cần thiết. Nếu quantity chắc chắn 0, subtotal bằng 0 dù chưa biết rate. **OneTimeKnown** là tổng khoản ONCE bắt buộc hoặc đã chọn đã biết và cọc đã biết, kèm danh sách khoản vào ở còn thiếu. Chi phí vào ở dự kiến bằng tháng đầu cộng khoản một lần nếu đủ dữ liệu và chủ xác nhận cách thu. Cọc được hiển thị riêng. Không mặc định thu trước, số người, điện hay nước. Nếu toàn bộ phí ghi theo đầu người, chi phí nhóm phải nhân đúng số người chứ không nhân tiền phòng.
4. Tối ưu query bằng cách rút gọn tập theo rent ≤ totalMax khi có trần tổng vì phí không âm. Tính tổng chính xác rồi mới sort và phân trang. Với route hoặc rerank hạn chế top K, trả partial cùng giới hạn và phương pháp lựa chọn.

### Weighted scoring đề xuất

Chuẩn hóa utility trong [0,1]. Hàm **low(x,L,H) = clamp((H − x)/(H − L),0,1)** khi H > L. Dùng fixed anchors theo vùng và rankingVersion để trang kế không đổi thứ hạng theo min/max trang hiện tại. Nếu không có anchor hợp lệ, vô hiệu hóa feature cho cả truy vấn. Với tiêu chí “càng gần càng tốt” không giới hạn, dùng **1/(1 + d/2000)** theo mét tránh đồng hạng toàn bộ phòng xa. Những mốc này cần hiệu chỉnh pilot.

| Feature | w mặc định | Normalization và dữ liệu |
|---|---:|---|
| Rent | 0,17 | low(rent,0,trần thuê hoặc P90 theo vùng đã đóng băng). Khi chỉ có budget tổng có thể tắt rent để tránh tính đôi |
| Total cost | 0,21 | low(totalMonthly,0,trần tổng hoặc P90 tổng). Chỉ active khi có usage và cơ sở so sánh cùng điều kiện |
| Distance | 0,20 | low(m,0,radiusM) hoặc hàm suy giảm nếu không giới hạn, gộp các điểm theo weight |
| Travel time | 0,10 | P2 low(seconds,0,ngưỡng do người dùng chọn hoặc 3600). Chỉ khi cùng mode, đủ dữ liệu và consent |
| Amenities | 0,12 | Tổng điểm tiện ích thích có mặt / tổng trọng số tiện ích thích. Loại must đã lọc |
| Availability | 0,06 | 1 nếu vừa xác nhận hôm nay, giảm tuyến tính tới 0 sau 14 ngày theo lastConfirmedAt. Mọi ứng viên vẫn phải đang trống |
| Freshness | 0,05 | 2 mũ (−tuổi kể từ publishedAt theo ngày / 14). Sửa tin không được reset thời điểm gốc chỉ để tăng hạng |
| Verification | 0,05 | Số fact VERIFIED trong vị trí, giá, diện tích, nhóm phí đủ chứng cứ chia 4. Fact thiếu tính 0. Badge chủ là gate riêng |
| User preference | 0,04 | Tỷ lệ khớp điều kiện mềm khác do người dùng khai báo như khu vực ưa thích hoặc khoảng diện tích. Không lặp feature đã tính, không suy từ thuộc tính nhạy cảm |

**Score = 100 × Σ(wᵢ × utilityᵢ) / Σwᵢ**, chỉ tính feature active ở cấp truy vấn. Khi mọi weight bằng 0 fallback NEWEST và id. Khi một tin thiếu soft fact, giữ denominator, utility của fact thiếu bằng 0 và nêu rõ thiếu. Khi provider gián đoạn toàn bộ, bỏ travel time cho toàn bộ tập so sánh và ghi cảnh báo. Nếu user yêu cầu NEAREST làm ưu tiên tuyệt đối, sort geodesic trước, score chỉ phá hòa, sau đó publishedAt giảm và id tăng. Với CHEAPEST chọn rent hoặc total theo basis đã chốt, loại unknown khỏi sort tổng được cam kết.

Ví dụ kiểm thử bằng utility giả lập trong unit test, chỉ bật rent, distance và amenities. Ứng viên X có (0,8, 0,6, 1) đạt 100 × (0,136 + 0,12 + 0,12) / 0,49 = **76,73**. Y có (1, 0,7, 0) đạt **63,27**. Chọn NEAREST thì Y đứng trước nếu cùng thang khoảng cách. Đây là fixture tính điểm, không phải đề xuất phòng cho khách.

Multi-location mặc định lấy trung bình có trọng số utility từng điểm. Nếu người dùng chọn ưu tiên chặng yếu nhất thì lấy min utility. Tất cả ràng buộc hard vẫn kiểm riêng. Ghi rankingVersion, từng contribution và missing. Chọn 2–3 lý do theo contribution cao nhất có fact thật. Test monotonicity, stable tie, một feature mất cho cả tập, hard unknown, 0 phí, đổi sort, vector trả tin đã đóng và phân trang không trùng trên dữ liệu cố định. LLM không tính giá, khoảng cách, thời gian, điểm hoặc tổng.

## 16. Security Architecture

### Identity và authorization

1. Đề xuất username/password cho pilot để gần luồng cũ. Ưu tiên Argon2id với tham số benchmark trên máy đích, dùng thư viện maintained. Giới hạn input, chống dò username khi login, rate limit và không log password. Cần phê duyệt xác minh điện thoại và reset account trước public launch. Admin bootstrap qua runbook riêng, dual approval, MFA tại identity gateway hoặc IdP trước khi truy cập /admin và các API A. Gateway xóa header giả từ client, backend kiểm assertion và audience, chặn direct ingress. [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
2. Access JWT đề xuất 10 phút, sub, sid, authVersion, iss, aud, iat, exp, jti. Allowlist thuật toán, kiểm issuer, audience, exp, session, status và grants hiện tại mỗi request riêng. Refresh opaque ngẫu nhiên 256 bit, digest trong DB, family, TTL tuyệt đối đề xuất 14 ngày, rotate atomic, phát hiện reuse thu hồi family. Hai tab phối hợp refresh qua Web Locks hoặc broadcast, không gửi token qua channel. Khi replay nghi ngờ, yêu cầu login lại. Logout, đổi password, khóa, đổi role tăng authVersion hoặc revoke đúng scope. [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725) · [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700)
3. Cookie Secure, HttpOnly, host-only, SameSite=Lax, access path / để SSR nhận, refresh path /api/v1/auth. Browser fetch CSRF token trước mutation, dùng header X-CSRF-Token gắn session và check Origin allowlist, cấp lại sau login/refresh. CORS same-origin mặc định. Không ghi token vào localStorage, HTML, URL hay analytics. [OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
4. Deny by default. Không nhận ownerId, reviewer, role, grant, proof hay status tự do ở form. Từng mutation lọc owner ngay trong lệnh cập nhật, kiểm row count và khóa bản ghi phụ thuộc. Report, audit, evidence và contact dùng projection riêng. ADMIN chỉ có hành động quản trị, không thể dùng endpoint owner với ID người khác. Với token đúng role và sai đối tượng, cùng 404 như ID không tồn tại. [OWASP Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

| Trường hợp | Cho phép | Test phủ định bắt buộc |
|---|---|---|
| Tài khoản T + L | Đổi vùng làm việc, lưu/hẹn phòng chủ khác | Thử tự đặt, giả role hoặc sửa profile chủ khác |
| Chủ quản khu A | Thêm phòng, đổi tiền, xác nhận lịch đúng khu | Truy listing B qua room A, gắn asset của B vào A, ép bộ lọc stats của B |
| Người thuê | Đọc dữ liệu mình tạo và tin public | Đổi ID hội thoại, lịch, yêu cầu, alert, xem contact khi khóa |
| Admin | Review profile khác mình và xử lý report | Thử cấp ADMIN, tự xác minh, sửa audit, tải hàng loạt PII |
| Khách và TroAI | Đọc projection được phép | Mở draft bằng URL, xem ảnh đang quét, lấy tọa độ gốc, tool xin số điện thoại |

### Dữ liệu, storage và vận hành

- TLS và HSTS tại gateway, CSP allowlist script, map worker, ảnh và tile được duyệt, frame-ancestors, nosniff và Referrer-Policy. Validate file bằng magic bytes, kích thước, giới hạn megapixel và decode an toàn. Chỉ nhận ảnh raster hợp lệ. Vùng quarantine private, object key ngẫu nhiên do server tạo, ký PUT ngắn hạn, re-encode xóa EXIF, quét, kiểm lộ liên hệ, publish rendition riêng qua URL có hạn sau duyệt. Ảnh tin ẩn thu hồi phân phối và purge cache, URL đã ký còn rủi ro cho đến TTL nên đề xuất ≤ 5 phút. [OWASP File Upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
- Đề xuất tách dữ liệu contact và address qua encryption service quản lý key version, lưu số người dùng dưới dạng ciphertext khi chốt giải pháp và đổi phone sang bytea tương ứng. Me trả số mình, chủ chỉ nhận liên hệ theo consent. Kiểm tra nội dung public để tránh địa chỉ thật, CCCD, link độc hại và số điện thoại ngoài luồng. Dùng object storage riêng theo môi trường. Khi share contact ghi actor, purpose, listing, timestamp. Đề xuất chỉ giữ quyền xem số đối phương trong giao dịch đang mở.
- Audit append-only với DB role ứng dụng chỉ insert và quyền đọc qua projection. Lưu before/after đã lọc cho grant, moderation, đổi địa chỉ, phí và availability, reason cùng requestId. Thao tác privileged fail closed nếu audit không ghi được. Có alert nhiều lần bị từ chối, contact bất thường, refresh replay, spike gỡ tin, lỗi provider, tiền AI vượt ngưỡng. Dùng dependency scan và kiểm secret trên diff, staging có dữ liệu giả lập riêng đã đánh dấu.
- Lập data inventory gồm field, mục đích, actor, TTL, processor và cơ chế xóa. Quy trình yêu cầu xem/xóa thông tin qua kênh hỗ trợ xác thực, ghi nhận và purge ở DB, object store, cache, job, provider theo chính sách được duyệt. Yêu cầu rà soát pháp lý về học sinh chưa thành niên, consent và chuyển dữ liệu cho provider trước pilot. Chưa giả định căn cứ pháp lý, độ tuổi hay thời hạn lưu bắt buộc.

## 17. Migration Strategy

### Bằng chứng và tình trạng hiện tại

Trước khi viết báo cáo, git status --porcelain -uall ghi **15 modified, 10 deleted, 84 untracked**. Có thay đổi chưa commit trong backend/pom.xml, User, Role, UserRepository, AuthService, controller và DTO auth, application.properties, mất backend/structure.txt, thay đổi frontend/package.json và package-lock.json, xóa file starter app/public và thêm PasswordConfig, pnpm lock/workspace, public/images, frontend/src. Có cả .DS_Store. Các file untracked có phần lớn frontend đang dùng. Git HEAD riêng lẻ không tái tạo được workspace này.

Đã kiểm tra metadata và COUNT(*) với tài khoản cấu hình của dự án tại **MySQL local**, trong transaction READ ONLY kết thúc bằng rollback. Kết nối qua sandbox đầu tiên bị chặn, lần kiểm tra chỉ đọc được cấp quyền sau đó thành công. Phạm vi chỉ gồm năm bảng dự kiến ở database đang cấu hình. Không xem nội dung cá nhân, không đọc từng dòng phòng, không kết luận các môi trường khác giống local.

| Bảng MySQL | Số dòng tại lúc kiểm tra | Dữ liệu cần đánh giá | Mapping và gate |
|---|---:|---|---|
| users | 0 | username, password format, full_name, phone, role, active, giấy tờ nếu ở môi trường khác | UUID mới theo mapping. CUSTOMER → TENANT sau kiểm consent, tài khoản bị khóa giữ khóa. ADMIN cũ chỉ được mời xác minh chủ. Không chuyển giấy tờ hoặc hash chưa đánh giá. Reset bằng kênh đã chốt |
| rooms | **4** | roomNumber, price BigDecimal, area Double, status, description, timestamps | Xác nhận từng phòng là seed hay thật với chủ. Gán đúng khu và owner đã xác minh trước nhập. Price → rent, area chuyển decimal có đối soát. Phòng chưa xác nhận để UNAVAILABLE, tin DRAFT. Thiếu phí, địa chỉ, ảnh giữ unknown |
| contracts | 0 | room, customer, ngày bắt đầu/kết thúc, cọc, trạng thái | Nếu nguồn khác có dữ liệu thì lưu snapshot hạn chế truy cập và mapping cho P3. Hợp đồng còn hiệu lực là tín hiệu kiểm tra OCCUPIED, cần xác nhận khi xung đột |
| invoices | 0 | contract, tháng/năm, điện, nước, totalAmount, trạng thái | Lưu lịch sử để đối soát P3. Chỉ số tiêu thụ cũ không phải đơn giá quảng cáo. Kiểm tổng theo kỳ |
| rental_requests | 0 | user, room, message, status và timestamps | Chỉ chuyển yêu cầu còn liên quan sau xác nhận người gửi, người nhận và consent. Nếu thiếu listing, moveIn hay liên hệ hợp lệ thì giữ archive và yêu cầu gửi lại |

**Kết luận dữ liệu.** Bốn dòng phòng chứng minh database local có dữ liệu. Chưa xác định chủ, mục đích sử dụng, môi trường production hoặc bản sao khác. Audit suy ra schema từ Java và SQL, COUNT chỉ xác nhận tên bảng và số dòng. Cần snapshot metadata cột thực tế, loại dữ liệu, index, FK, collation, timezone, trigger và lịch sử schema trước khi viết mapping. Không dùng mockData.ts, review giả, tài khoản demo hay ảnh chưa xác định quyền làm inventory production.

### Trình tự đề xuất sau khi duyệt

1. **F0 bảo toàn.** Chụp Git refs và bundle lịch sử, archive có mã hóa cả working tree tracked, untracked, binary, file ignore quan trọng và diff staged/unstaged kèm manifest. Loại cache tái tạo, bảo vệ file cấu hình riêng. Đặt ngoài repo, kiểm checksum, thử mở và dựng lại trên thư mục cô lập. Tránh reset, clean, stash phá luồng hoặc ghi đè worktree đang làm. Sau backup tạo checkout riêng trên baseline được người dùng xác nhận có đủ file.
2. **Thu hồi thông tin nhạy cảm.** Coi credential literal trong application.properties đã track, mật khẩu seed trong DataInitializer, khóa JWT và giá trị mock như thông tin có thể đã lộ. Kiểm phạm vi sử dụng và lịch sử bằng scan che giá trị, rotate credential thật theo thứ tự tạo mới → chuyển consumer → xác nhận → revoke cũ, thu hồi session cũ. Bỏ seed tự khởi động trong môi trường thực, cấm mặc định fallback. Nếu cần rewrite history phải có phê duyệt riêng và phối hợp mọi clone. Không khởi động legacy để kiểm tra DB vì initializer có thể ghi dữ liệu.
3. **Config.** Backend cũ sau phê duyệt riêng nhận SPRING_DATASOURCE_URL, SPRING_DATASOURCE_USERNAME, SPRING_DATASOURCE_PASSWORD qua runtime. Nest dùng DATABASE_URL, MIGRATION_DATABASE_URL, JWT_PRIVATE_KEY, JWT_PUBLIC_KEY, REFRESH_PEPPER, DATA_KEY_REF, STORAGE_ENDPOINT, STORAGE_BUCKET, GEOCODER_KEY, ROUTING_KEY, AI_PROVIDER_KEY qua secret manager theo môi trường và quyền tối thiểu. Credential storage ưu tiên workload identity. Browser chỉ nhận NEXT_PUBLIC_API_BASE và URL style hoặc token public hạn chế. File .env.example chỉ tên biến và placeholder. Ignore env local, kiểm schema lúc boot, redact log, phân quyền CI theo môi trường.
4. **Backup database trước mọi chuyển đổi.** DBA xác nhận tất cả nguồn và writer. Tạo consistent snapshot phù hợp engine, gồm schema, data, trigger, view, routine, event và mốc binlog nếu cần. Backup object store nếu có, mã hóa, lưu bản ngoài máy, hạn chế người đọc và ghi nhận checksum. Restore trên instance cô lập tắt outbound/job, đối chiếu count, FK, tổng tiền, encoding tiếng Việt và thời gian. Khóa bước tiếp nếu restore không đạt hoặc thiếu chủ dữ liệu.
5. **Phân loại.** Chủ dữ liệu xác nhận môi trường, seed, dữ liệu thật, nguồn hợp pháp và chủ của từng khu. Nếu xác nhận chỉ demo, dựng target trống và giữ archive. Nếu có dữ liệu thật, chọn tập được phép chuyển, lập biên bản mapping. PII không cần thiết để ngoài target. Mọi giá trị mơ hồ vào quarantine có reason và người xử lý. Thiếu owner chặn publish, không gán mặc định admin.
6. **Dry run.** Extract read-only từ bản sao đã duyệt sang staging cách ly, chuẩn hóa Unicode, username collision, timezone, money, diện tích, status theo enum thực tế. Nạp users → hồ sơ → properties → rooms → draft → tương tác có consent. Upsert theo legacy_links và checksum, một transaction mỗi batch. Chạy lại cùng snapshot tạo 0 bản sao. Báo cáo từng bảng theo source = imported + archived + quarantined + excluded đã duyệt, đếm nguồn distinct khi một phòng sinh nhiều đối tượng. Tổng tiền khớp theo tập đã duyệt, 0 orphan và 0 grant ADMIN kế thừa.
7. **Cutover.** Phê duyệt mapping, xử lý hết chênh lệch, chụp backup cuối và đóng băng writer cũ nếu có. Nhập delta theo snapshot đối chiếu ID và checksum, kiểm chéo thủ công bốn phòng nếu còn trong nguồn. Shadow read trên dữ liệu cho phép, chạy smoke riêng, mở theo feature flag cho nhóm nhỏ rồi mở rộng. Một nguồn ghi tại một thời điểm, tránh dual write.
8. **Rollback.** Khi sai quyền, mất dữ liệu, giá sai hoặc lỗi vượt gate, dừng ghi mới, snapshot delta và audit PostgreSQL, chuyển về bản web an toàn đã xác minh hoặc trang bảo trì read-only. Spring Boot cũ đang có blocker compile, không coi nó là rollback runtime đã sẵn sàng. Phục hồi PostgreSQL theo điểm đã diễn tập, đối soát lại write mới bằng idempotency key trước mở ghi. Chỉ quay về writer cũ nếu đã có bản chạy được và map ngược được phê duyệt. Giữ backend cũ và MySQL để đối soát. Mọi quyết định ngừng lưu trữ cần phê duyệt riêng.

Bước kiểm chứng kỹ thuật phải bao gồm truy vấn theo radius, bbox và điều kiện song song trong cùng transaction. Dùng catalog của database để kiểm extension được cài và quyền của migration role trong cả database tạm. Khi chưa restore thử thành công, giữ cổng chuyển đổi đóng.

## 18. Implementation Roadmap

Thứ tự đề xuất là F0 → F1 → F2 → F3 → F4 → F5 → F6 → F7 → F8 cho P0, sau đó F9 → F10 cho P1, F11 và F12 cho P2, F13 cho P3. Các đường dẫn dưới đây là dự kiến sau duyệt. **M** là api/src/modules, **W** là frontend/src, **D** là api/prisma. Mỗi module bao gồm controller, DTO, service và repository tương ứng mục 8. Mỗi phase có thể chạy trên snapshot schema của phase trước cùng fixtures cô lập trong CI. Fixture chỉ phục vụ test. Mỗi cổng phải có kết quả pass hoặc quyết định thay đổi thiết kế được ghi nhận.

| Phase, mục tiêu và phụ thuộc | Scope và việc cần làm | File dự kiến | Acceptance và test độc lập | Definition of Done và rủi ro |
|---|---|---|---|---|
| F0 · Bảo toàn, sau phê duyệt | Xác nhận baseline, kiểm kê writer và 4 phòng, backup/restore, xử lý credential và xác nhận Q1–Q4 trước phần liên quan | docs/inventory.md, docs/restore-runbook.md, .gitignore, .env.example, cấu hình legacy qua thay đổi riêng được duyệt | Khôi phục working tree đủ untracked, đối chiếu checksum, restore MySQL cách ly và count, scan che secret | Có manifest, chủ dữ liệu ký phân loại hoặc quarantine, quyền truy cập backup và rollback owner. Rủi ro bỏ sót frontend chưa track |
| F1 · Nền kỹ thuật, cần F0 | Khởi tạo API song song, Compose dev, PostGIS spike, pin Prisma và pnpm, CI, health nội bộ, error/log, DTO và OpenAPI | api/package.json, api/src/main.ts, api/src/common/, D/schema.prisma hoặc contract tương ứng phiên bản, D/migrations/, compose.yaml, .github/workflows/ci.yml, frontend/package.json | Jest health, DB trống migrate lên đúng, introspection không drift, EXPLAIN radius và test transaction rollback, generate client typecheck | CI xanh trên checkout sạch, ma trận version và restore ghi lại. Rủi ro provider thiếu extension hoặc lockfile lệch |
| F2 · Phiên và hồ sơ đa role, cần F1 và Q3 | Identity, grants, authVersion, session, CSRF, MFA admin, apply/verify/lock, auth UI thật và role switch | M/identity/, M/landlords/, D/migrations/identity/, W/shared/api/, W/app/(auth)/, W/features/identity/, api/test/auth.e2e-spec.ts | Register chứa role bị chặn, username chứa admin chỉ TENANT, verify cấp thêm L, refresh replay, hai tab, khóa và self-review bị chặn. Playwright reload và logout | U1 và phần identity A1 qua trình duyệt đến DB, audit truy được. Rủi ro SSR và cookie domain |
| F3 · Khu, phòng và địa danh, cần F2, Q1/Q2 | Property, room, amenity, university, campus, admin nhập có nguồn, dashboard chủ tối thiểu, location adapter | M/inventory/, M/places/, D/migrations/inventory/, W/features/inventory/, W/app/(owner)/, W/app/(ops)/admin/truong/ | Hai khu cùng code phòng thành công, trùng trong một khu thất bại, owner B thử CRUD của A bị chặn. Alias tiếng Việt, campus inactive và điểm sai trên PostGIS | L1 phần inventory và A2 phần campus có vertical slice. Rủi ro tọa độ sai, thiếu nguồn và lộ vị trí |
| F4 · Đăng và kiểm duyệt, cần F3, Q4/Q5 | Lifecycle tin, phí và bằng chứng, media, dashboard duyệt, gỡ tin, audit và hạn đăng | M/publishing/, M/operations/, D/migrations/publishing/, W/features/listings/, W/features/moderation/, W/app/(owner)/chu-tro/tin/ | Upload sai file, đổi asset chủ khác, hai draft đồng thời, duyệt version cũ, hết hạn bằng fake clock, sửa phí khiến tin qua duyệt lại, public detail chỉ sau approve | Một phòng đăng thật được chủ xem và admin duyệt trên staging, truy audit được với blob hợp lệ. Rủi ro quên ẩn tin khi sửa khu |
| F5 · Search và cost, cần F4 | Nest search, shared eligibility, PostGIS, geocoding, compare, phí, ranking v1, map endpoint | M/discovery/, D/sql/search/, D/migrations/spatial-indexes/, api/test/search.e2e-spec.ts | Test geodesic, đường biên bbox và radius, cursor, phòng ẩn, usage thiếu/0, Decimal, tie và cùng bộ lọc cho campus/map. Kịch bản tải mục 1 | Contract có fixtures hồi quy, đạt p95 hoặc hoãn mở rộng tập dữ liệu. Rủi ro join trùng và sort trước lọc tổng |
| F6 · Marketplace web, cần F5 | Tokens, home SSR, explorer, detail, compare, URL filters, permission GPS và map fallback. Bỏ phụ thuộc mock ở các route mới | W/app/(public)/, W/shared/ui/, W/features/search/, W/features/cost/, W/app/layout.tsx, frontend/e2e/discovery.spec.ts | Playwright 360/768/1280, keyboard, denied GPS, offline tile, empty, timeout, SEO khi tin ẩn, so sánh có phí chưa biết, kiểm no-store | U2 và phần xem/compare U3 qua browser → API → PostGIS. Production build không import mock. Rủi ro stale cache và bundle map nặng |
| F7 · Tương tác và xử lý vi phạm, cần F6 | Favorites, contact, hẹn, yêu cầu, báo cáo, dashboard hai phía, queue, audit, quality và thống kê admin | M/engagement/, M/operations/, D/migrations/engagement/, W/features/viewings/, W/features/requests/, W/app/(tenant)/, W/app/(ops)/, frontend/e2e/marketplace.spec.ts | Race hai lịch giao nhau, retry cùng key, stale If-Match, phòng đổi OCCUPIED trong lúc confirm, owner B không thấy liên hệ, report ẩn ngay, admin totals khớp | U3–U4, L2, A1–A2 và E2E nhiều chủ đạt. Rủi ro xung đột lịch và lạm dụng contact |
| F8 · Chuyển dữ liệu và phát hành P0, cần F7, Q6/Q7 và phê duyệt cutover | Thử import theo mục 17 nếu được phép, hardening, kiểm production config, restore, observability, canary và diễn tập dừng ghi | api/tools/import-legacy/, docs/cutover.md, docs/reconciliation.md, .github/workflows/release.yml, frontend/e2e/smoke.spec.ts | Chạy lại snapshot hai lần, count/hash và tiền khớp, 0 sai quyền, backup restore đạt RPO/RTO, test ngắt DB/storage và recovery, rollback trên staging | Biên bản nghiệm thu P0, owner trực sự cố và quyết định go/no-go. Rủi ro fallback cũ không chạy hoặc dữ liệu thật chưa đủ |
| F9 · TroAI, cần F8, Q8 | Provider adapter, intent, campus, tool registry, turn state, deterministic rendering, consent và UI | M/assistant/, D/migrations/conversations/, W/features/troai/, W/app/(tenant)/troai/, api/test/assistant/ | Tập câu tiếng Việt gồm HUTECH, phủ định, 3 triệu, nhiều lượt, injection, thiếu phí, hết quota, tin vừa ẩn. So kết quả với search trực tiếp và test provider thật trong staging có consent | T1 qua bộ grounding và budget. Feature flag tắt trả luồng thủ công. Rủi ro ambiguous campus, latency và cost |
| F10 · Hiệu quả tin, cần F7 và consent analytics, có thể trước F9 | Event, dedup lượt xem, dashboard chủ, kiểm chất lượng funnel và baseline pilot | M/analytics/, D/migrations/events/, W/features/analytics/, api/test/metrics.spec.ts | Replay, bot, self-view, đổi múi giờ, save/un-save, period boundary, hai owner. So count với fixture SQL | L3 khớp bộ sự kiện chuẩn, thống nhất định nghĩa và privacy. Rủi ro view giả và dữ liệu ít |
| F11 · Multi-location, cần F5, F9 và Q9 | Matrix, time ranking, tối ưu nhiều điểm, consent, provider fallback và quota | M/places/routing/, M/discovery/ranking/, W/features/search/destinations/, api/test/routing.spec.ts | So brute force tập nhỏ với weighted và minimax, partial matrix, unreachable, consent off, quota, lỗi timeout | T2 phần đa điểm giải thích được từng chặng, không nhầm đường chim bay. Rủi ro chi phí theo số cặp |
| F12 · Alert và tối ưu, cần F8, Q9 | Saved search, in-app, outbox, watermark. Benchmark pgvector khi có corpus và so với filter chuẩn. Chỉ đưa Redis/BullMQ vào nếu có số đo | M/alerts/, D/migrations/preferences/, W/features/notifications/, api/test/alerts.spec.ts, docs/relevance-eval.md | Hai job đồng thời, retry sau crash, tắt consent, tin ẩn trước gửi, đo recall@10, latency và giá. Restore thử có extension nếu chọn | T2 phần thông báo đạt dedup và unsubscribe. Có quyết định go/no-go riêng cho vector. Rủi ro spam và stale embedding |
| F13 · Sau thuê, cần PRD mới và Q10 | Chốt eligibility Review, hợp đồng, hóa đơn, điện nước và doanh thu. Lập domain tài chính, retention và mapping từ archive trước xây dựng | docs/after-rental-prd.md, docs/billing-mapping.md, dự kiến M/reviews/, M/contracts/, M/invoices/, M/revenue/ | Walkthrough chứng cứ, test đối soát số tiền và kỳ hóa đơn trên bản sao đã duyệt, kiểm quyền tài chính riêng | Chỉ nghiệm thu thiết kế mở rộng khi có owner nghiệp vụ và test plan. Rủi ro dùng sai lịch sử, gian lận review và sai lệch tài chính |

### Gate phát hành và rollback từng phase

- **Definition of Done chung.** Owner sản phẩm ký acceptance theo ID story, PR review, lint, typecheck, Jest và Playwright liên quan đạt trên môi trường cô lập, OpenAPI và generated type khớp, migration forward-compatible và restore test đạt nếu có DB delta. Kiểm logging không lộ secret, responsive và authorization. Đính kèm test report, trace đã lọc, migration version và feature flag rollback. Lỗi mất dữ liệu, sai owner hoặc fact vô căn cứ chặn release liên quan.
- **Chạy độc lập.** Dùng factory test tạo hai owner, một tenant kiêm owner, một tenant khác, một admin, hai cơ sở trùng alias, phòng cùng mã khác khu, trạng thái đủ/thiếu phí và lịch chồng. Kiểm thử bằng DB mới riêng từng job và clock cố định. External adapters dùng contract fixtures trong test và smoke với sandbox đã cấp quyền. Mỗi phase kết thúc bằng demo luồng từ UI hoặc Swagger trên dữ liệu của môi trường đó.
- **Triển khai.** Expand schema trước, app đọc tương thích hai version, backfill theo batch, chuyển traffic từng bước, giữ compatibility tới hết cửa sổ quay lui. Khi phase hỏng, tắt feature, quay về artifact gần nhất đã chứng minh chạy được và giữ dữ liệu mới để đối soát. F0–F1 lỗi thì dừng trước thay đổi hệ thống cũ.
- **Điều kiện E2E sản phẩm.** Chủ gửi đăng ký → admin duyệt → chủ tạo khu, phòng, tin và ảnh → admin duyệt → người thuê tìm theo campus → xem chi phí và đặt lịch → chủ xác nhận → người thuê thấy lịch → chủ đổi đã thuê → search/map/detail/contact không còn nhận tin và lịch được cập nhật. Lặp với chủ thứ hai và ID hoán đổi. P1 chạy thêm câu HUTECH trên cùng inventory và đối chiếu từng thẻ với API.

### Ma trận theo dõi phạm vi nghiệm thu

| User story | Nhóm API và giao diện chính | Bằng chứng qua cổng |
|---|---|---|
| U1, A1 | auth, me, admin/users, admin/landlords, admin/listings, admin/reports | F2 + F4 + F7 kiểm grants, xét duyệt và ẩn tin |
| U2, U3 | campuses, listings/search, listings/map, cost, compare, me/favorites | F5–F7 kiểm một Filter, cùng mức tiền và tin quá hạn |
| U4, L2 | contact, appointments, requests, reports, owner/rooms | F7 kiểm đồng thời và E2E F8 qua hai tài khoản khác chủ |
| L1, A2 | owner/properties, rooms, listings/media, admin/universities, campuses, quality, audit, stats | F3–F4 và F7 kiểm quyền, nguồn, moderation và số liệu |
| T1, L3 | ai/conversations, views, owner/stats | F9–F10 kiểm fact và conversion theo owner |
| T2, R1 | routes/estimate, me/searches, me/notifications. Review cần contract P3 | F11–F13 kiểm consent, dedup và eligibility đã phê duyệt |

## 19. Open Questions and Risks

### Quyết định chờ duyệt

| Mã và người quyết định đề xuất | Cần quyết định | Giả định áp dụng trong thiết kế và hệ quả nếu đổi |
|---|---|---|
| Q1 · Product và vận hành | Ra mắt ở tỉnh/thành, trường và campus nào? Nguồn danh mục, người kiểm, quy mô inventory tối thiểu? | Pilot một địa bàn, một tập campus đã kiểm duyệt. HUTECH chỉ là ca sử dụng mẫu. Mở rộng cần nguồn bổ sung và anchor riêng |
| Q2 · Product, chủ trọ và privacy | Độ chính xác điểm công khai, điều kiện mở số liên hệ, địa chỉ xem phòng, quota và thời gian giữ quyền liên hệ? | Điểm gần đúng, contact sau login và consent, địa chỉ hẹn trao đổi qua liên hệ. Nếu yêu cầu địa chỉ sau xác nhận cần DTO và audit riêng |
| Q3 · Identity và Trust | Username, email hay OTP? Ai cấp ADMIN đầu tiên, xác minh chủ bằng gì, kênh recovery và quy trình cho người chưa thành niên? | Username/password, xét duyệt thủ công có audit, MFA cho admin. Chưa lưu ảnh giấy tờ. Nếu KYC bắt buộc cần kho tài liệu, chính sách truy cập và xóa riêng |
| Q4 · Product | Cho thuê cả phòng hay theo giường? Một phòng được mở bao nhiêu tin, có cho đặt trước ngày trống, xác nhận lịch trùng giữa hai phòng cùng chủ, xử lý lịch cũ khi ẩn? | Một phòng, một tin mở, khóa lịch theo phòng, nhận khách khi có sẵn. Nếu cần khóa theo nhân viên phải thêm resource calendar và exclusion khác |
| Q5 · Product và moderation | Phí nào bắt buộc, điện nước có bậc thang, cọc, chia nhóm và badge theo fact ra sao? Bao lâu tin hết hạn, ai xác minh, SLA duyệt và kháng nghị? | Đơn giá phẳng, báo riêng khoản thiếu, mọi sửa đổi quan trọng duyệt lại, 30 ngày đề xuất. Giá bậc thang cần bảng tier và bộ kiểm thử riêng |
| Q6 · Chủ dữ liệu và DBA | Bốn phòng local thuộc ai, có phải seed? Có MySQL, file hoặc backup thật ở nơi khác? Hợp đồng nào còn hiệu lực? | Giữ nguồn, quarantine chưa rõ. Cần người xác nhận từng mapping, thời điểm đóng ghi và RPO/RTO |
| Q7 · Product, pháp chế và hạ tầng | Thời gian lưu theo loại, quyền xóa, consent, provider được phép, region, license bản đồ, SLO, ngân sách và quy trình xử lý report? | Các TTL là đề xuất kỹ thuật. Chốt trước dữ liệu thật, thêm kiểm tra retention, điều khoản provider và quy trình hỗ trợ |
| Q8 · Product và AI | TroAI cần ngay ngày launch, cho khách dùng hay chỉ tài khoản? Nhà cung cấp nào, chi phí mỗi lượt, thời gian lưu chat và benchmark? | P1 cho tenant đã consent, giới hạn theo mục 14. Nếu bắt buộc launch, đợi cả F9 trước phát hành public |
| Q9 · Product và Growth | Cần ETA theo phương tiện nào, giới hạn số điểm, kênh/tần suất alert, tiêu chí chọn vector? | Đi bộ/ô tô khi provider hỗ trợ, tối đa ba đích, thông báo in-app. Xe máy cần provider và mode riêng. Vector chỉ bật sau A/B và kiểm privacy |
| Q10 · Product, vận hành và tài chính | Review dựa trên xem thực tế hay thuê thực tế? Có cần hợp đồng, hóa đơn, thanh toán, doanh thu, cộng tác viên hay đồng quản lý? | Chờ PRD P3. Đổi tiêu chí review có thể đổi FK và điều kiện unique. Đồng quản lý cần membership và phân quyền theo khu |

### Risk register

| Rủi ro và tín hiệu | Mức đề xuất | Kiểm soát, phản ứng và owner |
|---|---|---|
| Mất thay đổi chưa commit, snapshot thiếu 4 phòng hoặc phát hiện production khác | Nghiêm trọng | Tech lead và DBA dừng import, kiểm manifest và restore trên bản sao, mở lại quyết định Q6 |
| Credential cũ còn dùng, grants stale hoặc đọc chéo chủ | Nghiêm trọng | Security xoay secret, revoke session, chặn traffic liên quan, kiểm audit, chạy suite IDOR trước mở lại |
| Tin lừa đảo, vị trí sai, ảnh chứa PII hoặc báo hết phòng tăng | Cao | Trust ưu tiên queue, ẩn tin rủi ro có audit, yêu cầu xác nhận lại, theo dõi tỷ lệ tái phạm |
| Chi phí hiển thị thiếu hoặc nhầm ngân sách | Cao | Product bắt buộc nhãn tiền thuê và tổng, hỏi lại, kiểm parity mọi channel, tắt filter tổng khi có sai số |
| Thiếu nguồn trường, geocoder trả sai, bản đồ hoặc routing vượt quota | Cao | Places khóa campus lỗi, quay về chọn tay/list, quota và cảnh báo chi phí theo ngày |
| AI sinh fact thiếu nguồn, prompt injection hoặc lộ PII | Nghiêm trọng | AI lead tắt flag, phục vụ search thường, rà evidence đã lọc và thêm regression case |
| Latency do spatial join và ranking trước pagination | Trung bình | Backend đo query plan và pool, tối ưu index và projection, giảm phạm vi tùy chọn sau khi thông báo cho người dùng |
| Ít tin thỏa hoặc không có người trực duyệt | Cao | Vận hành chốt địa bàn hẹp, đo tỷ lệ zero-result và tuổi queue, trì hoãn mở rộng đến khi đủ inventory đã duyệt |
| Hai hệ thống lệch dữ liệu, backend cũ lỗi compile | Cao | Release owner duy trì một writer, canary và safe mode read-only, phục hồi theo snapshot kèm delta đã đối soát |

## 20. Standalone Implementation Summary

**Trọ Ơi** là marketplace thuê trọ dài hạn cho nhiều chủ. Tenant tìm phòng theo giá, diện tích, tiện ích, GPS hoặc campus, xem map, so sánh tổng tháng, lưu, liên hệ, hẹn và gửi yêu cầu. Landlord có nhiều khu và phòng, chịu trách nhiệm trạng thái tài sản, điều kiện thuê, ảnh và lịch. Admin nền tảng xác minh chủ, duyệt tin, xử lý vi phạm, quản lý campus, data quality và audit. Một user có thể đồng thời là TENANT và LANDLORD. Chỉ quy trình đặc quyền mới cấp ADMIN.

**Hiện trạng và dữ liệu.** manageRoom có Next.js App Router dùng mock và localStorage, Spring Boot Java 17 đang refactor JDBC dở dang với dependency thiếu, MySQL local có 4 dòng rooms và 0 dòng ở users, contracts, invoices, rental_requests. Nguồn gốc bốn phòng và môi trường khác còn cần xác minh. Git có 15 modified, 10 deleted, 84 untracked trước báo cáo. Bảo toàn working tree, Spring Boot và MySQL, xoay credential, backup và restore thử trước chuyển đổi. Chỉ nhập dữ liệu được duyệt, gán chủ đã xác minh, tạo draft và đối soát. Không suy ra ADMIN từ quyền cũ hoặc username.

**Kiến trúc đích.** Giữ nền frontend, Nunito và màu teal/kem. Dùng pnpm, Tailwind, shadcn, React Hook Form, Zod, TanStack Query, MapLibre. Xây api/ riêng bằng NestJS Modular Monolith, Swagger REST /api/v1, Prisma với PostgreSQL/PostGIS, object storage private, Docker Compose, GitHub Actions, Jest và Playwright. Kiểm tra version Prisma với geography, dùng SQL migration có kiểm soát, bind parameters, GiST và ST_DWithin. Không cần vector để ra mắt tìm kiếm theo trường.

**Quy tắc cốt lõi.** User → LandlordProfile → Property → Room → Listing. Kiểm quyền theo chuỗi owner trên server, khóa transaction, version và audit. Một tin mở mỗi phòng, tin đã duyệt chỉ công khai khi chủ active đã xác minh, phòng trống, tin còn hạn và có ảnh, điểm phù hợp. Khi đã thuê thì loại khỏi mọi luồng. Cookie access JWT và refresh xoay vòng, CSRF, quyền riêng theo object. Dùng VND chính xác, tách cọc, tiền thuê, phí đơn vị, phí một lần, khoản chưa biết và bằng chứng. Map chỉ công bố vị trí gần đúng. Cự ly đường chim bay và thời gian theo tuyến có nhãn riêng.

**TroAI.** Intent có schema, chọn đúng campus, hỏi rõ ngân sách thuê hay tổng và must/prefer. Tool chỉ đọc kết quả hợp lệ, server tính phí và spatial distance, hard filters trước weighted scoring, giải thích dựa trên ID, version và fact. Provider lỗi trả về tìm kiếm thủ công. Kiểm thử HUTECH nhiều lượt, phí thiếu, tin vừa ẩn, race lịch và truy cập chéo hai chủ.

**Thứ tự sau khi được phê duyệt.** Bảo toàn và phân loại → spike DB và contract → auth đa quyền → inventory và campus → duyệt tin → tìm kiếm và giá → giao diện thật → hẹn, yêu cầu, report → dry run, restore và pilot P0. P1 TroAI và thống kê chủ. P2 routing nhiều điểm, saved searches và alerts. P3 review có bằng chứng và tài chính theo PRD riêng. Các quyết định ưu tiên gồm khu vực pilot, mức công khai vị trí, chứng cứ xác minh, cách hiểu chi phí, xử lý bốn phòng và thời điểm mở TroAI.

**Trạng thái bàn giao** là thiết kế chờ phê duyệt. Toàn bộ đường dẫn triển khai, test, migration, backup và release gate ở trên là kế hoạch cho bước tiếp theo.
