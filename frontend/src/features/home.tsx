"use client";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  ChevronDown,
  GraduationCap,
  HeartHandshake,
  House,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  url,
  useData,
  useViewer,
  type Filter,
  type Result,
  type School,
} from "../shared/api";
import { ownerHref } from "../shared/shell";
import { Button, Empty, Pending, Rail, Sheet } from "../shared/ui";
import { Card } from "./listing";
import { CampusPicker, handOffLocation, useLocation } from "./location";

const budget = [
  ["Mọi mức giá", 0],
  ["Dưới 2 triệu", 2000000],
  ["Dưới 3 triệu", 3000000],
  ["Dưới 4 triệu", 4000000],
  ["Dưới 5 triệu", 5000000],
] as const;
const types = ["Loại phòng", "Phòng trọ", "Studio", "Căn hộ mini"];
export function Home() {
  const viewer = useViewer().data,
    router = useRouter(),
    gps = useLocation();
  const [ai, setAI] = useState(false),
    [q, setQ] = useState(""),
    [pick, setPick] = useState(false),
    [kind, setKind] = useState(""),
    [max, setMax] = useState(0);
  const [tab, setTab] = useState(0);
  const schools = useData<School[]>("universities");
  const filter: Filter = [
    { sort: "new" },
    { max: 3000000, sort: "low" },
    { verified: true },
    { must: ["AC"] },
  ][tab];
  const list = useData<Result>("search/advanced", { limit: 8, ...filter });
  const recent = useData<Result>("search/advanced", { limit: 4, sort: "new" });
  const cheap = useData<Result>("search/advanced", {
    limit: 6,
    max: 3000000,
    sort: "recommended",
  });
  const verified = useData<Result>("search/advanced", {
    limit: 6,
    verified: true,
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (ai) {
      if (term) sessionStorage.setItem("trooi-prompt", term);
      router.push("/assistant");
      return;
    }
    router.push(
      url({
        q: term || undefined,
        max: max || undefined,
        kind: kind || undefined,
      }),
    );
  }
  return (
    <>
      <section className="hero">
        <div className="wrap heroInner">
          <div className="heroCopy">
            <h1>
              Tìm phòng trọ
              <br />
              <span>vừa ý bạn.</span>
            </h1>
            <p>
              Chọn nơi ở phù hợp với vị trí, tiện nghi và ngân sách của bạn.
            </p>
          </div>
          <form onSubmit={submit} className="homeSearch">
            <div className="modeTabs">
              <button
                type="button"
                aria-pressed={!ai}
                onClick={() => setAI(false)}
              >
                <Search /> Tìm phòng
              </button>
              <button
                type="button"
                aria-pressed={ai}
                onClick={() => setAI(true)}
              >
                <Sparkles /> Hỏi TroAI
              </button>
            </div>
            <div className="searchSurface">
              <div className="locationField">
                {ai ? <Sparkles /> : <MapPin />}
                <input
                  type="search"
                  name="q"
                  aria-label="Nơi muốn tìm phòng"
                  placeholder={
                    ai
                      ? "Mình cần phòng có máy lạnh dưới 3 triệu…"
                      : "Bạn muốn ở đâu?"
                  }
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  maxLength={ai ? 600 : 160}
                />
              </div>
              {!ai && (
                <>
                  <label className="choice">
                    <Wallet />
                    <select
                      aria-label="Khoảng giá"
                      value={max}
                      onChange={(e) => setMax(+e.target.value)}
                    >
                      {budget.map(([t, p]) => (
                        <option key={p} value={p}>
                          {p === 0 ? "Mức giá" : t}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                  <label className="choice">
                    <House />
                    <select
                      aria-label="Loại phòng"
                      value={kind}
                      onChange={(e) => setKind(e.target.value)}
                    >
                      {types.map((t, i) => (
                        <option key={t} value={i ? t : ""}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                </>
              )}
              <Button type="submit" className="runSearch">
                {ai ? <Sparkles /> : <Search />}
                {ai ? "Hỏi TroAI" : "Tìm kiếm"}
              </Button>
            </div>
          </form>
          <div className="heroActions">
            <button
              onClick={() =>
                gps.locate((p) => {
                  handOffLocation(p);
                  router.push("/map?location=current");
                })
              }
            >
              <LocateFixed /> {gps.loading ? "Đang định vị…" : "Gần tôi"}
            </button>
            <button onClick={() => setPick(true)}>
              <GraduationCap /> Gần trường
            </button>
            <Link href="/map">
              <MapIcon /> Bản đồ
            </Link>
          </div>
          {gps.error && (
            <p role="alert" className="gpsError">
              {gps.error}
            </p>
          )}
        </div>
      </section>
      <div className="wrap homepage">
        <section className="section mainSection">
          <div className="row between sectionHead">
            <h2>Khám phá phòng trọ</h2>
            <Link className="more" href={url(filter)}>
              Xem tất cả <ArrowRight size={18} />
            </Link>
          </div>
          <div className="row chips scroller" aria-label="Nhóm phòng">
            {["Mới cập nhật", "Dưới 3 triệu", "Đã xác minh", "Có máy lạnh"].map(
              (t, i) => (
                <Button
                  key={t}
                  onClick={() => setTab(i)}
                  variant={tab === i ? "default" : "outline"}
                  aria-pressed={tab === i}
                >
                  {t}
                </Button>
              ),
            )}
            <Link href="/search?filters=1" className="btn outline-btn">
              <SlidersHorizontal size={17} /> Bộ lọc
            </Link>
          </div>
          <Pending
            loading={list.isPending}
            error={list.error}
            retry={list.refetch}
          >
            {list.data?.items.length ? (
              <div className="gridRooms homeGrid">
                {list.data.items.map((room) => (
                  <Card key={room.id} room={room} />
                ))}
              </div>
            ) : (
              <Empty title="Chưa có phòng trong nhóm này">
                <Link className="more" href="/search">
                  Xem các phòng khác <ArrowRight size={17} />
                </Link>
              </Empty>
            )}
          </Pending>
        </section>
        <Rail title="Tìm phòng gần trường" href="/universities">
          <Pending
            loading={schools.isLoading}
            error={schools.error}
            retry={schools.refetch}
          >
            {schools.data?.length ? (
              schools.data.map((s) => (
                <Link
                  key={s.id}
                  className="campusCard"
                  href={"/universities/" + s.id}
                >
                  <GraduationCap size={30} />
                  <div>
                    <h3>{s.aliases[0] ?? s.name}</h3>
                    <p>{s.name}</p>
                    <small>
                      {s.campuses.length} cơ sở {s.demo ? "· DEMO" : ""}
                    </small>
                  </div>
                  <ArrowUpRight size={18} />
                </Link>
              ))
            ) : (
              <Empty title="Chưa có cơ sở được công bố" />
            )}
          </Pending>
        </Rail>
        <div className="aiBand">
          <div>
            <h2>
              <Sparkles /> TroAI
            </h2>
            <p>
              Cho biết nơi bạn học, ngân sách và tiện ích cần có. TroAI giúp bạn
              lọc phòng và xem từng khoản chi.
            </p>
          </div>
          <Link className="btn primary" href="/assistant">
            Tìm cùng TroAI <ArrowRight />
          </Link>
        </div>
        {[
          [cheap, "Phòng dưới 3 triệu", { max: 3000000 }],
          [verified, "Tin đã xác minh", { verified: true }],
          [recent, "Tin mới đăng", { sort: "new" }],
        ]
          .map(([r, t, f]) => ({
            r: r as typeof recent,
            t: String(t),
            f: f as Filter,
          }))
          .filter(
            (x) =>
              x.r.data?.items.length && (x.t !== "Tin mới đăng" || tab !== 0),
          )
          .map(({ r, t, f }) => (
            <Rail key={t} title={t} href={url(f)}>
              {r.data?.items.map((item) => (
                <Card key={item.id} room={item} />
              ))}
            </Rail>
          ))}
        <section className="section">
          <h2>Cách tìm phòng trên Trọ Ơi</h2>
          <div className="steps">
            {[
              [
                MapPin,
                "Chọn vị trí",
                "Tìm quanh trường, nơi làm việc hoặc vị trí hiện tại.",
              ],
              [
                Wallet,
                "So sánh chi phí",
                "Nhập lượng điện, nước dự kiến để tính ngân sách.",
              ],
              [
                CalendarCheck,
                "Hẹn xem phòng",
                "Chọn khung giờ và chờ chủ trọ xác nhận.",
              ],
            ].map(([I, t, d]) => {
              const Icon = I as typeof Search;
              return (
                <div key={String(t)}>
                  <Icon />
                  <h3>{String(t)}</h3>
                  <p>{String(d)}</p>
                </div>
              );
            })}
          </div>
        </section>
        <div className="ownerBand">
          <HeartHandshake size={34} />
          <h2>Bạn có phòng cho thuê?</h2>
          <Link href={ownerHref(viewer)} className="btn primary">
            Đăng tin cho thuê <ArrowUpRight />
          </Link>
        </div>
      </div>
      <Sheet
        title="Chọn cơ sở trường"
        open={pick}
        onClose={() => setPick(false)}
      >
        <CampusPicker
          onChoose={(c) => {
            setPick(false);
            router.push(url({ campus: c.id, radius: 3000, sort: "nearest" }));
          }}
        />
      </Sheet>
    </>
  );
}
