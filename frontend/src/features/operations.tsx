"use client";
import Image from "next/image";
import { useQueryClient } from "@tanstack/react-query";
import { money, User } from "@tro/shared";
import { ArrowLeft, ArrowRight, Plus, Trash2, UploadCloud } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { localTime, useAction, useClock, useData } from "../shared/api";
import {
  amount,
  asDate,
  choice,
  Editor,
  field,
  Fields,
  fmt,
  parseForm,
  record,
  rows,
  StackRows,
  State,
  type Input,
  type RecordRow as RowData,
} from "../shared/forms";
import { Button, Empty, Pending, Sheet } from "../shared/ui";
import { Ledger } from "./ledger";
import { Amenities } from "./search";
import { Appointments, Messages } from "./tenant";
export const by = (data: RowData[] | undefined, show: (r: RowData) => string) =>
  Object.fromEntries((data ?? []).map((r) => [r.id, show(r)]));
const codeText = (r: RowData) =>
  [record(r.properties).name, r.code].filter(Boolean).join(" · ");
const labels: Record<string, string> = {
  properties: "Khu trọ",
  total: "Tất cả phòng",
  available: "Còn trống",
  occupied: "Đã thuê",
  maintenance: "Bảo trì",
  active: "Tin đang đăng",
  visits: "Lịch chờ xác nhận",
  contracts: "Hợp đồng hiệu lực",
  unpaid: "Hóa đơn chưa thu đủ",
  views: "Lượt xem",
  occupancy: "Tỷ lệ có khách",
  users: "Người dùng",
  owners: "Chủ trọ đã duyệt",
  rooms: "Phòng",
  listings: "Tin công khai",
  reports: "Báo cáo mới",
  appointments: "Cuộc hẹn",
  pending: "Tin chờ duyệt",
  toolCalls: "Lượt gọi công cụ",
};
export function Stats({ admin = false }: { admin?: boolean }) {
  const summary = useData<
    Record<string, number | { month: string; amount: number }[]>
  >((admin ? "admin" : "landlord") + "/stats");
  const monthly = admin ? [] : summary.data?.monthly;
  const analytics = useData<{ month: string; users: number }[]>(
    "admin/analytics",
    undefined,
    admin,
  );
  const points = admin
    ? analytics.data?.map((r) => ({ month: r.month, amount: r.users }))
    : Array.isArray(monthly)
      ? [...monthly].reverse()
      : [];
  return (
    <Pending
      loading={summary.isLoading}
      error={summary.error}
      retry={summary.refetch}
    >
      <div className="stack">
        <div className="metrics">
          {Object.entries(summary.data ?? {})
            .filter(([k, v]) => labels[k] && typeof v === "number")
            .map(([k, v]) => (
              <div className="metric" key={k}>
                <p>{labels[k]}</p>
                <b>
                  {String(v)}
                  {k === "occupancy" ? "%" : ""}
                </b>
              </div>
            ))}
        </div>
        <div className="panel stack">
          <h2>
            {admin ? "Tài khoản mới theo tháng" : "Số tiền đã thu theo tháng"}
          </h2>
          <p>
            {admin
              ? "Tổng theo tháng tạo tài khoản"
              : "Chỉ tính các khoản đã ghi nhận, đơn vị đồng."}
          </p>
          {points?.length ? (
            <div style={{ height: 286, minWidth: 0, width: "100%" }}>
              <ResponsiveContainer>
                <BarChart
                  data={points}
                  margin={{ left: 0, right: 7, bottom: 0, top: 10 }}
                >
                  <CartesianGrid strokeDasharray="4 6" vertical={false} />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis
                    width={58}
                    fontSize={12}
                    tickFormatter={(v) =>
                      admin ? v : (v / 1e6).toFixed(1) + " tr"
                    }
                  />
                  <Tooltip />
                  <Bar
                    name={admin ? "Tài khoản" : "Đã thu"}
                    dataKey="amount"
                    fill="var(--brand)"
                    radius={[7, 7, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty
              title={
                admin ? "Chưa có tài khoản mới" : "Chưa ghi nhận khoản thu"
              }
            />
          )}
        </div>
      </div>
    </Pending>
  );
}
export function OwnerPanel({ path, viewer }: { path: string; viewer: User }) {
  const [, zone, section, key] = path.split("/"),
    base = zone + "/" + section;
  const router = useRouter();
  const items = useData<RowData[]>(
    base,
    undefined,
    ["properties", "rooms", "listings", "tenants"].includes(section),
  );
  const rooms = useData<RowData[]>(
    "landlord/rooms",
    undefined,
    section === "listings",
  );
  const props = useData<RowData[]>(
    "landlord/properties",
    undefined,
    section === "rooms",
  );
  if (!section || section === "analytics") return <Stats />;
  if (section === "settings")
    return (
      <div className="panel stack">
        <h2>Hồ sơ chủ trọ</h2>
        <p>
          {viewer.name} · {viewer.email}
        </p>
        <State value={viewer.landlord} />
        <Link href="/me/profile" className="textLink">
          Cập nhật hồ sơ
        </Link>
        <Link className="textLink" href="/me/settings">
          Thông báo và phiên
        </Link>
      </div>
    );
  if (section === "import") return <ImportPanel />;
  if (section === "messages") return <Messages viewer={viewer} />;
  if (section === "appointments") return <Appointments owner />;
  if (["contracts", "invoices", "payments"].includes(section))
    return <Ledger section={section} owner />;
  const roomOptions = by(rooms.data, codeText);
  const propFields: Input[] = [
    field("name", "Tên khu trọ"),
    field("city", "Tỉnh, thành phố"),
    field("district", "Quận, khu vực"),
    field("address", "Địa chỉ đầy đủ"),
    { ...field("lat", "Vĩ độ", "number"), min: -90, max: 90, step: "any" },
    { ...field("lon", "Kinh độ", "number"), min: -180, max: 180, step: "any" },
    field("description", "Giới thiệu", "textarea", true),
    field("rules", "Nội quy", "textarea", true),
  ];
  const fees = {
    electricity: "Điện / kWh",
    water: "Nước / m³",
    internet: "Internet",
    management: "Quản lý",
    parking: "Giữ xe / chiếc",
    other: "Phí khác",
  };
  const roomFields: Input[] = [
    choice(
      "property_id",
      "Khu trọ",
      by(props.data, (v) => fmt(v.name)),
    ),
    field("code", "Mã phòng"),
    choice("kind", "Loại phòng", {
      "Phòng trọ": "Phòng trọ",
      Studio: "Studio",
      "Căn hộ mini": "Căn hộ mini",
    }),
    {
      ...field("area", "Diện tích (m²)", "number"),
      step: 0.01,
      min: 1,
      max: 9999,
    },
    amount("rent", "Giá thuê (đ/tháng)"),
    amount("deposit", "Cọc (đ)", true),
    choice("status", "Tình trạng", {
      AVAILABLE: "Có thể cho thuê",
      MAINTENANCE: "Bảo trì",
      UNAVAILABLE: "Ngưng cho thuê",
    }),
    ...Object.entries(fees).map(([k, t]) => amount(k, t + " (đ)", true)),
  ];
  const newListing = [
    choice("room_id", "Phòng", roomOptions),
    field("title", "Tiêu đề tin"),
    field("description", "Mô tả", "textarea"),
    field("available", "Có thể thuê từ", "date", true),
  ];
  const setName: Record<string, string> = {
    properties: "khu trọ",
    rooms: "phòng",
    listings: "tin đăng",
  };
  const list = items.data ?? [];
  const selected = key ? list.find((r) => r.id === key) : undefined;
  function go(item: RowData) {
    router.push("/" + base + "/" + item.id);
  }
  const fresh = key === "new",
    restricted =
      (section === "listings" && !rooms.data?.length) ||
      (section === "rooms" && !props.data?.length);
  return (
    <Pending
      loading={items.isLoading || rooms.isLoading || props.isLoading}
      error={items.error ?? rooms.error ?? props.error}
      retry={items.refetch}
    >
      {section === "tenants" ? (
        <StackRows data={list}>
          {(r) => (
            <>
              <h3>{fmt(r.name)}</h3>
              <p>{fmt(r.email)}</p>
              <Link href="/landlord/contracts" className="textLink">
                Quản lý hợp đồng
              </Link>
            </>
          )}
        </StackRows>
      ) : key && !fresh && !selected ? (
        <Empty title="Không có quyền hoặc đã lưu trữ" />
      ) : fresh && restricted ? (
        <Empty
          title={
            section === "listings"
              ? "Cần có phòng trước khi đăng tin"
              : "Bạn chưa có khu trọ"
          }
        >
          <Link
            className="btn primary"
            href={
              section === "listings"
                ? "/landlord/rooms/new"
                : "/landlord/properties/new"
            }
          >
            {section === "listings" ? "Tạo phòng" : "Tạo khu trọ"}
          </Link>
        </Empty>
      ) : key ? (
        <div className="stack">
          <Link href={"/" + base} className="textLink row">
            <ArrowLeft />
            Quay lại danh sách
          </Link>
          <InventoryForm
            key={path + fmt(selected?.updated)}
            data={selected}
            base={base}
            fields={
              section === "properties"
                ? propFields
                : section === "rooms"
                  ? roomFields
                  : fresh
                    ? newListing
                    : newListing.slice(1)
            }
            section={section}
            go={go}
          />
          {selected && section === "rooms" && <TimeSlots room={selected} />}
          {selected && section === "listings" && (
            <ListingMedia listing={selected} />
          )}
        </div>
      ) : (
        <div className="stack">
          <div className="row wrapLine">
            <Link className="btn primary" href={"/" + base + "/new"}>
              <Plus />
              Thêm {setName[section]}
            </Link>
            {section === "listings" && (
              <Link className="btn outline-btn" href="/landlord/import">
                Nhập bảng tính
              </Link>
            )}
          </div>
          <StackRows data={list}>
            {(r) => (
              <>
                <div className="row between wrapLine">
                  <h3>
                    {fmt(r.title ?? r.name ?? codeText(r))}{" "}
                    {r.demo ? " · DEMO" : ""}
                  </h3>
                  {!!(r.status || r.state) && (
                    <State value={r.state ?? r.status} />
                  )}
                </div>
                {section === "listings" ? (
                  <>
                    <p>
                      {fmt(record(r.rooms).code)} ·{" "}
                      {money(Number(record(r.rooms).rent))} / tháng ·{" "}
                      {fmt(r.views, "0")} lượt xem
                    </p>
                    {!!r.reason && <p>{fmt(r.reason)}</p>}
                  </>
                ) : section === "properties" ? (
                  <p>
                    {fmt(r.district)} · {fmt(r.city)}
                  </p>
                ) : (
                  <p>
                    {money(Number(r.rent))} · {fmt(r.area)} m²
                  </p>
                )}
                {r.state !== "ARCHIVED" && (
                  <div className="row wrapLine actions">
                    <Link
                      className="btn outline-btn"
                      href={"/" + base + "/" + r.id}
                    >
                      {section === "rooms" ? "Chi tiết và lịch xem" : "Quản lý"}
                    </Link>
                    {section !== "listings" ? (
                      <Editor
                        text="Lưu trữ"
                        path={base + "/" + r.id}
                        method="DELETE"
                        variant="danger"
                        confirmText="Khu trọ hoặc phòng phải được xử lý hết các giao dịch liên quan trước khi lưu trữ."
                      />
                    ) : (
                      <Workflow listing={r} />
                    )}
                  </div>
                )}
              </>
            )}
          </StackRows>
        </div>
      )}
    </Pending>
  );
}
function InventoryForm({
  data,
  base,
  fields,
  section,
  go,
}: {
  data?: RowData;
  base: string;
  fields: Input[];
  section: string;
  go: (v: RowData) => void;
}) {
  const initial = {
    ...data,
    ...record(data?.property_locations),
    ...record(data?.pricing_details),
    available: asDate(data?.available),
    status: data?.status ?? "AVAILABLE",
  };
  const [features, set] = useState<string[]>(() =>
    section === "rooms"
      ? rows(data?.room_amenities).map((x) => fmt(x.code))
      : Array.isArray(data?.amenities)
        ? data.amenities
        : [],
  );
  const { act, busy } = useAction();
  const locked = data?.status === "OCCUPIED" || data?.state === "ARCHIVED";
  return (
    <form
      className="stack panel"
      onSubmit={(e) => {
        e.preventDefault();
        const values = parseForm(fields, new FormData(e.currentTarget));
        if (section === "rooms") {
          const {
            electricity,
            water,
            internet,
            management,
            parking,
            other,
            ...info
          } = values;
          void act<RowData>(
            base + (data ? "/" + data.id : ""),
            data ? "PATCH" : "POST",
            {
              ...info,
              amenities: features,
              fees: {
                electricity,
                water,
                internet,
                management,
                parking,
                other,
              },
            },
            "Đã lưu phòng",
            go,
          );
        } else
          void act<RowData>(
            base + (data ? "/" + data.id : ""),
            data ? "PATCH" : "POST",
            {
              ...values,
              ...(section === "properties" ? { amenities: features } : {}),
            },
            "Đã lưu",
            go,
          );
      }}
    >
      {section === "properties" && (
        <p>
          Địa chỉ đầy đủ chỉ dành cho quản lý. Điểm bản đồ công khai được làm
          tròn. Nhập tọa độ đã kiểm tra trên thực địa.
        </p>
      )}
      {section === "rooms" && (
        <p>
          Nhập đơn giá bằng đồng. Điền 0 nếu miễn phí, để trống nếu chưa rõ.
          Thay đổi phòng có thể đưa tin về bản nháp.
        </p>
      )}
      {section === "listings" && (
        <p>
          Lưu nội dung trước khi tải ảnh lên. Sửa nội dung sẽ đưa tin về bản
          nháp và cần duyệt lại.
        </p>
      )}
      <fieldset className="stack" disabled={locked}>
        <div className="cols2">
          <Fields fields={fields} initial={initial} />
        </div>
        {section !== "listings" && (
          <>
            <h3>Tiện ích</h3>
            <Amenities value={features} onChange={set} />
          </>
        )}
        <Button type="submit" disabled={busy || locked}>
          {data
            ? "Lưu thay đổi"
            : section === "listings"
              ? "Tạo bản nháp"
              : "Tạo mới"}
        </Button>
      </fieldset>
    </form>
  );
}
function TimeSlots({ room }: { room: RowData }) {
  const now = useClock();
  const fields = [
    field("starts", "Bắt đầu (giờ Việt Nam)", "datetime-local"),
    field("ends", "Kết thúc (giờ Việt Nam)", "datetime-local"),
  ];
  const slots = rows(room.slots).filter((s) => Date.parse(fmt(s.starts)) > now);
  return (
    <section className="stack panel">
      <div className="row between wrapLine">
        <h2>Khung giờ xem phòng</h2>
        <Editor
          text="Tạo khung giờ"
          path={"landlord/rooms/" + room.id + "/slots"}
          fields={fields}
        />
      </div>
      {slots.length ? (
        slots.map((s) => (
          <div key={s.id} className="row between wrapLine">
            <span>
              {localTime(fmt(s.starts))} – {localTime(fmt(s.ends))}
            </span>
            <Editor
              path={"landlord/slots/" + s.id}
              text="Gỡ khung giờ"
              method="DELETE"
              variant="danger"
              confirmText="Chỉ gỡ được khi chưa có lịch."
            />
          </div>
        ))
      ) : (
        <p>Chưa có khung giờ sắp tới</p>
      )}
    </section>
  );
}
const ops: Record<string, [string, string[]]> = {
  SUBMIT: ["Gửi duyệt", ["DRAFT", "REJECTED", "PAUSED"]],
  RENEW: ["Gia hạn", ["PUBLISHED"]],
  PAUSE: ["Tạm dừng", ["PUBLISHED"]],
  UNAVAILABLE: ["Đánh dấu hết phòng", ["PUBLISHED"]],
  ARCHIVE: [
    "Lưu trữ tin",
    ["DRAFT", "REJECTED", "PAUSED", "PENDING", "PUBLISHED"],
  ],
};
function Workflow({ listing: l }: { listing: RowData }) {
  return (
    <>
      {Object.entries(ops)
        .filter(([, v]) => v[1].includes(String(l.state)))
        .map(([action, [text]]) => (
          <Editor
            text={text}
            key={action}
            variant={
              action === "SUBMIT"
                ? "default"
                : action === "ARCHIVE"
                  ? "danger"
                  : "outline"
            }
            path={"landlord/listings/" + l.id + "/transition"}
            payload={{ action }}
            confirmText={
              action === "UNAVAILABLE"
                ? "Lịch xem tương lai sẽ bị hủy. " + fmt(l.title)
                : fmt(l.title)
            }
          />
        ))}
    </>
  );
}
export function Photos({
  listing: r,
  admin = false,
}: {
  listing: RowData;
  admin?: boolean;
}) {
  const media = rows(r.listing_media),
    [at, select] = useState(-1);
  const { act } = useAction();
  const editable = !admin && r.state === "DRAFT";
  const path = "landlord/listings/" + r.id + "/media";
  function sort(index: number, delta: number) {
    const ids = media.map((p) => p.id);
    if (delta === 0) ids.splice(index, 1);
    else {
      const copy = ids[index];
      ids[index] = ids[index + delta];
      ids[index + delta] = copy;
    }
    void act(path, "PATCH", { ids }, "Đã cập nhật thư viện ảnh");
  }
  const src = (m: RowData) =>
    fmt(m.url).startsWith("/images/")
      ? fmt(m.url)
      : "/api/v1/media/private/" + m.id;
  return (
    <>
      <div className="mediaGrid">
        {media.map((m, i) => (
          <div className="stack" key={m.id}>
            <button onClick={() => select(i)} className="mediaTile">
              <Image
                width={320}
                height={240}
                unoptimized
                loading="lazy"
                src={src(m)}
                alt={"Ảnh phòng " + (i + 1)}
              />
              {!i && <b>Ảnh bìa</b>}
            </button>
            {editable && (
              <div className="row">
                {i > 0 && (
                  <button
                    aria-label="Di chuyển trước"
                    className="icon"
                    onClick={() => sort(i, -1)}
                  >
                    <ArrowLeft />
                  </button>
                )}
                {i + 1 < media.length && (
                  <button
                    aria-label="Di chuyển sau"
                    className="icon"
                    onClick={() => sort(i, 1)}
                  >
                    <ArrowRight />
                  </button>
                )}
                <button
                  className="icon"
                  aria-label="Xóa ảnh"
                  onClick={() => {
                    if (confirm("Gỡ ảnh này?")) sort(i, 0);
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <Sheet
        title="Ảnh phòng"
        open={!!media[at]}
        onClose={() => select(-1)}
        wide
      >
        {media[at] && (
          <Image
            width={1000}
            height={750}
            unoptimized
            className="inspectPhoto"
            src={src(media[at])}
            alt="Ảnh kiểm tra"
          />
        )}
      </Sheet>
    </>
  );
}
function ListingMedia({ listing: l }: { listing: RowData }) {
  const [progress, set] = useState<number | undefined>(),
    [preview, show] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null),
    qc = useQueryClient();
  function upload(files: FileList) {
    if (!files.length || progress != null) return;
    const data = new FormData(),
      arr = Array.from(files);
    if (
      files.length + rows(l.listing_media).length > 12 ||
      arr.some(
        (f) =>
          f.size > 8388608 ||
          !["image/png", "image/webp", "image/jpeg"].includes(f.type),
      )
    )
      return toast.error(
        "Tối đa 12 ảnh JPG, PNG hoặc WebP. Mỗi ảnh tối đa 8 MB.",
      );
    arr.forEach((f) => data.append("photos", f));
    const temp = arr.map((f) => URL.createObjectURL(f));
    show(temp);
    const request = new XMLHttpRequest();
    request.open("POST", "/api/v1/landlord/listings/" + l.id + "/media");
    request.setRequestHeader("X-Trooi", "1");
    set(0);
    request.upload.onprogress = (e) => {
      if (e.lengthComputable) set(Math.round((100 * e.loaded) / e.total));
    };
    request.onloadend = () => {
      set(undefined);
      show([]);
      temp.forEach((t) => URL.revokeObjectURL(t));
      if (input.current) input.current.value = "";
      if (request.status >= 200 && request.status < 300) {
        toast.success("Đã lưu ảnh");
        void qc.invalidateQueries();
      } else
        toast.error(
          "Chưa tải được ảnh. Kiểm tra phiên, định dạng và dịch vụ lưu trữ.",
        );
    };
    request.send(data);
  }
  return (
    <div className="panel stack">
      <div className="row between wrapLine">
        <h2>Hình ảnh phòng</h2>
        <State value={l.state} />
      </div>
      {l.state === "DRAFT" && (
        <label
          className="uploadBox"
          onDrop={(e) => {
            e.preventDefault();
            upload(e.dataTransfer.files);
          }}
          onDragOver={(e) => e.preventDefault()}
        >
          <UploadCloud /> Chạm để chọn hoặc kéo ảnh vào đây
          <input
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            disabled={progress != null}
            ref={input}
            onChange={(e) => {
              if (e.target.files) upload(e.target.files);
            }}
          />
          <small>Tối đa 12 ảnh, mỗi ảnh 8 MB. Ảnh đầu tiên là ảnh bìa.</small>
        </label>
      )}
      {progress !== undefined && (
        <>
          <progress aria-label="Tải ảnh" max={100} value={progress} />
          <p>{progress === 100 ? "Đang xử lý ảnh…" : progress + "%"}</p>
          <div className="mediaGrid">
            {preview.map((u) => (
              <Image
                key={u}
                width={320}
                height={240}
                unoptimized
                src={u}
                alt="Xem trước tệp"
              />
            ))}
          </div>
        </>
      )}
      <Photos listing={l} />
      <div className="row wrapLine">
        <Workflow listing={l} />
      </div>
    </div>
  );
}
const reason = [field("reason", "Lý do quyết định", "textarea")];
const adminRead: Record<string, (r: RowData) => ReactNode> = {
  properties: (r) => (
    <>
      <h3>{fmt(r.name)}</h3>
      <p>
        {fmt(r.district)} · {fmt(r.city)}
      </p>
    </>
  ),
  rooms: (r) => (
    <>
      <h3>{codeText(r)}</h3>
      <p>
        {money(Number(r.rent))} · {fmt(r.area)} m²
      </p>
      <State value={r.status} />
    </>
  ),
  appointments: (r) => (
    <>
      <h3>{fmt(record(r.listings).title)}</h3>
      <p>{localTime(fmt(record(r.slots).starts))}</p>
      <State value={r.status} />
    </>
  ),
  "audit-logs": (r) => (
    <>
      <h3>{fmt(r.action)}</h3>
      <p>
        {localTime(fmt(r.created))} · {fmt(r.target)}
      </p>
    </>
  ),
  "ai-monitoring": (r) => (
    <>
      <h3>{fmt(r.tool)}</h3>
      <p>
        {r.success ? "Thành công" : "Lỗi"} · {fmt(r._count)} lượt ·{" "}
        {Math.round(Number(record(r._avg).elapsed))} ms
      </p>
    </>
  ),
};
export function AdminPanel({ path }: { path: string }) {
  const section = path.split("/")[2];
  const lists = useData<RowData[]>(
    "admin/" + section,
    undefined,
    !!section && !["analytics", "settings"].includes(section),
  );
  const schools = useData<RowData[]>(
    "admin/universities",
    undefined,
    section === "campuses",
  );
  const quality = useData<RowData[]>(
    "admin/quality",
    undefined,
    section === "moderation",
  );
  if (!section || section === "analytics") return <Stats admin />;
  if (section === "settings")
    return (
      <div className="stack panel">
        <h2>Cấu hình vận hành</h2>
        <p>
          Quản lý môi trường triển khai và cấu hình nhà cung cấp trong máy chủ.
        </p>
        <Link href="/me/settings" className="textLink">
          Phiên đăng nhập và thông báo
        </Link>
      </div>
    );
  const schoolFields = [
    field("name", "Tên trường"),
    field("aliases", "Tên viết tắt cách nhau bằng dấu phẩy", "tags", true),
  ];
  const campusFields = [
    choice(
      "university_id",
      "Trường",
      by(
        schools.data?.filter((x) => !x.demo),
        (r) => fmt(r.name),
      ),
    ),
    field("name", "Tên cơ sở"),
    field("address", "Địa chỉ"),
    field("source", "Nguồn HTTPS", "url"),
    { ...field("lat", "Vĩ độ", "number"), min: -90, max: 90, step: "any" },
    { ...field("lon", "Kinh độ", "number"), min: -180, max: 180, step: "any" },
    field("verified", "Đã kiểm chứng tọa độ", "checkbox", true),
  ];
  const data = (lists.data ?? []).map((r, i) => ({
    ...r,
    id: r.id ?? String(r.user_id ?? i),
  }));
  function render(r: RowData) {
    if (adminRead[section]) return adminRead[section](r);
    if (section === "users") {
      const isAdmin = rows(r.user_roles).some((v) => v.role === "ADMIN");
      return (
        <>
          <h3>{fmt(r.name)}</h3>
          <p>
            {fmt(r.email)} · {r.active ? "Đang hoạt động" : "Đã khóa"}
          </p>
          {!isAdmin && (
            <Editor
              text={r.active ? "Khóa tài khoản" : "Mở khóa"}
              method="PATCH"
              path={"admin/users/" + r.id}
              fields={reason}
              payload={{ active: !r.active }}
            />
          )}
        </>
      );
    }
    if (section === "landlords")
      return (
        <>
          <h3>{fmt(r.display)}</h3>
          <p>
            {fmt(record(r.users).email)} ·{" "}
            {fmt(record(r.users).phone, "Chưa có số điện thoại")}
          </p>
          <State value={r.state} />
          <div className="row wrapLine">
            {(r.state === "PENDING"
              ? [
                  ["VERIFIED", "Xác minh"],
                  ["REJECTED", "Từ chối"],
                ]
              : r.state === "VERIFIED"
                ? [["SUSPENDED", "Đình chỉ"]]
                : []
            ).map(([action, t]) => (
              <Editor
                key={action}
                text={t}
                path={"admin/landlords/" + r.id}
                method="PATCH"
                fields={reason}
                payload={{ action }}
              />
            ))}
          </div>
        </>
      );
    if (section === "listings" || section === "moderation")
      return (
        <>
          <div className="row wrapLine between">
            <h3>
              {fmt(r.title)} {r.demo ? "· DEMO" : ""}
            </h3>
            <State value={r.state} />
          </div>
          <p className="pre">{fmt(r.description)}</p>
          <p>
            {money(Number(record(r.rooms).rent))} ·{" "}
            {fmt(record(record(r.rooms).properties).district)}
          </p>
          <Photos listing={r} admin />
          <div className="row wrapLine">
            {(r.state === "PENDING"
              ? [
                  ["PUBLISHED", "Duyệt đăng"],
                  ["REJECTED", "Từ chối"],
                ]
              : r.state === "PUBLISHED"
                ? [["PAUSED", "Tạm ẩn"]]
                : []
            ).map(([action, t]) => (
              <Editor
                key={action}
                text={t}
                path={"admin/listings/" + r.id}
                method="PATCH"
                fields={reason}
                payload={{ action, updated: r.updated }}
              />
            ))}
          </div>
        </>
      );
    if (section === "reports" || section === "reviews") {
      const actions =
        section === "reports"
          ? r.status === "OPEN"
            ? [
                ["RESOLVED", "Đã xử lý"],
                ["DISMISSED", "Bỏ qua"],
                ["HIDE", "Ẩn tin"],
              ]
            : []
          : [
              ["APPROVED", "Duyệt"],
              ["REJECTED", "Từ chối"],
            ];
      return (
        <>
          <h3>{fmt(record(r.listings).title)}</h3>
          <p className="pre">{fmt(r.reason ?? r.body)}</p>
          <State value={r.status} />
          <div className="row wrapLine">
            {actions.map(([action, t]) => (
              <Editor
                key={action}
                text={t}
                path={"admin/" + section + "/" + r.id}
                method="PATCH"
                fields={reason}
                payload={{ action }}
              />
            ))}
          </div>
        </>
      );
    }
    if (section === "universities")
      return (
        <>
          <h3>
            {fmt(r.name)} {r.demo ? "· DEMO" : ""}
          </h3>
          <p>{Array.isArray(r.aliases) ? r.aliases.join(", ") : ""}</p>
          {!r.demo && (
            <Editor
              text="Chỉnh sửa"
              path={"admin/universities/" + r.id}
              method="PATCH"
              fields={schoolFields}
              initial={r}
            />
          )}
        </>
      );
    if (section === "campuses")
      return (
        <>
          <h3>{fmt(r.name)}</h3>
          <p>
            {fmt(record(r.universities).name)} · {fmt(r.address)}
          </p>
          <small>{fmt(r.source)}</small>
          {!record(r.universities).demo && (
            <Editor
              text="Chỉnh sửa"
              path={"admin/campuses/" + r.id}
              method="PATCH"
              fields={campusFields}
              initial={{ ...r, ...record(r.campus_locations) }}
            />
          )}
        </>
      );
    return null;
  }
  return (
    <Pending
      loading={lists.isLoading}
      error={lists.error}
      retry={lists.refetch}
    >
      <div className="stack">
        {section === "universities" && (
          <Editor
            text="Thêm trường"
            variant="default"
            path="admin/universities"
            fields={schoolFields}
          />
        )}
        {section === "campuses" && (
          <Editor
            text="Thêm cơ sở"
            variant="default"
            path="admin/campuses"
            fields={campusFields}
          />
        )}
        {section === "moderation" && (
          <details className="panel">
            <summary>Dấu hiệu cần kiểm tra</summary>
            <StackRows
              data={(quality.data ?? []).filter(
                (x) => x.low || x.stale || x.duplicate,
              )}
            >
              {(r) => (
                <>
                  <b>{fmt(r.title)}</b>
                  <p>
                    {[
                      r.low ? "Giá thấp bất thường" : null,
                      r.stale ? "Tin lâu chưa cập nhật" : null,
                      r.duplicate ? "Có thể trùng" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </>
              )}
            </StackRows>
          </details>
        )}
        <StackRows data={data}>{render}</StackRows>
      </div>
    </Pending>
  );
}
function ImportPanel() {
  const data = useData<RowData[]>("landlord/imports", undefined, true, 5000),
    { act, busy } = useAction();
  return (
    <div className="stack">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          void act(
            "landlord/imports",
            "POST",
            new FormData(form),
            "Đã gửi tệp",
            () => form.reset(),
          );
        }}
      >
        <p>
          Tệp CSV hoặc XLSX với tối đa 200 phòng, mỗi cột theo mẫu dưới đây. Dữ
          liệu hợp lệ được tạo thành bản nháp để bạn kiểm tra trước khi đăng.
        </p>
        <a
          className="textLink"
          download="tro-oi-nhap-phong.csv"
          href="data:text/csv;charset=utf-8,city%2Cdistrict%2Cproperty%2Caddress%2Croom%2Ctitle%2Cdescription%2Carea%2Crent%2Cdeposit%2Clat%2Clon%0A"
        >
          Tải mẫu CSV
        </a>
        <label>
          Chọn tệp
          <input required type="file" name="file" accept=".csv,.xlsx" />
        </label>
        <label className="row">
          <input required name="authorized" type="checkbox" value="yes" />
          Tôi có quyền sử dụng dữ liệu trong tệp.
        </label>
        <Button type="submit" disabled={busy}>
          Gửi để kiểm tra
        </Button>
      </form>
      <Pending loading={data.isLoading} error={data.error} retry={data.refetch}>
        <StackRows data={data.data ?? []}>
          {(r) => (
            <>
              <div className="row between wrapLine">
                <h3>{fmt(r.source)}</h3>
                <State value={r.status} />
              </div>
              {rows(r.errors).map((x, i) => (
                <p key={i}>
                  {x.row != null ? "Dòng " + fmt(x.row) + " · " : ""}
                  {fmt(x.message)}
                </p>
              ))}
            </>
          )}
        </StackRows>
      </Pending>
    </div>
  );
}
