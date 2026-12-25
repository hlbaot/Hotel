"use client";
import { useSyncExternalStore } from "react";
import {
  amenities,
  defaults,
  estimate,
  money,
  type Campus,
  type Listing,
  type Point,
  type Usage,
} from "@tro/shared";
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Search as Glass,
  GraduationCap,
  List,
  LocateFixed,
  Map as MapIcon,
  Navigation,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  logSearch,
  parseUrl,
  unaccent,
  url,
  useData,
  useViewer,
  type Filter,
  type Result,
  type School,
} from "../shared/api";
import { Button, Empty, Page, Pending, Sheet } from "../shared/ui";
import { Card } from "./listing";
import {
  CampusPicker,
  GPS,
  ManualPoint,
  takeLocation,
  useLocation,
} from "./location";
export const RoomMap = dynamic(() => import("./map").then((m) => m.GeoMap), {
  ssr: false,
  loading: () => <div className="skeleton" />,
});
export function Amenities({
  value = [],
  onChange,
}: {
  value?: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div className="checkGrid">
      {Object.entries(amenities).map(([c, v]) => (
        <label key={c}>
          <input
            type="checkbox"
            checked={value.includes(c)}
            onChange={(e) =>
              onChange(
                e.target.checked ? [...value, c] : value.filter((x) => x !== c),
              )
            }
          />
          {v}
        </label>
      ))}
    </div>
  );
}
export function Assumptions({
  usage,
  set,
}: {
  usage?: Usage;
  set: (u: Usage) => void;
}) {
  return (
    <div className="cols2">
      {Object.entries({
        kwh: "Điện (kWh)",
        waterM3: "Nước (m³)",
        vehicles: "Số xe",
        travel: "Đi lại (đ)",
      }).map(([k, t]) => {
        const key = k as keyof Usage;
        return (
          <label key={k}>
            {t}
            <input
              type="number"
              inputMode="numeric"
              min="0"
              max={
                { kwh: 2000, waterM3: 500, vehicles: 10, travel: 1000000000 }[
                  key
                ]
              }
              value={usage?.[key] ?? defaults[key]}
              onChange={(e) =>
                set({
                  ...usage,
                  [key]: Math.min(
                    Number(e.target.max),
                    Math.max(0, Math.floor(Number(e.target.value))),
                  ),
                })
              }
            />
          </label>
        );
      })}
    </div>
  );
}
export function Calculator({ listing: r }: { listing: Listing }) {
  const [usage, set] = useState<Usage>({}),
    c = estimate(r, usage);
  return (
    <div className="stack">
      <Assumptions usage={usage} set={set} />
      {Object.entries(c.lines).map(([k, v]) => (
        <div className="row between" key={k}>
          <p>{k}</p>
          <b>{money(v)}</b>
        </div>
      ))}
      <hr />
      <div className="row between">
        <b>
          {c.missing.length ? "Tạm tính phần đã biết" : "Ước tính mỗi tháng"}
        </b>
        <b className="textLink">{money(c.known)}</b>
      </div>
      <div className="row between">
        Tiền cọc một lần <b>{money(r.deposit)}</b>
      </div>
      <div className="row between">
        Dự kiến khi nhận phòng <b>{money(c.initial)}</b>
      </div>
      <small>
        {c.missing.length
          ? "Chưa có đơn giá: " + c.missing.join(", ") + ". "
          : ""}
        Tổng thay đổi theo mức sử dụng. Điện tính theo kWh, nước theo m³, xe
        theo chiếc.
      </small>
    </div>
  );
}
export function Filters({
  initial,
  onApply,
  children,
}: {
  initial: Filter;
  onApply: (f: Filter) => void;
  children?: ReactNode;
}) {
  const [draft, set] = useState<Filter>(initial);
  const fields = [
    ["min", "Giá thuê từ (đ)"],
    ["max", "Giá thuê đến (đ)"],
    ["total", "Tổng tháng tối đa (đ)"],
    ["deposit", "Cọc tối đa (đ)"],
    ["area", "Diện tích từ (m²)"],
    ["areaMax", "Đến (m²)"],
  ] as const;
  function update(k: keyof Filter, v: string | number | boolean | undefined) {
    set({ ...draft, [k]: v === "" ? undefined : v });
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (
          (draft.min ?? 0) > (draft.max ?? Infinity) ||
          (draft.area ?? 0) > (draft.areaMax ?? Infinity)
        )
          return toast.error("Mức tối đa phải lớn hơn hoặc bằng mức tối thiểu");
        onApply({ ...draft, page: 1 });
      }}
    >
      <div className="cols2">
        <label>
          Tỉnh, thành
          <input
            value={draft.city ?? ""}
            onChange={(e) => update("city", e.target.value)}
          />
        </label>
        <label>
          Quận, khu vực
          <input
            value={draft.district ?? ""}
            onChange={(e) => update("district", e.target.value)}
          />
        </label>
        {fields.map(([key, text]) => (
          <label key={key}>
            {text}
            <input
              min="0"
              max={key.startsWith("area") ? 5000 : 1000000000}
              type="number"
              inputMode="numeric"
              value={draft[key] ?? ""}
              onChange={(e) =>
                update(key, e.target.value ? +e.target.value : undefined)
              }
            />
          </label>
        ))}
        <label>
          Loại phòng
          <select
            value={draft.kind ?? ""}
            onChange={(e) => update("kind", e.target.value)}
          >
            <option value="">Tất cả</option>
            {["Phòng trọ", "Studio", "Căn hộ mini"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Ngày vào ở
          <input
            type="date"
            value={draft.date ?? ""}
            onChange={(e) => update("date", e.target.value)}
          />
        </label>
        <label>
          Cập nhật trong
          <select
            value={draft.days ?? ""}
            onChange={(e) =>
              update("days", e.target.value ? +e.target.value : undefined)
            }
          >
            <option value="">Mọi thời điểm</option>
            {[1, 3, 7, 14, 30].map((n) => (
              <option key={n} value={n}>
                {n} ngày
              </option>
            ))}
          </select>
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={!!draft.verified}
            onChange={(e) => update("verified", e.target.checked || undefined)}
          />{" "}
          Tin đã xác minh
        </label>
      </div>
      <fieldset>
        <legend>Tiện nghi bắt buộc</legend>
        <Amenities
          value={draft.must}
          onChange={(must) => set({ ...draft, must })}
        />
      </fieldset>
      <details>
        <summary>Tiện nghi ưu tiên</summary>
        <Amenities
          value={draft.prefer}
          onChange={(prefer) => set({ ...draft, prefer })}
        />
      </details>
      <details open={!!draft.total}>
        <summary>Ước tính chi phí mỗi tháng</summary>
        <Assumptions
          usage={draft.usage}
          set={(usage) => set({ ...draft, usage })}
        />
        <small>Lọc theo tổng sẽ loại các phòng chưa báo đủ phí.</small>
      </details>
      <details>
        <summary>Điều chỉnh gợi ý</summary>
        {[
          "Khoảng cách",
          "Giá thuê",
          "Chi phí",
          "Tiện nghi",
          "Độ mới và xác minh",
        ].map((name, i) => {
          const weights = draft.weights ?? [0.3, 0.25, 0.2, 0.15, 0.1];
          return (
            <label key={name}>
              {name} · {Math.round(weights[i] * 100)}
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(weights[i] * 100)}
                onChange={(e) =>
                  set({
                    ...draft,
                    weights: weights.map((v, n) =>
                      n === i ? +e.target.value / 100 : v,
                    ),
                  })
                }
              />
            </label>
          );
        })}
      </details>
      <label className="row">
        <input
          type="checkbox"
          checked={!!draft.semantic}
          onChange={(e) => update("semantic", e.target.checked || undefined)}
        />{" "}
        Dùng tìm kiếm ngữ nghĩa cho từ khóa nếu máy chủ đã cấu hình
      </label>
      {children}
      <div className="fieldActions">
        <Button variant="outline" onClick={() => set({})}>
          Đặt lại
        </Button>
        <Button type="submit">
          <Check /> Áp dụng
        </Button>
      </div>
    </form>
  );
}
const desktopMap = "(min-width:981px)";
function subscribeDesktop(listener: () => void) {
  const query = matchMedia(desktopMap);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
function desktopSnapshot() {
  return matchMedia(desktopMap).matches;
}
export function SearchPage({ map = false }: { map?: boolean }) {
  const params = useSearchParams(),
    router = useRouter(),
    pathname = usePathname();
  const [f, setF] = useState<Filter>(() => parseUrl(params.toString())),
    [q, setQ] = useState(f.q ?? ""),
    [panel, setPanel] = useState(params.has("filters") ? "filter" : ""),
    [selected, select] = useState(""),
    [listMobile, toggle] = useState(!map),
    [suggest, suggesting] = useState(false);
  const showDesktopMap = useSyncExternalStore(
    subscribeDesktop,
    desktopSnapshot,
    () => false,
  );
  const gps = useLocation(),
    viewer = useViewer().data;
  const query = useDeferredValue(q);
  const schools = useData<School[]>("universities");
  const campuses = schools.data?.flatMap((s) => s.campuses) ?? [];
  const campus = campuses.find((c) => c.id === f.campus);
  const schoolHits =
    schools.data
      ?.filter((s) =>
        unaccent([s.name, ...s.aliases].join(" ")).includes(unaccent(query)),
      )
      .slice(0, 4) ?? [];
  const body = { ...f, limit: listMobile ? 12 : 80 };
  const result = useData<Result>("search/advanced", body);
  const rows = result.data?.items ?? [],
    current = rows.find((x) => x.id === selected),
    count = result.data?.count ?? 0;
  const sort = f.sort ?? "recommended",
    page = f.page ?? 1;
  const point = campus ?? f.origin ?? f.destinations?.[0];
  function change(next: Filter, keepPage = false) {
    const update = { ...next, page: keepPage ? next.page : undefined };
    setF(update);
    setQ(update.q ?? "");
    select("");
    setPanel("");
    suggesting(false);
    window.history.replaceState(null, "", url(update, pathname));
  }
  function gpsChange(origin: Point) {
    change({
      ...f,
      origin,
      destinations: undefined,
      campus: undefined,
      bbox: undefined,
      radius: f.radius ?? 3000,
      sort: "nearest",
    });
  }
  const asksLocation = params.has("location");
  useEffect(() => {
    const timer = requestAnimationFrame(() => {
      const origin = asksLocation ? takeLocation() : undefined;
      if (asksLocation && !origin) setPanel("location");
      if (origin)
        setF((prev) => ({
          ...prev,
          origin,
          campus: undefined,
          destinations: undefined,
          radius: 3000,
          sort: "nearest",
        }));
    });
    return () => cancelAnimationFrame(timer);
  }, [asksLocation]);
  useEffect(() => {
    if (!viewer || !result.isSuccess || f.origin || f.destinations || f.bbox)
      return;
    const timer = setTimeout(
      () => void logSearch(f).catch(() => undefined),
      850,
    );
    return () => clearTimeout(timer);
  }, [result.isSuccess, f, viewer]);
  function resetLocation() {
    gps.clear();
    change({
      ...f,
      origin: undefined,
      campus: undefined,
      radius: undefined,
      bbox: undefined,
      destinations: undefined,
      sort: "recommended",
    });
  }
  function choose(c: Campus) {
    gps.clear();
    change({
      ...f,
      q: undefined,
      origin: undefined,
      destinations: undefined,
      bbox: undefined,
      campus: c.id,
      radius: 3000,
      sort: "nearest",
    });
  }
  async function save() {
    if (!viewer)
      return router.push(
        "/login?next=" +
          encodeURIComponent(location.pathname + location.search),
      );
    if (f.origin || f.destinations || f.bbox)
      return toast.info(
        "Chọn khu vực hoặc cơ sở công khai để lưu. Vị trí riêng tư chỉ dùng trong phiên.",
      );
    try {
      await logSearch(f, true);
      toast.success("Đã lưu và bật thông báo phòng mới");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  function switchView() {
    const next = !listMobile;
    toggle(next);
    setF({ ...f, page: 1 });
    window.history.replaceState(
      null,
      "",
      url({ ...f, page: 1 }, next ? "/search" : "/map"),
    );
  }
  const known = !!(f.campus || f.origin || f.destinations);
  const filtersCount = Object.entries(f).filter(
    ([k, v]) =>
      v !== undefined &&
      ![
        "q",
        "sort",
        "limit",
        "page",
        "origin",
        "campus",
        "radius",
        "bbox",
      ].includes(k),
  ).length;
  const mapView = (
    <RoomMap
      origin={point ? { lon: point.lon, lat: point.lat } : undefined}
      radius={f.radius}
      accuracy={gps.position?.accuracy}
      items={rows}
      selected={selected}
      onSelect={select}
      searching={result.isFetching}
      onMove={(bbox) => change({ ...f, bbox })}
    />
  );
  return (
    <div className={"explorer " + (!listMobile ? "mapOn" : "")}>
      <div className="searchTools">
        <div className="row toolInner">
          <form
            role="search"
            className="explorerInput row"
            onSubmit={(e) => {
              e.preventDefault();
              if (schoolHits.length && q.trim()) setPanel("campus");
              else
                change({ ...f, q: q.trim() || undefined, district: undefined });
            }}
          >
            <input
              aria-label="Tìm phòng"
              type="search"
              placeholder="Tên khu vực, đường, trường…"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                suggesting(true);
              }}
              onFocus={() => suggesting(true)}
              onBlur={() => setTimeout(() => suggesting(false), 220)}
            />
            <button aria-label="Tìm kiếm" className="icon">
              <Glass />
            </button>
            {suggest && q.trim() && schoolHits.length > 0 && (
              <div className="autoList menuList">
                {schoolHits.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => setPanel(s.id)}
                  >
                    <GraduationCap />
                    {s.name}
                  </button>
                ))}
              </div>
            )}
          </form>
          <Button
            variant="outline"
            onClick={() => setPanel("filter")}
            aria-label="Bộ lọc"
          >
            <SlidersHorizontal />
            <span className="hidePhone">Bộ lọc</span>
            {filtersCount > 0 && filtersCount}
          </Button>
          <Button className="viewToggle" onClick={switchView}>
            {listMobile ? <MapIcon /> : <List />}
            {listMobile ? "Bản đồ" : "Danh sách"}
          </Button>
          <Button className="saveSearch" variant="outline" onClick={save}>
            <BookmarkPlus /> Lưu tìm kiếm
          </Button>
        </div>
        <div className="row mapChips scroller">
          {known && (
            <Button variant="outline" onClick={resetLocation}>
              {campus
                ? campus.university + " · " + campus.name
                : f.destinations
                  ? "Nhiều điểm"
                  : "Vị trí đã chọn"}
              <X />
            </Button>
          )}
          <Button variant="outline" onClick={() => setPanel("location")}>
            <LocateFixed />
            Vị trí
          </Button>
          <Button variant="outline" onClick={() => setPanel("campus")}>
            <GraduationCap />
            Gần trường
          </Button>
          <Button variant="outline" onClick={() => setPanel("multi")}>
            <Navigation />
            Nhiều điểm
          </Button>
          {f.bbox && (
            <Button
              variant="outline"
              onClick={() => change({ ...f, bbox: undefined })}
            >
              Bỏ vùng bản đồ <X />
            </Button>
          )}
          {known && (
            <label className="row radius">
              <b>Bán kính</b>
              <input
                aria-label="Bán kính tìm"
                type="range"
                min={0}
                max={5}
                value={Math.max(
                  0,
                  [500, 1000, 2000, 3000, 5000, 10000].indexOf(
                    f.radius ?? 3000,
                  ),
                )}
                onChange={(e) =>
                  change({
                    ...f,
                    radius: [500, 1000, 2000, 3000, 5000, 10000][
                      +e.target.value
                    ],
                  })
                }
              />
              {(f.radius ?? 3000) / 1000} km
            </label>
          )}
          <Button className="phoneSave" variant="outline" onClick={save}>
            <BookmarkPlus />
            Lưu
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              gps.clear();
              change({});
            }}
          >
            Xóa lọc
          </Button>
        </div>
        {gps.error && <p className="gpsError">{gps.error}</p>}
      </div>
      <div className="splitMap">
        <div className="resultPane">
          <div className="row between resultsTop">
            <div>
              <h1>
                {result.isPending ? "Đang tìm…" : count + " phòng phù hợp"}
              </h1>
              {campus?.demo && <small>Cơ sở DEMO</small>}
              {result.data?.warning && <p>{result.data.warning}</p>}
            </div>
            <select
              aria-label="Sắp xếp"
              value={sort}
              onChange={(e) => change({ ...f, sort: e.target.value })}
            >
              {Object.entries({
                recommended: "Gợi ý cho bạn",
                new: "Mới cập nhật",
                low: "Giá thấp trước",
                high: "Giá cao trước",
                total: "Tổng phí thấp nhất",
                area: "Diện tích lớn nhất",
                ...(known ? { nearest: "Gần nhất" } : {}),
              }).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <Pending
            loading={result.isLoading}
            error={result.error}
            retry={result.refetch}
          >
            {rows.length ? (
              <>
                <div className="gridRooms">
                  {rows.map((r) => (
                    <Card
                      key={r.id}
                      room={r}
                      selected={r.id === selected}
                      onSelect={select}
                    />
                  ))}
                </div>
                <div className="row pageNav">
                  <Button
                    variant="outline"
                    disabled={page === 1}
                    onClick={() => change({ ...f, page: page - 1 }, true)}
                  >
                    <ChevronLeft />
                    Trước
                  </Button>
                  <span>Trang {page}</span>
                  <Button
                    variant="outline"
                    disabled={page * (result.data?.limit ?? 12) >= count}
                    onClick={() => change({ ...f, page: page + 1 }, true)}
                  >
                    Sau
                    <ChevronRight />
                  </Button>
                </div>
              </>
            ) : (
              <Empty title="Không có phòng phù hợp">
                <p>Thử tăng ngân sách hoặc mở rộng bán kính.</p>
                <Button onClick={() => change({})}>Xóa điều kiện</Button>
              </Empty>
            )}
          </Pending>
        </div>
        <aside className="mapPane">
          {(!listMobile || showDesktopMap) && mapView}
          {current && (
            <div className="pinPreview">
              <Link href={"/rooms/" + current.slug}>
                <b>
                  {money(current.rent)} / tháng {current.demo ? " · DEMO" : ""}
                </b>
                <p>{current.title}</p>
              </Link>
              <button
                className="icon"
                aria-label="Đóng xem trước"
                onClick={() => select("")}
              >
                <X />
              </button>
            </div>
          )}
          {!listMobile && (
            <button className="mapResults btn primary" onClick={switchView}>
              {count} phòng · Xem danh sách
            </button>
          )}
        </aside>
      </div>
      <Sheet
        title="Bộ lọc tìm phòng"
        open={panel === "filter"}
        onClose={() => setPanel("")}
        wide
      >
        <Filters initial={f} onApply={change} />
      </Sheet>
      <Sheet
        title="Chọn trường và cơ sở"
        open={panel === "campus" || !!schools.data?.some((s) => s.id === panel)}
        onClose={() => setPanel("")}
      >
        <CampusPicker
          campuses={schools.data?.find((s) => s.id === panel)?.campuses}
          onChoose={choose}
        />
      </Sheet>
      <Sheet
        title="Tìm quanh một điểm"
        open={panel === "location"}
        onClose={() => setPanel("")}
      >
        <div className="stack">
          <GPS gps={gps} onPoint={gpsChange} onClear={resetLocation} />
          <ManualPoint
            onPick={(p) => {
              gps.clear();
              gpsChange(p);
            }}
          />
        </div>
      </Sheet>
      <Sheet
        title="Cân bằng nhiều điểm đến"
        open={panel === "multi"}
        onClose={() => setPanel("")}
      >
        <Destinations
          list={campuses}
          onSet={(destinations, mode, routing) => {
            gps.clear();
            change({
              ...f,
              campus: undefined,
              origin: undefined,
              destinations,
              mode,
              routing,
              radius: undefined,
              sort: "nearest",
            });
          }}
        />
      </Sheet>
    </div>
  );
}
function Destinations({
  list,
  onSet,
}: {
  list: Campus[];
  onSet: (
    a: NonNullable<Filter["destinations"]>,
    mode: string,
    routing: boolean,
  ) => void;
}) {
  const [points, update] = useState<NonNullable<Filter["destinations"]>>([]),
    [mode, setMode] = useState("driving"),
    [consent, setConsent] = useState(false);
  function add(p: Point) {
    if (!points.some((o) => o.lat === p.lat && o.lon === p.lon))
      update([...points, { lat: p.lat, lon: p.lon, weight: 1, radius: 5000 }]);
  }
  return (
    <div className="stack">
      <p>
        Chọn 2–3 điểm. Hệ thống lọc theo bán kính từng điểm, rồi sắp xếp theo
        khoảng cách trung bình có trọng số.
      </p>
      {points.map((p, i) => (
        <div className="stack panel" key={i}>
          <div className="row between">
            <b>
              Điểm {i + 1} · {p.lat.toFixed(3)}, {p.lon.toFixed(3)}
            </b>
            <Button
              variant="ghost"
              onClick={() => update(points.filter((_, j) => i !== j))}
            >
              <Trash2 />
            </Button>
          </div>
          <div className="cols2">
            {(
              [
                ["weight", "Ưu tiên (1–10)"],
                ["radius", "Bán kính (m)"],
                ["maxMinutes", "Tối đa (phút)"],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={key === "weight" ? 10 : key === "radius" ? 100000 : 300}
                  value={p[key] ?? ""}
                  onChange={(e) =>
                    update(
                      points.map((a, j) =>
                        j === i
                          ? { ...a, [key]: +e.target.value || undefined }
                          : a,
                      ),
                    )
                  }
                />
              </label>
            ))}
          </div>
        </div>
      ))}
      {points.length < 3 && (
        <>
          <select
            aria-label="Chọn trường"
            value=""
            onChange={(e) => {
              const c = list.find((c) => c.id === e.target.value);
              if (c) add(c);
            }}
          >
            <option value="">Thêm cơ sở trường</option>
            {list.map((c) => (
              <option key={c.id} value={c.id}>
                {c.university} · {c.name}
              </option>
            ))}
          </select>
          <ManualPoint onPick={add} />
        </>
      )}
      <label>
        Phương tiện
        <select onChange={(e) => setMode(e.target.value)} value={mode}>
          <option value="driving">Ô tô</option>
          <option value="walking">Đi bộ</option>
          <option value="cycling">Xe đạp</option>
        </select>
      </label>
      <label className="row">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        Tính đường đi và cho phép gửi điểm đến đến dịch vụ chỉ đường.
      </label>
      <Button
        disabled={
          points.length < 2 ||
          points.some(
            (p) => !p.weight || !p.radius || (p.maxMinutes && !consent),
          )
        }
        onClick={() => onSet(points, mode, consent)}
      >
        Tìm phòng giữa các điểm
      </Button>
    </div>
  );
}
export function Universities({ keyId }: { keyId?: string }) {
  const { data, error, isLoading, refetch } = useData<School[]>("universities"),
    router = useRouter();
  const [q, setQ] = useState("");
  const school = data?.find((s) => s.id === keyId);
  return (
    <Page
      title={school?.name ?? "Tìm phòng gần trường"}
      sub="Chọn đúng cơ sở bạn theo học để tính khoảng cách."
    >
      <Pending loading={isLoading} error={error} retry={refetch}>
        {keyId ? (
          school ? (
            <CampusPicker
              campuses={school.campuses}
              onChoose={(c) =>
                router.push(
                  url({ campus: c.id, radius: 3000, sort: "nearest" }),
                )
              }
            />
          ) : (
            <Empty title="Chưa có thông tin trường này" />
          )
        ) : (
          <div className="stack">
            <input
              type="search"
              placeholder="Nhập tên trường, viết tắt…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Tìm trường"
            />
            <div className="cols3">
              {data
                ?.filter((s) =>
                  unaccent([s.name, ...s.aliases].join(" ")).includes(
                    unaccent(q),
                  ),
                )
                .map((s) => (
                  <Link
                    key={s.id}
                    className="panel stack"
                    href={"/universities/" + s.id}
                  >
                    <GraduationCap />
                    <h2>{s.aliases[0] ?? s.name}</h2>
                    <p>{s.name}</p>
                    <b>
                      {s.campuses.length} cơ sở {s.demo && "· DEMO"}{" "}
                      <ArrowRight className="inline" size={18} />
                    </b>
                  </Link>
                ))}
            </div>
          </div>
        )}
      </Pending>
    </Page>
  );
}
