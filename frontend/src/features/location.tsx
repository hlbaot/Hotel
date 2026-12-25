"use client";
import type { Campus, Point } from "@tro/shared";
import { GraduationCap, LocateFixed, MapPin, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { unaccent, useData, type School } from "../shared/api";
import { Button, Empty, Pending } from "../shared/ui";
export function useLocation() {
  const [position, setPosition] = useState<
      (Point & { accuracy: number }) | null
    >(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [watching, setWatching] = useState(false);
  const watch = useRef<number | null>(null),
    run = useRef(0);
  function stop() {
    run.current++;
    if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    setWatching(false);
    setLoading(false);
  }
  function clear() {
    stop();
    setPosition(null);
    setError("");
  }
  useEffect(() => {
    const cancel = () => {
      run.current++;
    };
    const end = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", end);
    return () => {
      document.removeEventListener("visibilitychange", end);
      if (watch.current != null)
        navigator.geolocation.clearWatch(watch.current);
      cancel();
    };
  }, []);
  function locate(onPoint: (p: Point) => void, live = false) {
    stop();
    if (!navigator.geolocation || !window.isSecureContext) {
      setError("Thiết bị chưa hỗ trợ định vị tại đây. Hãy nhập địa chỉ.");
      return;
    }
    setLoading(true);
    setError("");
    const seq = run.current;
    function success({ coords }: GeolocationPosition) {
      if (seq !== run.current) return;
      const p = { lon: coords.longitude, lat: coords.latitude };
      setPosition({ ...p, accuracy: coords.accuracy });
      setLoading(false);
      onPoint(p);
    }
    function denied(e: GeolocationPositionError) {
      if (seq !== run.current) return;
      stop();
      setError(
        ({
          1: "Bạn đã từ chối vị trí.",
          2: "Chưa xác định được vị trí.",
          3: "Đã quá thời gian định vị.",
        }[e.code] ?? "Định vị bị gián đoạn.") +
          " Bạn có thể nhập khu vực hoặc chọn trường.",
      );
    }
    const options = {
      timeout: 10000,
      maximumAge: 30000,
      enableHighAccuracy: true,
    };
    if (live) {
      setWatching(true);
      watch.current = navigator.geolocation.watchPosition(
        success,
        denied,
        options,
      );
    } else navigator.geolocation.getCurrentPosition(success, denied, options);
  }
  return { position, error, loading, locate, clear, watching, stop };
}
export function CampusPicker({
  onChoose,
  campuses,
}: {
  onChoose: (c: Campus) => void;
  campuses?: Campus[];
}) {
  const [q, setQ] = useState("");
  const data = useData<School[]>("universities", undefined, !campuses);
  const matches =
    campuses ??
    data.data?.flatMap((s) =>
      s.campuses.filter((c) =>
        unaccent([s.name, ...s.aliases, c.name, c.address].join(" ")).includes(
          unaccent(q),
        ),
      ),
    ) ??
    [];
  return (
    <div className="stack">
      {!campuses && (
        <input
          type="search"
          aria-label="Tên trường"
          placeholder="Tên trường, viết tắt hoặc địa chỉ"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      )}
      <Pending
        loading={!campuses && data.isLoading}
        error={data.error}
        retry={data.refetch}
      >
        {matches.length ? (
          <div className="menuList">
            {matches.map((c) => (
              <button key={c.id} onClick={() => onChoose(c)}>
                <GraduationCap />
                <div>
                  <b>
                    {c.university} · {c.name}
                  </b>
                  <p>{c.address}</p>
                  {c.demo && <small>DEMO · Điểm giả lập</small>}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <Empty title="Chưa có cơ sở phù hợp" />
        )}
      </Pending>
    </div>
  );
}
export function ManualPoint({ onPick }: { onPick: (p: Point) => void }) {
  const [q, setQ] = useState(""),
    [term, setTerm] = useState("");
  const geo = useData<(Point & { name: string })[]>(
    "locations/geocode",
    { q: term },
    !!term,
  );
  return (
    <div className="stack">
      <div className="row">
        <input
          type="search"
          aria-label="Địa chỉ điểm đến"
          placeholder="Nhập địa chỉ điểm đến"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Button variant="outline" onClick={() => setTerm(q.trim())}>
          Tra cứu
        </Button>
      </div>
      {term && (
        <Pending loading={geo.isLoading} error={geo.error} retry={geo.refetch}>
          {geo.data?.map((p) => (
            <button
              key={p.lat + ":" + p.lon}
              className="row"
              onClick={() => onPick({ lon: p.lon, lat: p.lat })}
            >
              <MapPin />
              {p.name}
            </button>
          ))}
          {!geo.data?.length && <p>Chưa có vị trí phù hợp.</p>}
        </Pending>
      )}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          onPick({ lat: Number(f.get("lat")), lon: Number(f.get("lon")) });
        }}
      >
        <h3>Nhập tọa độ thủ công</h3>
        <div className="cols2">
          <label>
            Vĩ độ
            <input
              name="lat"
              max={90}
              min={-90}
              required
              step="any"
              type="number"
            />
          </label>
          <label>
            Kinh độ
            <input
              name="lon"
              max={180}
              min={-180}
              required
              type="number"
              step="any"
            />
          </label>
        </div>
        <Button type="submit">Dùng điểm này</Button>
      </form>
    </div>
  );
}
export function GPS({
  gps,
  onPoint,
  onClear,
}: {
  gps: ReturnType<typeof useLocation>;
  onPoint: (p: Point) => void;
  onClear: () => void;
}) {
  return (
    <div className="stack">
      <p>
        Vị trí chỉ dùng để tìm khoảng cách trong phiên này. Bạn có thể chọn điểm
        thủ công.
      </p>
      <Button disabled={gps.loading} onClick={() => gps.locate(onPoint)}>
        <LocateFixed />
        {gps.loading
          ? "Đang lấy vị trí…"
          : gps.position
            ? "Cập nhật vị trí"
            : "Cho phép truy cập vị trí hiện tại"}
      </Button>
      {gps.error && <p role="alert">{gps.error}</p>}
      {gps.position && (
        <>
          <p>Độ chính xác khoảng {Math.round(gps.position.accuracy)} m</p>
          <div className="row wrapLine">
            <Button
              variant="outline"
              onClick={() =>
                gps.watching ? gps.stop() : gps.locate(onPoint, true)
              }
            >
              {gps.watching ? "Dừng theo dõi" : "Theo dõi khi mở bản đồ"}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                gps.clear();
                onClear();
              }}
            >
              <X /> Xóa vị trí
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

let handedOff: Point | undefined;
export function handOffLocation(p: Point) {
  handedOff = p;
}
export function takeLocation() {
  const p = handedOff;
  handedOff = undefined;
  return p;
}
