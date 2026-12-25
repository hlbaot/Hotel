"use client";
import { useQueryClient } from "@tanstack/react-query";
import type { Campus, Listing, Point } from "@tro/shared";
import { money } from "@tro/shared";
import {
  Calculator as CalcIcon,
  GraduationCap,
  History,
  LocateFixed,
  MoveUpRight,
  Plus,
  RotateCw,
  Send,
  Sparkles,
  Square,
  Trash,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  api,
  url,
  useAction,
  useData,
  type Filter,
  type Result,
} from "../shared/api";
import { Button, Pending, Sheet, Spinner } from "../shared/ui";
import { Card } from "./listing";
import { CampusPicker, GPS, useLocation } from "./location";
import { Calculator, RoomMap } from "./search";
type Reply = {
  id: string;
  provider: string;
  answer: string;
  filter: Filter;
  items: Listing[];
  choices: Campus[];
  needBudget: boolean;
  needsGPS: boolean;
  compare: boolean;
};
type Turn = { id: string; question: string; answer: string; ids: string[] };
type Conversation = { id: string; title: string; ai_messages: Turn[] };
const prompts = [
  "Tìm phòng gần HUTECH dưới 3 triệu, có máy lạnh và WC riêng.",
  "Mình cần phòng ở Bình Thạnh, tiền thuê dưới 4 triệu.",
  "So sánh các phòng đã lưu",
  "Tìm phòng trong bán kính 2 km quanh mình.",
];
export function Assistant() {
  const [thread, setThread] = useState(""),
    [question, set] = useState(""),
    [draft, setDraft] = useState(""),
    [answer, reply] = useState<Reply>(),
    [stream, write] = useState(""),
    [problem, warn] = useState(""),
    [panel, show] = useState(""),
    [consent, agree] = useState(false),
    [typing, busy] = useState(false);
  const client = useQueryClient(),
    { act } = useAction(),
    gps = useLocation();
  const list = useData<{ id: string; title: string }[]>("ai/conversations");
  const history = useData<Conversation>(
    "ai/conversations/" + thread,
    undefined,
    !!thread && !typing,
  );
  const [controller, setController] = useState<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null),
    init = useRef(false);
  const last = history.data?.ai_messages.at(-1),
    ids = last?.ids ?? [];
  const refresh = useData<Result>(
    "search/advanced",
    { ids, limit: 12 },
    !!ids.length && !typing,
  );
  const items = answer?.items ?? refresh.data?.items ?? [];
  function stop() {
    controller?.abort();
  }
  function open(key = "") {
    stop();
    setThread(key);
    reply(undefined);
    show("");
    set("");
    setDraft("");
    write("");
    warn("");
    gps.clear();
  }
  async function ask(
    q: string,
    pick?: { mode?: "RENT" | "TOTAL"; origin?: Point; campus?: string },
  ) {
    if (typing || !q.trim() || q.length > 800) return;
    show("");
    setDraft(q);
    set("");
    busy(true);
    write("");
    warn("");
    reply(undefined);
    const ctrl = new AbortController();
    setController(ctrl);
    let received = false;
    try {
      const raw = JSON.stringify({
        conversation_id: thread || undefined,
        question: q,
        consent,
        ...pick,
      });
      const run = () =>
        fetch("/api/v1/ai/chat", {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
            "X-Trooi": "1",
          },
          body: raw,
          signal: ctrl.signal,
        });
      let res = await run();
      if (res.status === 401) {
        await api("auth/me");
        res = await run();
      }
      if (!res.ok || !res.body)
        throw Error((await res.json()).message ?? "TroAI đang bận.");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let pending = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        pending += value;
        const events = pending.split("\n\n");
        pending = events.pop() ?? "";
        for (const e of events) {
          if (!e.startsWith("data: ")) continue;
          const data = JSON.parse(e.slice(6)) as {
            text?: string;
            result?: Reply;
          };
          if (data.text) write((prev) => prev + data.text);
          if (data.result) {
            received = true;
            reply(data.result);
            setThread(data.result.id);
            setDraft("");
            void client.invalidateQueries({ queryKey: ["ai/conversations"] });
            void client.invalidateQueries({
              queryKey: ["ai/conversations/" + data.result.id],
            });
          }
        }
      }
      if (!received && !ctrl.signal.aborted)
        throw Error("Lượt tìm kiếm bị gián đoạn");
    } catch (e) {
      if (!ctrl.signal.aborted) warn((e as Error).message);
      set(q);
    } finally {
      busy(false);
      setController(null);
    }
  }
  useEffect(() => {
    if (init.current) return;
    init.current = true;
    const saved = sessionStorage.getItem("trooi-prompt");
    if (saved) {
      sessionStorage.removeItem("trooi-prompt");
      const raf = requestAnimationFrame(() => set(saved));
      return () => cancelAnimationFrame(raf);
    }
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [last?.id, stream, draft]);
  const menu = (
    <div className="stack">
      <Button onClick={() => open()}>
        <Plus />
        Trò chuyện mới
      </Button>
      <Pending loading={list.isLoading} error={list.error} retry={list.refetch}>
        <div className="menuList">
          {list.data?.map((c) => (
            <div className="row between" key={c.id}>
              <button
                className="grow text-left"
                onClick={() => {
                  open(c.id);
                }}
              >
                {c.title}
              </button>
              <button
                className="icon"
                aria-label="Xóa cuộc trò chuyện"
                onClick={() => {
                  if (confirm("Xóa toàn bộ hội thoại này?"))
                    void act(
                      "ai/conversations/" + c.id,
                      "DELETE",
                      undefined,
                      "Đã xóa",
                      () => {
                        if (thread === c.id) open();
                      },
                    );
                }}
              >
                <Trash size={17} />
              </button>
            </div>
          ))}
          {!list.data?.length && <p>Chưa có cuộc trò chuyện</p>}
        </div>
      </Pending>
    </div>
  );
  return (
    <div className="assistantGrid">
      <aside className="aiList">{menu}</aside>
      <section className="assistantMain">
        <div className="row between assistantHead">
          <h1 className="row">
            <Sparkles />
            TroAI
          </h1>
          <div className="row">
            <Button
              variant="ghost"
              className="historyBtn"
              onClick={() => show("history")}
              aria-label="Lịch sử TroAI"
            >
              <History />
            </Button>
            <Button variant="outline" onClick={() => open()}>
              <Plus />
              Mới
            </Button>
          </div>
        </div>
        <div className="assistantBody stack">
          <Pending
            loading={history.isLoading}
            error={history.error}
            retry={history.refetch}
          >
            {!thread && !draft && (
              <div className="welcomeAI stack">
                <div className="aiLogo">
                  <Sparkles size={36} />
                </div>
                <h2>Bạn cần tìm phòng thế nào?</h2>
                <p>
                  Hãy cho mình biết khu vực, chi phí và những tiện nghi bạn cần.
                </p>
                {prompts.map((s) => (
                  <button
                    className="panel row between"
                    key={s}
                    onClick={() => set(s)}
                  >
                    {s}
                    <MoveUpRight />
                  </button>
                ))}
              </div>
            )}
            {history.data?.ai_messages.map((t) => (
              <div className="stack" key={t.id}>
                <div className="bubble mine">{t.question}</div>
                <div className="bubble pre">{t.answer}</div>
                {t.id !== last?.id && !!t.ids.length && (
                  <Link className="textLink" href={url({ ids: t.ids })}>
                    Kiểm tra lại các phòng
                  </Link>
                )}
              </div>
            ))}
            {draft && <div className="bubble mine">{draft}</div>}
            {typing && (
              <div className="row pre" role="status">
                <Spinner />
                {stream || "Đang tìm trong các tin còn hiệu lực…"}
              </div>
            )}
            {answer &&
              !history.data?.ai_messages.some(
                (t) => t.answer === answer.answer,
              ) && <div className="bubble pre">{answer.answer}</div>}
            {answer && (
              <div className="row wrapLine">
                <small>{answer.provider}</small>
                <Button variant="outline" onClick={() => show("campus")}>
                  <GraduationCap />
                  Chọn cơ sở
                </Button>
                {answer.needBudget &&
                  (["RENT", "TOTAL"] as const).map((mode) => (
                    <Button
                      key={mode}
                      onClick={() =>
                        ask(
                          mode === "RENT" ? "Chỉ tiền thuê" : "Tổng mỗi tháng",
                          { mode },
                        )
                      }
                    >
                      {mode === "RENT" ? "Tiền thuê" : "Tổng mỗi tháng"}
                    </Button>
                  ))}
                {answer.needsGPS && (
                  <Button variant="outline" onClick={() => show("gps")}>
                    <LocateFixed />
                    Vị trí của tôi
                  </Button>
                )}
              </div>
            )}
            {answer?.choices.map((c) => (
              <Button
                variant="outline"
                key={c.id}
                onClick={() => ask("Chọn " + c.name, { campus: c.id })}
              >
                {c.name}
                {c.demo ? " · DEMO" : ""}
              </Button>
            ))}
            {!typing && items.length > 0 && (
              <div className="stack">
                <div className="row wrapLine">
                  <Button variant="outline" onClick={() => show("map")}>
                    Bản đồ
                  </Button>
                  <Button variant="outline" onClick={() => show("compare")}>
                    Bảng so sánh
                  </Button>
                </div>
                <div className="gridRooms">
                  {items.map((l) => (
                    <div className="stack" key={l.id}>
                      <Card room={l} />
                      <p>{l.reasons.join(" · ")}</p>
                      <Button variant="outline" onClick={() => show(l.id)}>
                        <CalcIcon />
                        Xem chi phí
                      </Button>
                    </div>
                  ))}
                </div>
                <div className="chips row scroller">
                  {[
                    "Rẻ nhất trong số này",
                    "Ưu tiên máy lạnh",
                    "Bỏ yêu cầu ban công",
                    "Gợi ý lịch xem phòng",
                  ].map((q) => (
                    <Button variant="outline" key={q} onClick={() => set(q)}>
                      {q}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            {problem && (
              <div role="alert" className="stack">
                <p className="errorText">{problem}</p>
                <Button variant="outline" onClick={() => ask(question)}>
                  <RotateCw /> Thử lại
                </Button>
              </div>
            )}
            <div ref={end} />
          </Pending>
        </div>
        <div className="assistantFoot">
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(question);
            }}
          >
            <textarea
              aria-label="Nhập câu hỏi cho TroAI"
              rows={2}
              value={question}
              onChange={(e) => set(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.nativeEvent.isComposing &&
                  !e.shiftKey &&
                  window.innerWidth > 700
                ) {
                  e.preventDefault();
                  void ask(question);
                }
              }}
              maxLength={800}
              placeholder="Mình cần phòng gần…"
            />
            {typing ? (
              <Button aria-label="Dừng trả lời" onClick={stop}>
                <Square />
              </Button>
            ) : (
              <Button
                type="submit"
                aria-label="Gửi câu hỏi"
                disabled={!question.trim()}
              >
                <Send />
              </Button>
            )}
          </form>
          <div className="row between wrapLine">
            <label className="row">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => agree(e.target.checked)}
              />
              Cho phép gửi câu hỏi đã lọc cho dịch vụ AI
            </label>
            <small>
              {consent
                ? "Tùy cấu hình máy chủ"
                : "Lọc theo quy tắc · Không dùng LLM"}
            </small>
          </div>
        </div>
      </section>
      <Sheet
        open={!!panel}
        title={
          (
            {
              history: "Hội thoại",
              campus: "Cơ sở",
              map: "Vị trí gần đúng",
              compare: "So sánh",
              gps: "Chia sẻ vị trí",
            } as Record<string, string>
          )[panel] ?? "Ước tính chi phí"
        }
        wide={panel === "compare"}
        onClose={() => show("")}
      >
        {panel === "history" ? (
          menu
        ) : panel === "campus" ? (
          <CampusPicker
            onChoose={(c) => ask("Chọn " + c.name, { campus: c.id })}
          />
        ) : panel === "gps" ? (
          <GPS
            gps={gps}
            onPoint={(origin) => ask("Dùng vị trí vừa chọn", { origin })}
            onClear={gps.clear}
          />
        ) : panel === "map" ? (
          <div className="roomMap">
            <RoomMap items={items} onSelect={show} />
          </div>
        ) : panel === "compare" ? (
          <div className="compareTable">
            <table>
              <thead>
                <tr>
                  <th>Phòng</th>
                  <th>Thuê</th>
                  <th>Ước tính</th>
                  <th>m²</th>
                </tr>
              </thead>
              <tbody>
                {items.map((l) => (
                  <tr key={l.id}>
                    <th>
                      <Link href={"/rooms/" + l.slug}>
                        {l.title} {l.demo && "· DEMO"}
                      </Link>
                    </th>
                    <td>{money(l.rent)}</td>
                    <td>{money(l.monthly)}</td>
                    <td>{l.area}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          items
            .filter((r) => r.id === panel)
            .map((l) => <Calculator listing={l} key={l.id} />)
        )}
      </Sheet>
    </div>
  );
}
