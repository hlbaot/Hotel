import { notFound } from "next/navigation";
import { Protected } from "../../features/workspace";
import { Page } from "../../shared/ui";
const info: Record<string, [string, string][]> = {
  about: [
    [
      "Về Trọ Ơi",
      "Trọ Ơi kết nối người thuê dài hạn với chủ trọ. Bạn có thể tìm theo vị trí, ngân sách và trường học, so sánh chi phí rồi đặt lịch xem trực tiếp.",
    ],
    [
      "Cách đọc tin",
      "Nhãn DEMO cho biết dữ liệu mô phỏng. Nhãn xác minh trên tin thật cho biết tin đã qua quy trình xét duyệt. Hãy kiểm tra lại tình trạng và chi phí khi xem phòng.",
    ],
  ],
  privacy: [
    [
      "Quyền riêng tư",
      "Hệ thống dùng cookie phiên để đăng nhập. Các thông tin hồ sơ, hội thoại và lịch hẹn được giới hạn theo tài khoản tham gia.",
    ],
    [
      "Vị trí và dữ liệu tìm kiếm",
      "GPS chỉ được yêu cầu khi bạn chọn sử dụng. Tắt theo dõi hoặc nhập vị trí thủ công. Điểm công khai của khu trọ được làm tròn. Tìm kiếm đã lưu có thể tạm dừng hoặc xóa trong mục cá nhân.",
    ],
    [
      "Dịch vụ ngoài",
      "Khi dùng tìm địa chỉ, bản đồ, chỉ đường hoặc TroAI trực tuyến, nhà cung cấp được cấu hình có thể nhận địa điểm tra cứu, vùng hiển thị hoặc nội dung câu hỏi. Tránh nhập số giấy tờ và thông tin nhạy cảm.",
    ],
  ],
  terms: [
    [
      "Điều khoản sử dụng",
      "Chỉ đăng thông tin có quyền sử dụng. Cung cấp giá và trạng thái trung thực, tôn trọng lịch hẹn và quyền riêng tư của người khác.",
    ],
    [
      "Lịch xem và thuê phòng",
      "Lịch xem được xác nhận trong tài khoản. Việc thuê phụ thuộc vào hợp đồng giữa hai bên. Khoản ước tính phụ thuộc vào đơn giá và mức sử dụng.",
    ],
    [
      "Kiểm duyệt",
      "Tin sai thông tin, hình ảnh vi phạm và hành vi quấy rối có thể bị báo cáo để quản trị viên xem xét.",
    ],
  ],
  contact: [
    [
      "Liên hệ",
      "Mở trang chi tiết phòng, chọn Nhắn chủ trọ để trao đổi trực tiếp. Nếu thông tin có dấu hiệu sai lệch, chọn Báo cáo tin để gửi quản trị viên.",
    ],
  ],
  help: [
    [
      "Trợ giúp",
      "Chọn Tìm phòng, nhập tên khu vực hoặc tìm gần trường rồi chọn đúng cơ sở. Dùng bộ lọc để giới hạn tiền thuê hoặc tổng chi phí.",
    ],
    [
      "Không lấy được GPS?",
      "Mở Bản đồ, chọn Nhập điểm và nhập tọa độ hoặc dùng địa chỉ khi đã cấu hình dịch vụ tra cứu.",
    ],
    [
      "Đổi lịch xem",
      "Trong Cá nhân → Lịch xem phòng, mở lịch chưa diễn ra để đổi sang khung còn trống hoặc hủy lịch.",
    ],
  ],
};
export default async function Route({
  params,
}: {
  params: Promise<{ parts: string[] }>;
}) {
  const { parts } = await params,
    path = parts.join("/");
  if (Object.hasOwn(info, path)) {
    const [[title, sub], ...other] = info[path];
    return (
      <Page title={title}>
        <div className="stack article">
          <p>{sub}</p>
          {other.map(([t, d]) => (
            <section key={t}>
              <h2>{t}</h2>
              <p>{d}</p>
            </section>
          ))}
        </div>
      </Page>
    );
  }
  const scopes: Record<string, string[]> = {
    me: [
      "",
      "profile",
      "preferences",
      "favorites",
      "compare",
      "appointments",
      "messages",
      "notifications",
      "contracts",
      "invoices",
      "settings",
      "search-history",
      "saved-searches",
    ],
    landlord: [
      "",
      "onboarding",
      "properties",
      "rooms",
      "listings",
      "appointments",
      "messages",
      "tenants",
      "contracts",
      "invoices",
      "payments",
      "analytics",
      "settings",
      "import",
    ],
    admin: [
      "",
      "users",
      "landlords",
      "properties",
      "rooms",
      "listings",
      "moderation",
      "reports",
      "reviews",
      "universities",
      "campuses",
      "appointments",
      "analytics",
      "audit-logs",
      "ai-monitoring",
      "settings",
    ],
  };
  if (
    ["discover", "assistant", "onboarding"].includes(path) ||
    (scopes[parts[0]]?.includes(parts[1] ?? "") &&
      (parts.length <= 2 ||
        (parts[0] === "landlord" &&
          ["properties", "rooms", "listings"].includes(parts[1]) &&
          parts.length <= 4)))
  )
    return <Protected parts={parts} />;
  notFound();
}
