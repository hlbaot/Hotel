"use client";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { useAction, type Verb } from "./api";
import { Button, Sheet } from "./ui";
export type RecordRow = Record<string, unknown> & { id: string };
export type Input = {
  name: string;
  label: string;
  kind?:
    | "number"
    | "textarea"
    | "date"
    | "month"
    | "datetime-local"
    | "tel"
    | "email"
    | "checkbox"
    | "url"
    | "text"
    | "select"
    | "tags"
    | "password";
  value?: string | number | boolean | null;
  min?: number;
  max?: number;
  step?: number | string;
  optional?: boolean;
  choices?: Record<string, string>;
  hint?: string;
};
export const amount = (
  name: string,
  label: string,
  optional = false,
): Input => ({
  name,
  label,
  kind: "number",
  min: 0,
  max: 1000000000,
  optional,
});
export const field = (
  name: string,
  label: string,
  kind: Input["kind"] = "text",
  optional = false,
): Input => ({ name, label, kind, optional });
export const choice = (
  name: string,
  label: string,
  choices: Record<string, string>,
): Input => ({ name, label, kind: "select", choices });
export const options = (
  list: { id: string }[],
  show: (r: (typeof list)[number]) => string,
) => Object.fromEntries(list.map((r) => [r.id, show(r)]));
export const rows = (raw: unknown): RecordRow[] =>
  Array.isArray(raw) ? raw.filter((r) => r && typeof r === "object") : [];
export const record = (raw: unknown): RecordRow =>
  (raw && typeof raw === "object" && !Array.isArray(raw)
    ? raw
    : {}) as RecordRow;
