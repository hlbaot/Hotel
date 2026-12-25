"use client";
import { useQueryClient } from "@tanstack/react-query";
import {
  amenities,
  type Campus,
  estimate,
  type Listing,
  money,
  type Usage,
  User,
} from "@tro/shared";
import {
  CalendarClock,
  Check,
  ChevronRight,
  GraduationCap,
  MapPin,
  MoveRight,
  Send,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  api,
  type Filter,
  localDate,
  localTime,
  type Result,
  url,
  useAction,
  useClock,
  useData,
} from "../shared/api";
import { Editor, field, State } from "../shared/forms";
import { tenantLinks } from "../shared/shell";
import { Button, Empty, Pending, Rail, Sheet } from "../shared/ui";
import { type Detail, VisitForm } from "./detail";
import { Card, Save } from "./listing";
import { CampusPicker, ManualPoint, useLocation } from "./location";
import { Amenities, Assumptions } from "./search";
export function Onboarding({ edit = false }: { edit?: boolean }) {
  const prefs = useData<Filter & { purpose?: string; profile?: string }>(
    "me/preferences",
  );
  return (
    <Pending
      loading={prefs.isLoading}
      error={prefs.error}
      retry={prefs.refetch}
    >
      {prefs.data && <Setup initial={prefs.data} edit={edit} />}
    </Pending>
  );
}
function Setup({
  initial,
  edit,
}: {
  initial: Filter & { purpose?: string; profile?: string };
  edit: boolean;
}) {
  const { purpose: p, profile: b, ...filter } = initial;
  const [purpose, set] = useState(p ?? "tenant"),
    [profile, pick] = useState(b ?? "other"),
    [step, move] = useState(0),
    [f, update] = useState<Filter>(filter),
    [panel, show] = useState("");
  const gps = useLocation(),
    router = useRouter(),
    { act, busy } = useAction();
  const schools = useData<{ campuses: Campus[] }[]>("universities");
  const steps = [
    "Bạn đang tìm chỗ ở hay muốn đăng phòng cho thuê?",
    "Đôi nét về bạn",
    "Bạn muốn ở gần đâu?",
    "Ngân sách của bạn",
    "Tiện nghi cần có",
    "Vị trí hiện tại",
    "Xác nhận tiêu chí",
  ];
  const selected = schools.data
    ?.flatMap((s) => s.campuses)
    .find((c) => c.id === f.campus);
  const destination = (p: Campus) => {
    update({ ...f, campus: p.id, origin: undefined, radius: 3000 });
    show("");
  };
  const amounts = {
    min: "Tiền phòng tối thiểu",
    max: "Tiền phòng tối đa",
    total: "Tổng chi phí tháng tối đa",
    deposit: "Tiền cọc tối đa",
  };
  const go = async () => {
    if (step === 3 && Number(f.min) > Number(f.max))
      return toast.error("Mức tối thiểu vượt mức tối đa");
    if (step < 6 && !(step === 0 && purpose === "owner")) return move(step + 1);
    const next = new URLSearchParams(location.search).get("next");
    const data = { ...f, purpose, profile };
    const result = await act("me/preferences", "POST", data, "Đã lưu hồ sơ");
    if (result)
      router.replace(
        purpose === "owner"
          ? "/landlord/onboarding"
          : next?.match(/^\/(?!\/)[a-z0-9/?_=&-]+$/i)
            ? next
            : "/discover",
      );
  };
  return (
    <div className="setup panel stack">
      <div className="row between">
        <b>{edit ? "Chỉnh tiêu chí" : "Làm quen với Trọ Ơi"}</b>
        <small>Bước {step + 1} / 7</small>
      </div>
      <progress value={step + 1} max={7} />
      <h1>{steps[step]}</h1>
      {step === 0 && (
        <div className="stack">
          {[
            ["tenant", "Tôi đang tìm phòng"],
            ["owner", "Tôi là chủ trọ"],
          ].map(([key, t]) => (
            <Button
              key={key}
              variant={purpose === key ? "default" : "outline"}
              onClick={() => set(key)}
            >
              {purpose === key && <Check />}
              {t}
            </Button>
          ))}
        </div>
      )}
      {step === 1 && (
        <div className="stack">
          {[
            ["student", "Học sinh, sinh viên"],
            ["worker", "Người đi làm"],
            ["other", "Khác"],
          ].map(([key, t]) => (
            <Button
              key={key}
              variant={profile === key ? "default" : "outline"}
              onClick={() => pick(key)}
            >
              {t}
            </Button>
          ))}
        </div>
      )}
      {step === 2 && (
        <>
          <Button variant="outline" onClick={() => show("campus")}>
            <GraduationCap />
            Chọn trường và cơ sở
          </Button>
          <Button variant="outline" onClick={() => show("manual")}>
            <MapPin />
            Cơ quan hoặc địa chỉ khác
          </Button>
          <label>
            Khu vực ưu tiên
            <input
              value={f.district ?? ""}
              onChange={(e) =>
                update({ ...f, district: e.target.value || undefined })
              }
              placeholder="Quận, huyện hoặc phường"
            />
          </label>
          {(f.origin || f.campus) && (
            <>
              <p>
                {selected
                  ? selected.university + " · " + selected.name
                  : "Điểm đã chọn"}
              </p>
              <label>
                Bán kính (m)
                <input
                  type="number"
                  min="100"
                  max="100000"
                  value={f.radius ?? 3000}
                  onChange={(e) =>
                    update({ ...f, radius: +e.target.value || undefined })
                  }
                />
              </label>
              <Button
                variant="ghost"
                onClick={() =>
                  update({
                    ...f,
                    campus: undefined,
                    origin: undefined,
                    radius: undefined,
                  })
                }
              >
                Xóa điểm
              </Button>
            </>
          )}
        </>
      )}
      {step === 3 &&
        Object.entries(amounts).map(([k, t]) => (
          <label key={k}>
            {t} (đ)
            <input
              inputMode="numeric"
              type="number"
              min="0"
              max="1000000000"
              value={f[k as keyof typeof amounts] ?? ""}
              onChange={(e) =>
                update({
                  ...f,
                  [k]: e.target.value ? +e.target.value : undefined,
                })
              }
            />
          </label>
        ))}
      {step === 4 && (
        <>
          <h3>Bắt buộc</h3>
          <Amenities
            value={f.must}
            onChange={(must) =>
              update({
                ...f,
                must,
                prefer: f.prefer?.filter((c) => !must.includes(c)),
              })
            }
          />
          <h3>Ưu tiên thêm</h3>
          <Amenities
            value={f.prefer}
            onChange={(prefer) =>
              update({
                ...f,
                prefer,
                must: f.must?.filter((c) => !prefer.includes(c)),
              })
            }
          />
        </>
      )}
      {step === 5 && (
        <>
          <p>
            Bạn có thể tìm quanh mình. GPS được dùng tạm ở màn hình tìm kiếm,
            tách khỏi hồ sơ đã lưu.
          </p>
          <Button variant="outline" onClick={() => gps.locate(() => {})}>
            Cho phép lấy vị trí hiện tại
          </Button>
          {gps.error && <p>{gps.error}</p>}
          {gps.position && (
            <label className="row">
              <input
                type="checkbox"
                checked={!!f.origin}
                onChange={(e) =>
                  update({
                    ...f,
                    origin:
                      e.target.checked && gps.position
                        ? { lat: gps.position.lat, lon: gps.position.lon }
                        : undefined,
                    campus: undefined,
                    radius: e.target.checked ? 3000 : undefined,
                  })
                }
              />
              Tôi đồng ý lưu điểm này trong hồ sơ để nhận gợi ý
            </label>
          )}
        </>
      )}
      {step === 6 && (
        <div className="stack">
          <p>
            {selected?.university ?? f.district ?? "Mọi khu vực"}{" "}
            {selected?.name}
          </p>
          <p>
            Giá tối đa: {money(f.max)} · Tổng tháng: {money(f.total)}
          </p>
          <p>
            {f.must
              ?.map((c) => amenities[c as keyof typeof amenities])
              .join(" · ") || "Bạn có thể chỉnh tiêu chí trong tài khoản."}
          </p>
          {f.origin && (
            <p>Điểm thủ công hoặc GPS đã chọn sẽ được lưu để gợi ý.</p>
          )}
        </div>
      )}
      <div className="row wrapLine">
        {!!step && (
          <Button variant="outline" onClick={() => move(step - 1)}>
            Trở lại
          </Button>
        )}
        {step > 0 && step < 6 && (
          <Button variant="ghost" onClick={() => move(step + 1)}>
            Bỏ qua
          </Button>
        )}
        <Button disabled={busy} className="fill" onClick={go}>
          {step === 6 ? "Xem gợi ý" : "Tiếp tục"}
          <MoveRight />
        </Button>
      </div>
      <Sheet open={!!panel} onClose={() => show("")} title="Chọn điểm đến">
        {panel === "campus" ? (
          <CampusPicker onChoose={destination} />
        ) : (
          <ManualPoint
            onPick={(origin) => {
              update({ ...f, origin, campus: undefined, radius: 3000 });
              show("");
            }}
          />
        )}
      </Sheet>
    </div>
  );
}
type Fav = { listing_id: string; collection: string };
export function Bookmarks({ compare = false }: { compare?: boolean }) {
  const rows = useData<Fav[]>(compare ? "me/compare" : "me/favorites");
  const [collection, set] = useState(""),
    [usage, change] = useState<Usage>({});
  const { act } = useAction();
  const ids =
    rows.data
      ?.filter((x) => !collection || x.collection === collection)
      .map((v) => v.listing_id) ?? [];
  const items = useData<Result>(
    "search/advanced",
    { ids: ids.slice(0, 50), limit: 50 },
    !!ids.length,
  );
  const rooms = items.data?.items ?? [];
  const candidates = useData<Fav[]>("me/favorites", undefined, compare);
  if (compare)
    return (
      <div className="stack">
        <div className="row wrapLine">
          {candidates.data?.filter((a) => !ids.includes(a.listing_id)).length &&
          ids.length < 4 ? (
            <SelectFavorite
              ids={candidates.data
                .filter((a) => !ids.includes(a.listing_id))
                .slice(0, 40)
                .map((a) => a.listing_id)}
            />
          ) : null}
          <Link className="textLink" href="/search">
            Thêm từ tìm kiếm →
          </Link>
        </div>
        <Pending
          loading={rows.isLoading || items.isLoading}
          error={rows.error ?? items.error}
          retry={rows.refetch}
        >
          {rooms.length ? (
            <>
              <Assumptions usage={usage} set={change} />
              <div className="compareTable">
                <table>
                  <thead>
                    <tr>
                      <th>Tiêu chí</th>
                      {rooms.map((r) => (
                        <th key={r.id}>
                          <Link className="textLink" href={"/rooms/" + r.slug}>
                            {r.title} {r.demo && " · DEMO"}
                          </Link>
                          <Save room={r} compare full />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries({
                      "Giá thuê": (r: Listing) => money(r.rent),
                      Cọc: (r: Listing) => money(r.deposit),
                      "Tổng tháng": (r: Listing) =>
                        money(estimate(r, usage).monthly),
                      "Diện tích": (r: Listing) => r.area + " m²",
                      "Địa chỉ": (r: Listing) => r.district + ", " + r.city,
                      "Tiện nghi": (r: Listing) =>
                        r.amenities
                          .map((c) => amenities[c as keyof typeof amenities])
                          .join(", "),
                      "Điểm đến": (r: Listing) =>
                        r.distance == null
                          ? "Chưa chọn"
                          : Math.round(r.distance) + " m",
                      "Tình trạng": () => "Còn phòng",
                      "Xác minh": (r: Listing) =>
                        r.verified_at ? "Đã xác minh" : "Chưa xác minh",
                      "Cập nhật": (r: Listing) => localDate(r.updated),
                    }).map(([k, fn]) => {
                      const values = rooms.map(fn);
                      return (
                        <tr
                          key={k}
                          className={
                            new Set(values).size > 1 ? "different" : ""
                          }
                        >
                          <th>{k}</th>
                          {values.map((v, i) => (
                            <td key={i}>{v}</td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Link
                href="/assistant"
                className="more"
                onClick={() =>
                  sessionStorage.setItem(
                    "trooi-prompt",
                    "So sánh các phòng đã lưu",
                  )
                }
              >
                Hỏi TroAI về phòng đã lưu →
              </Link>
            </>
          ) : (
            <Empty title="Chọn tối đa bốn phòng để so sánh" />
          )}
        </Pending>
        {ids
          .filter((key) => !rooms.some((r) => r.id === key))
          .map((key) => (
            <Button
              variant="outline"
              key={key}
              onClick={() => act("me/compare/" + key, "DELETE")}
            >
              Gỡ phòng đã ngừng đăng
            </Button>
          ))}
      </div>
    );
  return (
    <div className="stack">
      <div className="row wrapLine scroller">
        <Button
          onClick={() => set("")}
          variant={!collection ? "default" : "outline"}
        >
          Tất cả
        </Button>
        {Array.from(new Set(rows.data?.map((r) => r.collection))).map((t) => (
          <Button
            key={t}
            variant={collection === t ? "default" : "outline"}
            onClick={() => set(t)}
          >
            {t}
          </Button>
        ))}
      </div>
      <Pending
        loading={rows.isLoading || items.isLoading}
        error={rows.error ?? items.error}
        retry={rows.refetch}
      >
        {ids.length ? (
          <div className="gridRooms">
            {ids.slice(0, 50).map((k) => {
              const room = rooms.find((r) => r.id === k);
              return room ? (
                <div key={k} className="stack">
                  <Card room={room} />
                  <Editor
                    path={"me/favorites/" + k}
                    text="Chuyển bộ sưu tập"
                    fields={[field("collection", "Tên bộ sưu tập")]}
                    method="PUT"
                  />
                </div>
              ) : (
                <div className="panel" key={k}>
                  <p>Tin không còn hiển thị</p>
                  <Button
                    variant="ghost"
                    onClick={() => act("me/favorites/" + k, "DELETE")}
                  >
                    Bỏ lưu
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty title="Chưa có phòng đã lưu">
            <Link href="/search" className="textLink">
              Tìm phòng
            </Link>
          </Empty>
        )}
      </Pending>
    </div>
  );
}
function SelectFavorite({ ids }: { ids: string[] }) {
  const selection = useData<Result>("search/advanced", { ids, limit: 40 }),
    { act } = useAction();
  return (
    <select
      aria-label="Thêm phòng đã lưu"
      value=""
      onChange={(e) => void act("me/compare/" + e.target.value, "PUT", {})}
    >
      <option value="">Thêm từ phòng đã lưu</option>
      {selection.data?.items.map((r) => (
        <option key={r.id} value={r.id}>
          {r.title}
        </option>
      ))}
    </select>
  );
}
type Visit = {
  id: string;
  status: string;
  tenant: string;
  slots: { starts: string; ends: string };
  listings: { title: string; slug: string; demo: boolean };
  users: { name: string };
  listing_id: string;
};
export function Appointments({ owner = false }: { owner?: boolean }) {
  const now = useClock();
  const [calendar, set] = useState(false),
    [day, choose] = useState(""),
    [visit, show] = useState<Visit>();
  const visits = useData<Visit[]>(
    owner ? "landlord/appointments" : "me/appointments",
    undefined,
    true,
    20000,
  );
  const detail = useData<Detail>(
    "listings/" + visit?.listings.slug,
    undefined,
    !!visit,
  );
  const appointmentPath = (v: Visit) => "appointments/" + v.id;
  return (
    <Pending
      loading={visits.isLoading}
      error={visits.error}
      retry={visits.refetch}
    >
      <div className="stack">
        <div className="row wrapLine">
          <Button
            variant="outline"
            onClick={() => {
              set(!calendar);
              choose("");
            }}
          >
            <CalendarClock />
            {calendar ? "Danh sách" : "Xem theo ngày"}
          </Button>
          {calendar && (
            <input
              type="date"
              aria-label="Ngày hẹn"
              value={day}
              onChange={(e) => choose(e.target.value)}
            />
          )}
        </div>
        {visits.data
          ?.filter(
            (v) =>
              !day ||
              new Date(v.slots.starts).toLocaleDateString("sv-SE", {
                timeZone: "Asia/Ho_Chi_Minh",
              }) === day,
          )
          .map((v) => {
            const before = now < Date.parse(v.slots.starts),
              ended = now >= Date.parse(v.slots.ends),
              open = ["PENDING", "CONFIRMED"].includes(v.status);
            const states = owner
              ? [
                  ...(v.status === "PENDING" && before
                    ? ["CONFIRMED", "REJECTED"]
                    : []),
                  ...(v.status === "CONFIRMED" && ended
                    ? ["COMPLETED", "NO_SHOW"]
                    : []),
                  ...(open && before ? ["CANCELLED"] : []),
                ]
              : open && before
                ? ["CANCELLED"]
                : [];
            return (
              <div key={v.id} className="stack panel">
                <div className="row wrapLine between">
                  <h3>
                    {v.listings.title} {v.listings.demo && " · DEMO"}
                  </h3>
                  <State value={v.status} />
                </div>
                <b>
                  {localTime(v.slots.starts)} – {localTime(v.slots.ends)}
                </b>
                {owner && <p>Khách xem: {v.users.name}</p>}
                <div className="row wrapLine">
                  {open && before && (
                    <Button variant="outline" onClick={() => show(v)}>
                      {owner ? "Đề xuất giờ khác" : "Đổi lịch"}
                    </Button>
                  )}
                  {states.map((a) => (
                    <Editor
                      key={a}
                      text={statusAction[a]}
                      variant={
                        ["CANCELLED", "REJECTED"].includes(a)
                          ? "danger"
                          : "default"
                      }
                      path={appointmentPath(v)}
                      method="PATCH"
                      payload={{ action: a }}
                      confirmText={
                        v.listings.title + " · " + localTime(v.slots.starts)
                      }
                    />
                  ))}
                  {v.status === "COMPLETED" && (
                    <Link
                      href={"/rooms/" + v.listings.slug}
                      className="textLink"
                    >
                      Mở phòng để đánh giá
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        {!visits.data?.length && (
          <Empty title="Chưa có lịch xem phòng">
            {!owner && (
              <Link href="/search" className="more">
                Tìm phòng phù hợp
              </Link>
            )}
          </Empty>
        )}
        <Sheet
          open={!!visit}
          onClose={() => show(undefined)}
          title={owner ? "Đề xuất giờ khác" : "Đổi lịch xem"}
        >
          <Pending
            loading={detail.isLoading}
            error={detail.error}
            retry={detail.refetch}
          >
            {detail.data &&
              visit &&
              (owner ? (
                <Propose
                  id={visit.id}
                  detail={detail.data}
                  close={() => show(undefined)}
                />
              ) : (
                <VisitForm
                  r={detail.data}
                  original={visit.id}
                  onBooked={() => show(undefined)}
                />
              ))}
          </Pending>
        </Sheet>
      </div>
    </Pending>
  );
}
function Propose({
  id,
  detail,
  close,
}: {
  id: string;
  detail: Detail;
  close: () => void;
}) {
  const { act } = useAction();
  return (
    <div className="stack">
      {detail.slots.map((s) => (
        <Button
          key={s.id}
          variant="outline"
          onClick={() =>
            act(
              "appointments/" + id,
              "PATCH",
              { action: "PROPOSE", slot_id: s.id },
              "Đã nhắn gợi ý",
              close,
            )
          }
        >
          {localTime(s.starts)}
        </Button>
      ))}
      {!detail.slots.length && <Empty title="Chưa có giờ trống" />}
    </div>
  );
}
const statusAction: Record<string, string> = {
  CONFIRMED: "Xác nhận lịch",
  CANCELLED: "Hủy lịch",
  REJECTED: "Từ chối",
  COMPLETED: "Đã xem phòng",
  NO_SHOW: "Khách vắng",
};
type Message = {
  id: string;
  body: string;
  sender: string;
  created: string;
  read_at: string | null;
};
type Chat = {
  id: string;
  listings: { title: string; slug: string };
  messages: Message[];
  _count: { messages: number };
  blocked_by: string | null;
  listing_id: string;
};
export function Messages({ viewer }: { viewer: User }) {
  const params = useSearchParams();
  const [q, search] = useState(""),
    [thread, open] = useState(params.get("id") ?? ""),
    [draft, set] = useState(""),
    [older, prepend] = useState<Message[]>([]);
  const list = useData<Chat[]>(
    "conversations" + (q.trim() ? "?q=" + encodeURIComponent(q) : ""),
    undefined,
    true,
    8000,
  );
  const c = list.data?.find((r) => r.id === thread);
  const res = useData<Message[]>(
    "conversations/" + thread + "/messages",
    undefined,
    !!thread,
    4000,
  );
  const { act, busy } = useAction(),
    bottom = useRef<HTMLDivElement>(null);
  const messages = [...older, ...(res.data ?? [])];
  const last = messages.at(-1)?.id;
  useEffect(() => {
    if (!thread || !last) return;
    bottom.current?.scrollIntoView({ block: "nearest" });
    void api("conversations/" + thread + "/read", "PATCH").catch(
      () => undefined,
    );
  }, [last, thread]);
  function select(key: string) {
    open(key);
    set("");
    prepend([]);
    window.history.replaceState(
      null,
      "",
      location.pathname + (key ? "?id=" + key : ""),
    );
  }
  async function previous() {
    const path =
      "conversations/" +
      thread +
      "/messages?before=" +
      encodeURIComponent(messages[0].created);
    try {
      const rows = await api<Message[]>(path);
      prepend([...rows, ...older]);
      if (!rows.length) toast.info("Đã đến đầu cuộc trò chuyện");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  return (
    <div className={"messagesGrid " + (thread ? "inChat" : "")}>
      <div className="threadList stack">
        <input
          type="search"
          placeholder="Tìm trong tin nhắn"
          aria-label="Tìm tin nhắn"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <Pending
          loading={list.isLoading}
          error={list.error}
          retry={list.refetch}
        >
          {list.data?.length ? (
            list.data.map((r) => (
              <button
                key={r.id}
                className={"thread " + (r.id === thread ? "active" : "")}
                onClick={() => select(r.id)}
              >
                <b>{r.listings.title}</b>
                <p>{r.messages[0]?.body ?? "Bắt đầu trò chuyện"}</p>
                {r._count.messages > 0 && (
                  <small>{r._count.messages} tin chưa đọc</small>
                )}
              </button>
            ))
          ) : (
            <Empty title="Chưa có cuộc trò chuyện">
              <Link className="textLink" href="/search">
                Tìm phòng
              </Link>
            </Empty>
          )}
        </Pending>
      </div>
      <section className="threadMain">
        <div className="row wrapLine between">
          <Button variant="ghost" onClick={() => select("")}>
            Trở lại
          </Button>
          {c && (
            <>
              <Link className="textLink" href={"/rooms/" + c.listings.slug}>
                {c.listings.title}
              </Link>
              <div className="row">
                <Editor
                  text="Báo cáo"
                  path={"listings/" + c.listing_id + "/reports"}
                  fields={[field("reason", "Mô tả hành vi", "textarea")]}
                />
                {(!c.blocked_by || c.blocked_by === viewer.id) && (
                  <Button
                    variant="ghost"
                    onClick={() =>
                      act("conversations/" + thread + "/block", "PATCH", {
                        block: !c.blocked_by,
                      })
                    }
                  >
                    {c.blocked_by ? "Bỏ chặn" : "Chặn"}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
        <div className="chatBody stack">
          <Pending
            loading={res.isLoading}
            error={res.error}
            retry={res.refetch}
          >
            {!thread ? (
              <Empty title="Chọn cuộc trò chuyện" />
            ) : (
              <>
                {messages.length >= 40 && (
                  <Button variant="ghost" onClick={previous}>
                    Tin cũ hơn
                  </Button>
                )}
                {messages.map((m) => (
                  <div
                    className={
                      m.sender === viewer.id ? "bubble mine" : "bubble"
                    }
                    key={m.id}
                  >
                    {m.body}
                    <small>
                      {localTime(m.created)} {m.read_at ? "· Đã xem" : ""}
                    </small>
                  </div>
                ))}
                <div ref={bottom} />
              </>
            )}
          </Pending>
        </div>
        {thread &&
          (c?.blocked_by ? (
            <p>Hội thoại đang bị chặn</p>
          ) : (
            <form
              className="row compose"
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft.trim()) return;
                void act(
                  "conversations/" + thread + "/messages",
                  "POST",
                  { body: draft },
                  undefined,
                  () => set(""),
                );
              }}
            >
              <input
                placeholder="Tin nhắn…"
                value={draft}
                maxLength={5000}
                onChange={(e) => set(e.target.value)}
              />
              <Button
                type="submit"
                disabled={busy || !draft.trim()}
                aria-label="Gửi tin"
              >
                <Send />
              </Button>
            </form>
          ))}
      </section>
    </div>
  );
}
export function TenantHub({ viewer, path }: { viewer: User; path: string }) {
  const now = useClock();
  const router = useRouter(),
    qc = useQueryClient(),
    { act, busy } = useAction();
  const section = path.split("/")[2];
  const alerts = useData<
    { id: string; body: string; seen: boolean; created: string }[]
  >(
    "me/notifications",
    undefined,
    ["notifications", undefined].includes(section),
    20000,
  );
  const enabled = useData<{ enabled: boolean }>(
    "me/notifications-settings",
    undefined,
    section === "settings",
  );
  const history = useData<
    {
      id: string;
      criteria: Filter;
      saved: boolean;
      enabled: boolean;
      created: string;
    }[]
  >(
    "me/searches",
    undefined,
    ["search-history", "saved-searches"].includes(section),
  );
  const preferences = useData<Filter & { purpose: string; profile: string }>(
    "me/preferences",
    undefined,
    section === "preferences",
  );
  const recommendation = useData<Result>(
    "me/recommendations",
    {},
    path === "/discover",
  );
  const recent = useData<Listing[]>(
    "me/recent",
    undefined,
    path === "/discover",
  );
  const visits = useData<Visit[]>("me/appointments", undefined, !section);
  const candidates = useData<Result>(
    "search/advanced",
    { campus: preferences.data?.campus, limit: 4, max: preferences.data?.max },
    path === "/discover",
  );
  const favorites = useData<Fav[]>(
    "me/favorites",
    undefined,
    path === "/discover",
  );
  const saved = useData<Result>(
    "search/advanced",
    { ids: favorites.data?.slice(0, 6).map((x) => x.listing_id) },
    !!favorites.data?.length,
  );
  if (path === "/onboarding") return <Onboarding />;
  if (path === "/landlord/onboarding")
    return (
      <div className="stack panel">
        <h2>Cho thuê trên Trọ Ơi</h2>
        <p>
          Đăng ký hồ sơ để ban quản trị kiểm tra danh tính và thông tin liên hệ
          trước khi bạn đăng tin.
        </p>
        <p>
          {viewer.name} · {viewer.email}
        </p>
        {viewer.landlord ? <State value={viewer.landlord} /> : null}
        {viewer.roles.includes("LANDLORD") ? (
          <Link className="btn primary" href="/landlord">
            Đến trang quản lý
          </Link>
        ) : (
          (!viewer.landlord || viewer.landlord === "REJECTED") && (
            <Editor
              text="Đăng ký chủ trọ"
              path="me/landlord"
              method="PUT"
              fields={[
                field("display", "Tên công khai"),
                field(
                  "consent",
                  "Tôi đồng ý cho quản trị viên xác minh thông tin liên hệ",
                  "checkbox",
                ),
              ]}
              variant="default"
            />
          )
        )}
      </div>
    );
  if (path === "/discover")
    return (
      <>
        <div className="row wrapLine">
          <Link className="btn primary" href="/assistant">
            Tìm cùng TroAI
          </Link>
          <Link className="btn outline-btn" href="/map?location=current">
            Tìm gần tôi
          </Link>
          <Link className="textLink" href="/me/preferences">
            Đổi tiêu chí
          </Link>
        </div>
        <Pending
          loading={recommendation.isLoading}
          error={recommendation.error}
          retry={recommendation.refetch}
        >
          {recommendation.data?.items.length ? (
            <Rail
              title={"Phòng dành cho " + viewer.name.split(" ").at(-1)}
              href="/me/preferences"
              sub="Gợi ý theo tiêu chí đã lưu"
            >
              {recommendation.data.items.map((r) => (
                <Card key={r.id} room={r} />
              ))}
            </Rail>
          ) : (
            <Empty title="Chưa tìm được phòng theo tiêu chí này">
              <Link href="/me/preferences">Điều chỉnh tiêu chí</Link>
            </Empty>
          )}
        </Pending>
        {[
          [saved.data?.items, "Tin đã lưu"],
          [recent.data, "Vừa xem"],
          [candidates.data?.items, "Mới cập nhật"],
        ].map(([rs, t]) =>
          Array.isArray(rs) && rs.length ? (
            <Rail title={String(t)} key={String(t)}>
              {rs.map((r) => (
                <Card room={r} key={r.id} />
              ))}
            </Rail>
          ) : null,
        )}
      </>
    );
  if (!section)
    return (
      <div className="stack">
        <div className="quickTiles">
          {tenantLinks.map(([h, t]) => (
            <Link className="panel row between" href={h} key={h}>
              {t}
              <ChevronRight size={18} />
            </Link>
          ))}
        </div>
        <h2>Lịch sắp tới</h2>
        {visits.data
          ?.filter(
            (v) =>
              Date.parse(v.slots.starts) > now &&
              ["PENDING", "CONFIRMED"].includes(v.status),
          )
          .slice(0, 4)
          .map((v) => (
            <Link href="/me/appointments" className="panel" key={v.id}>
              {v.listings.title} · {localTime(v.slots.starts)}
            </Link>
          ))}
        {!visits.data?.length && <Empty title="Chưa có lịch hẹn" />}
      </div>
    );
  if (section === "favorites" || section === "compare")
    return <Bookmarks compare={section === "compare"} />;
  if (section === "appointments") return <Appointments />;
  if (section === "messages") return <Messages viewer={viewer} />;
  if (section === "preferences") return <Onboarding edit />;
  if (section === "profile")
    return (
      <div className="stack panel">
        <h2>{viewer.name}</h2>
        <p>
          {viewer.email} ·{" "}
          {viewer.verified ? "Đã xác nhận" : "Email chưa xác nhận"}
        </p>
        <p>{viewer.phone ?? "Chưa có số điện thoại"}</p>
        <Editor
          text="Sửa hồ sơ"
          path="me"
          method="PATCH"
          fields={[
            field("name", "Họ tên"),
            field("phone", "Số điện thoại", "tel"),
          ]}
          initial={{ name: viewer.name, phone: viewer.phone }}
        />
        {!viewer.verified && (
          <Button
            disabled={busy}
            onClick={() =>
              act("auth/send-verification", "POST", {}, "Đã gửi email")
            }
          >
            Gửi lại email xác nhận
          </Button>
        )}
        <Link className="textLink" href="/landlord/onboarding">
          Hồ sơ chủ trọ
        </Link>
      </div>
    );
  if (section === "settings")
    return (
      <div className="panel stack">
        <label className="row">
          <input
            type="checkbox"
            checked={enabled.data?.enabled ?? false}
            disabled={!enabled.data || busy}
            onChange={(e) =>
              act("me/notifications-settings", "PUT", {
                enabled: e.target.checked,
              })
            }
          />
          Nhận thông báo trong ứng dụng
        </label>
        <Link href="/forgot-password" className="textLink">
          Đổi mật khẩu qua email
        </Link>
        <Button
          variant="outline"
          onClick={() =>
            void act(
              "auth/logout-all",
              "POST",
              {},
              "Đã đăng xuất tất cả thiết bị",
              () => {
                qc.clear();
                router.replace("/login");
              },
            )
          }
        >
          Đăng xuất mọi thiết bị
        </Button>
      </div>
    );
  if (section === "notifications")
    return (
      <div className="stack">
        <Button
          variant="outline"
          disabled={!alerts.data?.some((n) => !n.seen)}
          onClick={() => act("me/notifications/all", "PATCH")}
        >
          Đánh dấu đã đọc tất cả
        </Button>
        <Pending
          loading={alerts.isLoading}
          error={alerts.error}
          retry={alerts.refetch}
        >
          {alerts.data?.length ? (
            alerts.data.map((n) => (
              <button
                key={n.id}
                disabled={n.seen}
                onClick={() => act("me/notifications/" + n.id, "PATCH")}
                className="stack panel text-left"
              >
                <b>{n.body}</b>
                <small>
                  {n.seen ? "Đã đọc" : "Mới"} · {localTime(n.created)}
                </small>
              </button>
            ))
          ) : (
            <Empty title="Chưa có thông báo" />
          )}
        </Pending>
      </div>
    );
  if (section === "search-history" || section === "saved-searches") {
    const data = history.data?.filter(
      (x) => x.saved === (section === "saved-searches"),
    );
    return (
      <Pending
        loading={history.isLoading}
        error={history.error}
        retry={history.refetch}
      >
        <div className="stack">
          {data?.length ? (
            data.map((v) => (
              <article className="panel stack" key={v.id}>
                <h3>
                  {v.criteria.q ??
                    v.criteria.district ??
                    v.criteria.city ??
                    "Tìm phòng"}{" "}
                  · {localDate(v.created)}
                </h3>
                <p>
                  {v.criteria.max
                    ? "Tối đa " + money(v.criteria.max)
                    : "Không giới hạn giá"}
                  {v.criteria.radius ? " · " + v.criteria.radius + " m" : ""}
                </p>
                <div className="row wrapLine">
                  <Link href={url(v.criteria)} className="textLink">
                    Tìm lại
                  </Link>
                  {v.saved && (
                    <Button
                      variant="outline"
                      onClick={() =>
                        act("me/searches/" + v.id, "PATCH", {
                          enabled: !v.enabled,
                        })
                      }
                    >
                      {v.enabled ? "Tạm dừng báo tin" : "Nhận báo tin"}
                    </Button>
                  )}
                  <Editor
                    variant="danger"
                    text="Xóa"
                    method="DELETE"
                    path={"me/searches/" + v.id}
                    confirmText="Xóa tiêu chí khỏi danh sách của bạn?"
                  />
                </div>
              </article>
            ))
          ) : (
            <Empty title="Chưa có tìm kiếm" />
          )}
        </div>
      </Pending>
    );
  }
  return <Empty title="Không tìm thấy tính năng" />;
}
