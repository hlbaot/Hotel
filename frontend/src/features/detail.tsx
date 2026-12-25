"use client";
import { type Listing, amenities, money } from "@tro/shared";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  ImageOff,
  LocateFixed,
  MapPin,
  Maximize2,
  MessageCircle,
  Share2,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  type Result,
  api,
  localDate,
  localTime,
  url,
  useAction,
  useData,
  useViewer,
} from "../shared/api";
import { Button, Empty, Pending, Rail, Sheet } from "../shared/ui";
import { Card, Save } from "./listing";
import { useLocation } from "./location";
import { Calculator, RoomMap } from "./search";
type Slot = { id: string; starts: string; ends: string };
export type Detail = Listing & {
  slots: Slot[];
  nearby: {
    name: string;
    university: string;
    distance: number;
    demo: boolean;
  }[];
  reviews: {
    rating: number;
    owner_rating: number;
    body: string;
    created: string;
  }[];
};
export function RoomDetail({
  slug,
  initial,
}: {
  slug: string;
  initial?: Detail;
}) {
  const data = useData<Detail>(
    "listings/" + encodeURIComponent(slug),
    undefined,
    true,
    undefined,
    initial,
  );
  const r = data.data;
  return (
    <div className="wrap detailPage">
      <Pending loading={data.isLoading} error={data.error} retry={data.refetch}>
        {r && <RoomContent key={r.id} r={r} />}
      </Pending>
    </div>
  );
}
function Gallery({ r }: { r: Listing }) {
  const [current, set] = useState(0),
    [expanded, expand] = useState(false);
  const start = useRef<number | undefined>(undefined);
  const photos = r.photos;
  const change = (d: number) =>
    set((n) => (n + d + photos.length) % photos.length);
  if (!photos.length)
    return (
      <Empty title="Phòng chưa có ảnh">
        <ImageOff />
      </Empty>
    );
  function controls() {
    return (
      photos.length > 1 && (
        <>
          <button
            className="icon prevImage"
            aria-label="Ảnh trước"
            onClick={() => change(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            className="icon nextImage"
            aria-label="Ảnh tiếp"
            onClick={() => change(1)}
          >
            <ChevronRight />
          </button>
          <b className="imageNum">
            {current + 1} / {photos.length}
          </b>
        </>
      )
    );
  }
  return (
    <>
      <div
        className="gallery"
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const d = e.changedTouches[0].clientX - (start.current ?? 0);
          if (Math.abs(d) > 45) change(d > 0 ? -1 : 1);
        }}
      >
        <button
          className="coverPhoto"
          aria-label="Mở ảnh toàn màn hình"
          onClick={() => expand(true)}
        >
          <Image
            src={photos[current]}
            fill
            sizes="(max-width: 760px) 100vw, 65vw"
            loading="eager"
            alt={r.title}
          />
          <Maximize2 />
        </button>
        {controls()}
        <div className="sidePhotos">
          {photos.map((p, i) => (
            <button
              key={p}
              aria-label={"Xem ảnh " + (i + 1)}
              aria-pressed={current === i}
              onClick={() => set(i)}
            >
              <Image src={p} fill sizes="25vw" alt="" />
            </button>
          ))}
        </div>
      </div>
      {expanded && (
        <Viewer title={r.title} onDismiss={() => expand(false)} change={change}>
          <Image fill src={photos[current]} sizes="100vw" alt={r.title} />
          {controls()}
        </Viewer>
      )}
    </>
  );
}
function Viewer({
  children,
  title,
  change,
  onDismiss,
}: {
  children: React.ReactNode;
  title: string;
  change: (d: number) => void;
  onDismiss: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    box.current?.showModal();
  }, []);
  return (
    <dialog
      ref={box}
      className="lightbox"
      onClose={onDismiss}
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") change(-1);
        if (e.key === "ArrowRight") change(1);
      }}
    >
      {children}
      <button
        aria-label="Thoát ảnh"
        onClick={() => box.current?.close()}
        className="icon close"
      >
        <X />
      </button>
    </dialog>
  );
}
export function VisitForm({
  r,
  onBooked,
  original,
}: {
  r: Detail;
  onBooked: () => void;
  original?: string;
}) {
  const [slot, set] = useState(""),
    [consent, confirm] = useState(false);
  const { act, busy } = useAction();
  const user = useViewer().data;
  const router = useRouter();
  if (!r.slots.length)
    return (
      <Empty title="Chưa có giờ trống">
        <p>Nhắn chủ trọ để đề nghị giờ khác.</p>
      </Empty>
    );
  return (
    <div className="stack">
      <p>{r.title} · Giờ Việt Nam</p>
      <div className="listChoices">
        {r.slots.map((s) => (
          <label className="row panel" key={s.id}>
            <input
              type="radio"
              name="slot"
              onChange={() => set(s.id)}
              checked={s.id === slot}
            />
            {localTime(s.starts)} –{" "}
            {new Date(s.ends).toLocaleTimeString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Ho_Chi_Minh",
            })}
          </label>
        ))}
      </div>
      <label className="row">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => confirm(e.target.checked)}
        />
        Tôi xác nhận lịch đã chọn và đồng ý chia sẻ tên, email cho chủ trọ để
        sắp xếp lịch.
      </label>
      <div className="fieldActions">
        <Button
          disabled={!slot || !consent || busy}
          onClick={() => {
            if (!user) return router.push("/login?next=/rooms/" + r.slug);
            void act(
              original
                ? "appointments/" + original
                : "listings/" + r.id + "/appointments",
              original ? "PATCH" : "POST",
              original
                ? { action: "RESCHEDULE", slot_id: slot }
                : { slot_id: slot, confirm: true },
              "Đã gửi yêu cầu. Hãy chờ chủ trọ xác nhận.",
              onBooked,
            );
          }}
        >
          {original ? "Xác nhận đổi lịch" : "Xác nhận đặt lịch"}
        </Button>
      </div>
    </div>
  );
}
function RoomContent({ r }: { r: Detail }) {
  const [panel, set] = useState(""),
    [report, setReport] = useState(""),
    [rating, rate] = useState(5),
    [host, rateOwner] = useState(5);
  const router = useRouter(),
    gps = useLocation(),
    viewer = useViewer().data,
    { act, busy } = useAction();
  const more = useData<Result>("search/advanced", {
    district: r.district,
    limit: 5,
  });
  const distance = useData<Result>(
    "search/advanced",
    {
      ids: [r.id],
      origin: gps.position
        ? { lat: gps.position.lat, lon: gps.position.lon }
        : undefined,
    },
    !!gps.position,
  );
  const meters = distance.data?.items[0]?.distance;
  useEffect(() => {
    if (viewer) void api("me/recent/" + r.id, "POST").catch(() => undefined);
  }, [viewer, r.id]);
  function member(cb: () => void) {
    if (!viewer)
      router.push("/login?next=/rooms/" + encodeURIComponent(r.slug));
    else cb();
  }
  async function share() {
    try {
      if (navigator.share)
        await navigator.share({ title: r.title, url: location.href });
      else {
        await navigator.clipboard.writeText(location.href);
        toast.success("Đã chép liên kết");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        toast.error("Chưa thể chia sẻ trên trình duyệt này");
    }
  }
  const actions = (
    <>
      <Button
        variant="outline"
        disabled={busy}
        onClick={() =>
          member(
            () =>
              void act<{ id: string }>(
                "listings/" + r.id + "/conversations",
                "POST",
                {},
                undefined,
                (c) => router.push("/me/messages?id=" + c.id),
              ),
          )
        }
      >
        <MessageCircle />
        Nhắn chủ trọ
      </Button>
      <Button onClick={() => member(() => set("visit"))}>
        <CalendarDays />
        Đặt lịch xem
      </Button>
    </>
  );
  return (
    <>
      <div className="between row crumbs">
        <Link className="row" href="/search">
          <ArrowLeft size={18} />
          Tìm phòng
        </Link>
        <div className="row">
          <Save room={r} />
          <Save room={r} compare />
          <button className="icon" aria-label="Chia sẻ" onClick={share}>
            <Share2 />
          </button>
        </div>
      </div>
      <Gallery r={r} />
      <div className="detailCols">
        <div className="stack">
          <div className="row wrapLine">
            {r.demo && <span className="demo">DEMO · Phòng mô phỏng</span>}
            {r.verified_at && (
              <span className="verified">
                <ShieldCheck size={17} />
                Tin đã xác minh
              </span>
            )}
            <span className="badge">Còn phòng</span>
            <small>Cập nhật {localDate(r.updated)}</small>
          </div>
          <h1>{r.title}</h1>
          <div className="row">
            <MapPin size={19} />
            {r.district}, {r.city}
          </div>
          <div className="row wrapLine detailsPrice">
            <b>{money(r.rent)} / tháng</b>
            <span>{r.area} m²</span>
            <span>{r.kind}</span>
          </div>
          <p>
            Nhận phòng từ {localDate(r.available)} · Cọc {money(r.deposit)}
          </p>
          <section>
            <h2>Về căn phòng</h2>
            <p className="pre">{r.description}</p>
          </section>
          <section>
            <h2>Tiện ích</h2>
            <div className="row wrapLine">
              {r.amenities.map((c) => (
                <span key={c} className="badge">
                  <Check size={15} />
                  {amenities[c as keyof typeof amenities] ?? c}
                </span>
              ))}
            </div>
            {!r.amenities.length && <p>Chưa có thông tin tiện ích</p>}
          </section>
          {r.rules && (
            <section>
              <h2>Nội quy khu trọ</h2>
              <p className="pre">{r.rules}</p>
            </section>
          )}
          <section>
            <h2>Chi phí hằng tháng</h2>
            <div className="panel">
              <Calculator listing={r} />
            </div>
          </section>
          <section className="stack">
            <h2>Vị trí gần đúng</h2>
            <div className="roomMap">
              <RoomMap items={[r]} origin={gps.position ?? undefined} />
            </div>
            <div className="row wrapLine">
              <Button variant="outline" onClick={() => gps.locate(() => {})}>
                <LocateFixed />
                Khoảng cách từ tôi
              </Button>
              {gps.position && (
                <Button variant="ghost" onClick={gps.clear}>
                  Xóa vị trí
                </Button>
              )}
            </div>
            {gps.error && <p>{gps.error}</p>}
            {meters != null && (
              <p>Cách bạn khoảng {Math.round(meters)} m theo đường chim bay.</p>
            )}
            {r.nearby.map((c) => (
              <div key={c.university + c.name} className="row between">
                <p>
                  {c.university} · {c.name} {c.demo && "· DEMO"}
                </p>
                <b>{(c.distance / 1000).toFixed(2)} km</b>
              </div>
            ))}
            <small>
              Điểm công khai được làm tròn. Khoảng cách đo theo đường chim bay.
            </small>
          </section>
          <section className="stack">
            <h2>Đánh giá từ người đã xem phòng</h2>
            {r.reviews.length ? (
              r.reviews.map((v) => (
                <blockquote key={v.created} className="stack panel">
                  <b className="row">
                    <Star size={16} />
                    Phòng {v.rating}/5 · Chủ trọ {v.owner_rating}/5
                  </b>
                  {v.body}
                  <small>{localDate(v.created)}</small>
                </blockquote>
              ))
            ) : (
              <p>Chưa có đánh giá được duyệt.</p>
            )}
            <div className="row wrapLine">
              <Button
                variant="outline"
                onClick={() => member(() => set("review"))}
              >
                Viết đánh giá
              </Button>
              <Button
                variant="ghost"
                onClick={() => member(() => set("report"))}
              >
                <Flag />
                Báo cáo tin
              </Button>
            </div>
          </section>
        </div>
        <aside className="panel stack bookingCard">
          <h2>{money(r.rent)} / tháng</h2>
          <p>
            {r.monthly === null
              ? "Chưa đủ phí để tính tổng tháng"
              : "Tổng ước tính " + money(r.monthly) + " mỗi tháng"}
          </p>
          <hr />
          <h3>{r.display}</h3>
          <p>Chủ trọ đã được duyệt</p>
          <div className="visitActions">{actions}</div>
          <Link className="textLink row" href="/me/compare">
            Xem bảng so sánh <ArrowUpRight size={17} />
          </Link>
        </aside>
      </div>
      {more.data?.items.some((v) => v.id !== r.id) && (
        <Rail title="Phòng cùng khu vực" href={url({ district: r.district })}>
          {more.data?.items
            .filter((v) => v.id !== r.id)
            .map((v) => (
              <Card room={v} key={v.id} />
            ))}
        </Rail>
      )}
      <Sheet
        open={!!panel}
        title={
          panel === "visit"
            ? "Hẹn xem phòng"
            : panel === "report"
              ? "Báo cáo tin"
              : "Đánh giá phòng"
        }
        onClose={() => set("")}
      >
        {panel === "visit" ? (
          <VisitForm
            r={r}
            onBooked={() => {
              set("");
              router.push("/me/appointments");
            }}
          />
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void act(
                "listings/" +
                  r.id +
                  (panel === "report" ? "/reports" : "/reviews"),
                "POST",
                panel === "report"
                  ? { reason: report }
                  : { rating, owner_rating: host, body: report },
                "Đã gửi để quản trị viên xem xét",
                () => {
                  set("");
                  setReport("");
                },
              );
            }}
          >
            {panel === "review" && (
              <>
                <p>
                  Chỉ tài khoản đã hoàn thành lịch xem phòng được gửi đánh giá.
                </p>
                {["Phòng", "Chủ trọ"].map((s, i) => (
                  <label key={s}>
                    {s}
                    <select
                      value={i ? host : rating}
                      onChange={(e) => (i ? rateOwner : rate)(+e.target.value)}
                    >
                      {[5, 4, 3, 2, 1].map((x) => (
                        <option key={x} value={x}>
                          {x} / 5
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </>
            )}
            <label>
              {panel === "review" ? "Nhận xét" : "Lý do báo cáo"}
              <textarea
                required
                minLength={3}
                maxLength={5000}
                value={report}
                onChange={(e) => setReport(e.target.value)}
              />
            </label>
            <Button type="submit" disabled={busy}>
              Gửi
            </Button>
          </form>
        )}
      </Sheet>
    </>
  );
}