export const fmt = (p: unknown, alt = "—") => (p == null ? alt : String(p));
export const asDate = (d: unknown) => (d == null ? "" : String(d).slice(0, 10));
export type Values = Record<string, unknown>;
export function Fields({
  fields,
  initial = {},
}: {
  fields: Input[];
  initial?: Values;
}) {
  return (
    <>
      {fields.map(
        ({
          name,
          label,
          kind = "text",
          value,
          choices,
          optional,
          hint,
          ...rest
        }) => {
          const v = initial[name] ?? value;
          const props = {
            name,
            required: !optional,
            defaultValue:
              v == null ? "" : Array.isArray(v) ? v.join(", ") : String(v),
          };
          if (kind === "checkbox")
            return (
              <label className="row" key={name}>
                <input
                  type="checkbox"
                  name={name}
                  required={!optional}
                  defaultChecked={v === true}
                />
                {label}
              </label>
            );
          return (
            <label key={name}>
              {label}
              {kind === "select" ? (
                <select {...props}>
                  <option value="">Chọn {label.toLowerCase()}</option>
                  {Object.entries(choices ?? {}).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              ) : kind === "textarea" ? (
                <textarea {...props} maxLength={5000} />
              ) : (
                <input
                  {...props}
                  {...rest}
                  type={kind === "tags" ? "text" : kind}
                  maxLength={kind === "number" ? undefined : 160}
                  inputMode={
                    kind === "number" && rest.min === 0 ? "numeric" : undefined
                  }
                />
              )}{" "}
              {hint && <small>{hint}</small>}
            </label>
          );
        },
      )}
    </>
  );
}
export function parseForm(fields: Input[], f: FormData): Values {
  return Object.fromEntries(
    fields.map((k) => {
      const v = String(f.get(k.name) ?? "").trim();
      const value =
        k.kind === "checkbox"
          ? f.has(k.name)
          : k.kind === "number"
            ? v === ""
              ? null
              : z.coerce.number().finite().parse(v)
            : k.kind === "tags"
              ? v
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean)
              : k.kind === "datetime-local"
                ? new Date(v + "+07:00").toISOString()
                : k.kind === "month"
                  ? v + "-01"
                  : v || undefined;
      return [k.name, value];
    }),
  );
}
export type ActionProps = {
  text: string;
  title?: string;
  path: string;
  method?: Verb;
  fields?: Input[];
  payload?: Values;
  initial?: Values;
  prepare?: (data: Values) => unknown;
  success?: string;
  after?: (d: RecordRow) => void;
  variant?: "outline" | "ghost" | "danger" | "default";
  children?: ReactNode;
  disabled?: boolean;
  confirmText?: string;
};
export function Editor({
  text,
  title,
  path,
  method = "POST",
  fields = [],
  payload,
  initial,
  prepare,
  success = "Đã cập nhật",
  after,
  variant = "outline",
  children,
  disabled,
  confirmText,
}: ActionProps) {
  const [open, set] = useState(false),
    { busy, act } = useAction();
  return (
    <>
      <Button disabled={disabled} variant={variant} onClick={() => set(true)}>
        {text}
      </Button>
      <Sheet open={open} onClose={() => set(false)} title={title ?? text}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              const v = {
                ...parseForm(fields, new FormData(e.currentTarget)),
                ...payload,
              };
              void act<RecordRow>(
                path,
                method,
                prepare ? prepare(v) : v,
                success,
                (r) => {
                  set(false);
                  after?.(r);
                },
              );
            } catch (e) {
              toast.error((e as Error).message);
            }
          }}
        >
          {confirmText && <p>{confirmText}</p>}
          <Fields fields={fields} initial={initial} />
          {children}
          <div className="fieldActions">
            <Button variant="ghost" onClick={() => set(false)}>
              Quay lại
            </Button>
            <Button
              disabled={busy}
              type="submit"
              variant={variant === "danger" ? "danger" : "default"}
            >
              {fields.length ? "Lưu thông tin" : "Xác nhận"}
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
const status: Record<string, string> = {
  PENDING: "Chờ duyệt",
  REJECTED: "Đã từ chối",
  EXPIRED: "Hết hạn",
  SUBMITTED: "Đã gửi",
  PUBLISHED: "Đang đăng",
  DRAFT: "Bản nháp",
  PAUSED: "Tạm dừng",
  ARCHIVED: "Đã lưu trữ",
  AVAILABLE: "Còn trống",
  UNAVAILABLE: "Tạm ngừng",
  MAINTENANCE: "Bảo trì",
  OCCUPIED: "Đã thuê",
  VERIFIED: "Đã xác minh",
  SUSPENDED: "Đình chỉ",
  OPEN: "Chờ xử lý",
  RESOLVED: "Đã xử lý",
  DISMISSED: "Đã bỏ qua",
  CONFIRMED: "Đã xác nhận",
  NO_SHOW: "Vắng mặt",
  COMPLETED: "Đã hoàn thành",
  PENDING_ACCEPTANCE: "Chờ đồng ý",
  ACTIVE: "Hiệu lực",
  CANCELLED: "Đã hủy",
  TERMINATED: "Đã kết thúc",
  UNPAID: "Chưa thu",
  PARTIALLY_PAID: "Đã thu một phần",
  PAID: "Đã thu đủ",
  OVERDUE: "Quá hạn",
  APPROVED: "Đã duyệt",
  VERIFIED_ADMIN: "Đã duyệt",
  PENDING_REVIEW: "Chờ duyệt",
  SUCCESS: "Thành công",
  INVALID: "Tệp chưa hợp lệ",
  QUEUED: "Đang đợi",
  RUNNING: "Đang nhập",
  FAILED: "Thất bại",
};
export function State({ value }: { value: unknown }) {
  return (
    <span className="state" data-state={String(value)}>
      {status[String(value)] ?? String(value)}
    </span>
  );
}
export function StackRows({
  data,
  children,
}: {
  data: RecordRow[];
  children: (row: RecordRow) => ReactNode;
}) {
  const [q, set] = useState(""),
    clean = q.trim().toLocaleLowerCase();
  const list = data.filter(
    (x) => !clean || JSON.stringify(x).toLocaleLowerCase().includes(clean),
  );
  return (
    <div className="stack">
      {data.length > 5 && (
        <input
          type="search"
          aria-label="Lọc danh sách"
          placeholder="Lọc danh sách…"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      )}{" "}
      {list.length ? (
        list.map((r, i) => (
          <div className="panel stack dataRow" key={r.id ?? i}>
            {children(r)}
          </div>
        ))
      ) : (
        <div className="empty">Chưa có dữ liệu phù hợp.</div>
      )}
    </div>
  );
}
