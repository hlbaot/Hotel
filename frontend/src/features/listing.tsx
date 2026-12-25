"use client";
import { amenities, Listing, money } from "@tro/shared";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Heart,
  Images,
  MapPin,
  Maximize,
  Scale,
  ShieldCheck,
  Star,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api, localDate, useAction, useData, useViewer } from "../shared/api";
type Row = { listing_id: string; collection?: string };
export function Save({
  room,
  compare = false,
  full = false,
}: {
  room: Listing;
  compare?: boolean;
  full?: boolean;
}) {
  const viewer = useViewer();
  const u = viewer.data,
    router = useRouter(),
    { act, busy } = useAction();
  const path = compare ? "me/compare" : "me/favorites";
  const rows = useData<Row[]>(path, undefined, !!u);
  const done = rows.data?.some((r) => r.listing_id === room.id);
  const Icon = compare ? Scale : Heart;
  const title = compare
    ? done
      ? "Bỏ so sánh"
      : "So sánh"
    : done
      ? "Bỏ lưu"
      : "Lưu phòng";
  return (
    <button
      disabled={busy}
      className={
        (full ? "btn outline-btn" : "icon save") + (done ? " saved" : "")
      }
      aria-label={title + " " + room.title}
      title={title}
      aria-pressed={!!done}
      onClick={async () => {
        const session = u === undefined ? await viewer.refetch() : viewer;
        if (session.error) {
          toast.error(session.error.message);
          return;
        }
        if (!session.data)
          return router.push(
            "/login?next=" +
              encodeURIComponent(location.pathname + location.search),
          );
        const saved =
          rows.data ??
          (await api<Row[]>(path).catch((error: Error) => {
            toast.error(error.message);
            return null;
          }));
        if (!saved) return;
        const alreadySaved = saved.some((row) => row.listing_id === room.id);
        void act(
          path + "/" + room.id,
          alreadySaved ? "DELETE" : "PUT",
          {},
          alreadySaved
            ? "Đã bỏ khỏi danh sách"
            : compare
              ? "Đã thêm vào so sánh"
              : "Đã lưu phòng",
        );
      }}
    >
      <Icon size={19} fill={done && !compare ? "currentColor" : "none"} />
      {full && title}
    </button>
  );
}
export const price = (n: number) =>
  new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(
    n / 1000000,
  ) + " triệu";
export function Card({
  room: r,
  onSelect,
  selected = false,
}: {
  room: Listing;
  onSelect?: (id: string) => void;
  selected?: boolean;
}) {
  const [at, setAt] = useState(0);
  const url = "/rooms/" + r.slug;
  return (
    <article
      className={"roomCard " + (selected ? "highlight" : "")}
      onMouseEnter={() => onSelect?.(r.id)}
      onFocus={() => onSelect?.(r.id)}
    >
      <div className="photoWrap">
        <Link aria-label={r.title} href={url} tabIndex={-1}>
          {r.photos[at] ? (
            <Image
              src={r.photos[at]}
              alt={r.title}
              fill
              sizes="(max-width: 600px) 88vw, (max-width: 980px) 45vw, 300px"
            />
          ) : (
            <Camera />
          )}
        </Link>
        <div className="photoTags">
          {r.demo && <span className="demo">DEMO</span>}
          {r.verified_at && (
            <span className="verified">
              <ShieldCheck size={14} /> Đã xác minh
            </span>
          )}
        </div>
        <Save room={r} />
        {r.photos.length > 1 && (
          <>
            <button
              className="photoPrev"
              onClick={() =>
                setAt((at + r.photos.length - 1) % r.photos.length)
              }
              aria-label="Ảnh trước"
            >
              <ChevronLeft />
            </button>
            <button
              className="photoNext"
              onClick={() => setAt((at + 1) % r.photos.length)}
              aria-label="Ảnh sau"
            >
              <ChevronRight />
            </button>
            <span className="photoCount">
              <Images size={13} />
              {at + 1}/{r.photos.length}
            </span>
          </>
        )}
      </div>
      <div className="cardText">
        <div className="row between">
          <strong>
            {price(r.rent)} <small>/ tháng</small>
          </strong>
          {r.rating != null && (
            <span className="row">
              <Star size={15} />
              {r.rating}
            </span>
          )}
        </div>
        <h3>
          <Link href={url}>{r.title}</Link>
        </h3>
        <div className="roomMeta">
          <MapPin />
          {r.district}, {r.city}
        </div>
        <div className="roomMeta">
          <Maximize />
          {r.area} m² <span>·</span>
          {r.kind}
          {r.distance != null && (
            <> · {(r.distance / 1000).toFixed(1)} km thẳng</>
          )}
        </div>
        {r.travelMinutes != null && (
          <div className="roomMeta">
            Khoảng {Math.ceil(r.travelMinutes)} phút theo tuyến
          </div>
        )}
        <div className="row wrapLine miniTags">
          {r.amenities.slice(0, 3).map((code) => (
            <span key={code}>
              {amenities[code as keyof typeof amenities] ?? code}
            </span>
          ))}
        </div>
        <div className="between row costline">
          <div>
            <b>
              {r.monthly === null
                ? "Chưa đủ phí"
                : "Ước tính " + money(r.monthly)}
            </b>
            <small>Còn phòng · {localDate(r.updated)}</small>
          </div>
          <Save room={r} compare />
        </div>
      </div>
    </article>
  );
}
