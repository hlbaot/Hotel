"use client";
import { money } from "@tro/shared";
import { useState } from "react";
import { localDate, localTime, useData } from "../shared/api";
import {
  Editor,
  StackRows,
  State,
  amount,
  asDate,
  choice,
  field,
  fmt,
  record,
  rows,
  type RecordRow,
  type Values,
} from "../shared/forms";
import { Button, Pending, Sheet } from "../shared/ui";

function labels(items: RecordRow[] | undefined, fn: (r: RecordRow) => string) {
  return Object.fromEntries((items ?? []).map((r) => [r.id, fn(r)]));
}
function roomName(r: RecordRow) {
  return [record(r.properties).name, r.code].filter(Boolean).join(" · ");
}
const transitions: Record<string, string> = {
  PENDING_ACCEPTANCE: "Gửi đề nghị",
  ACTIVE: "Đồng ý thuê",
  CANCELLED: "Hủy đề nghị",
  TERMINATED: "Kết thúc hợp đồng",
  EXPIRED: "Đánh dấu hết hạn",
};
const terms = [
  amount("rent", "Tiền thuê tháng"),
  amount("deposit", "Tiền cọc"),
  amount("fees", "Phí cố định"),
  field("starts", "Ngày bắt đầu", "date"),
  field("ends", "Ngày kết thúc", "date"),
  field("terms", "Điều khoản thuê", "textarea"),
];
export function Ledger({
  section,
  owner = false,
}: {
  section: string;
  owner?: boolean;
}) {
  const zone = owner ? "landlord" : "me",
    path = zone + "/" + section;
  const history = useData<RecordRow[]>(path);
  const rooms = useData<RecordRow[]>(
    "landlord/rooms",
    undefined,
    owner && section === "contracts",
  );
  const tenants = useData<RecordRow[]>(
    "landlord/tenants",
    undefined,
    owner && section === "contracts",
  );
  const contracts = useData<RecordRow[]>(
    "landlord/contracts",
    undefined,
    owner && section === "invoices",
  );
  const [details, open] = useState<RecordRow>();
  const log = useData<RecordRow[]>(
    "contracts/" + details?.id + "/history",
    undefined,
    section === "contracts" && !!details,
  );
  const billFields = [
    choice(
      "contract_id",
      "Hợp đồng",
      labels(
        contracts.data?.filter((r) => r.status === "ACTIVE"),
        (r) => roomName(record(r.rooms)) + " · " + fmt(record(r.users).name),
      ),
    ),
    field("period", "Tháng tính phí", "month"),
    field("due", "Hạn thanh toán", "date"),
    amount("discount", "Giảm trừ"),
    amount("other", "Phụ phí khác", true),
    ...["Điện", "Nước"].flatMap((t, i) => [
      amount("previous" + i, t + " · Chỉ số cũ", true),
      amount("current" + i, t + " · Chỉ số mới", true),
      amount("rate" + i, t + " · Đơn giá", true),
    ]),
  ];
  const composeBill = (v: Values) => {
    const out: Values = {
      contract_id: v.contract_id,
      period: v.period,
      due: v.due,
      discount: v.discount,
      items:
        v.other == null ? [] : [{ label: "Phụ phí khác", amount: v.other }],
    };
    for (const [i, key] of ["electricity", "water"].entries()) {
      const values = [v["previous" + i], v["current" + i], v["rate" + i]];
      if (values.every((x) => x == null)) continue;
      if (values.some((x) => x == null))
        throw Error("Hãy nhập đủ hai chỉ số và đơn giá.");
      out[key] = {
        previous: values[0],
        current_value: values[1],
        rate: values[2],
      };
    }
    return out;
  };
  return (
    <Pending
      loading={history.isLoading}
      error={history.error}
      retry={history.refetch}
    >
      <div className="stack">
        {owner && section === "contracts" && (
          <>
            <Editor
              text="Tạo hợp đồng"
              variant="default"
              path={path}
              fields={[
                choice(
                  "room_id",
                  "Phòng",
                  labels(
                    rooms.data?.filter((r) => r.status === "AVAILABLE"),
                    roomName,
                  ),
                ),
                choice(
                  "tenant",
                  "Người thuê",
                  labels(
                    tenants.data,
                    (r) => fmt(r.name) + " · " + fmt(r.email),
                  ),
                ),
                ...terms,
              ]}
              initial={{ fees: 0 }}
            />
            <small>Chọn khách đã liên hệ hoặc đặt lịch cho phòng đó.</small>
          </>
        )}
        {owner && section === "invoices" && (
          <>
            <Editor
              text="Lập hóa đơn"
              variant="default"
              path={path}
              fields={billFields}
              initial={{ discount: 0 }}
              prepare={composeBill}
            />
            <p>Chế độ ghi nhận thanh toán thủ công.</p>
          </>
        )}
        <StackRows data={history.data ?? []}>
          {(r) => {
            if (section === "contracts") {
              const states = owner
                ? r.status === "DRAFT"
                  ? ["PENDING_ACCEPTANCE", "CANCELLED"]
                  : r.status === "PENDING_ACCEPTANCE"
                    ? ["CANCELLED"]
                    : r.status === "ACTIVE"
                      ? [
                          "TERMINATED",
                          ...(asDate(r.ends) <
                          new Date().toISOString().slice(0, 10)
                            ? ["EXPIRED"]
                            : []),
                        ]
                      : []
                : r.status === "PENDING_ACCEPTANCE"
                  ? ["ACTIVE", "CANCELLED"]
                  : [];
              return (
                <>
                  <div className="row between wrapLine">
                    <h3>{roomName(record(r.rooms))}</h3>
                    <State value={r.status} />
                  </div>
                  <p>
                    {fmt(record(r.users).name)} · {money(Number(r.rent))}/tháng
                  </p>
                  <p>
                    {localDate(fmt(r.starts))} – {localDate(fmt(r.ends))}
                  </p>
                  <div className="row wrapLine">
                    <Button variant="outline" onClick={() => open(r)}>
                      Điều khoản và lịch sử
                    </Button>
                    {owner && r.status === "DRAFT" && (
                      <Editor
                        text="Sửa bản nháp"
                        path={path + "/" + r.id}
                        method="PATCH"
                        fields={terms}
                        initial={{
                          ...r,
                          starts: asDate(r.starts),
                          ends: asDate(r.ends),
                        }}
                      />
                    )}
                    {states.map((status) => (
                      <Editor
                        key={status}
                        text={transitions[status]}
                        method="PATCH"
                        path={"contracts/" + r.id + "/state"}
                        payload={{ status }}
                        confirmText={
                          transitions[status] +
                          " của " +
                          roomName(record(r.rooms)) +
                          "?"
                        }
                      />
                    ))}
                  </div>
                </>
              );
            }
            if (section === "payments")
              return (
                <>
                  <h3>{money(Number(r.amount))}</h3>
                  <p>
                    {fmt(r.reference)} · {localTime(fmt(r.created))}
                  </p>
                </>
              );
            const remaining =
              Number(r.total) -
              rows(r.payments).reduce((s, p) => s + Number(p.amount), 0);
            return (
              <>
                <div className="row between wrapLine">
                  <h3>Hóa đơn tháng {asDate(r.period).slice(0, 7)}</h3>
                  <State value={r.status} />
                </div>
                <p>
                  {roomName(record(record(r.contracts).rooms))} · Hạn{" "}
                  {localDate(fmt(r.due))}
                </p>
                <b>
                  {money(Number(r.total))} · Còn {money(remaining)}
                </b>
                <div className="row wrapLine">
                  <Button variant="outline" onClick={() => open(r)}>
                    Chi tiết hóa đơn
                  </Button>
                  {owner &&
                    remaining > 0 &&
                    ["UNPAID", "OVERDUE", "PARTIALLY_PAID"].includes(
                      String(r.status),
                    ) && (
                      <Editor
                        text="Ghi nhận đã nhận tiền"
                        path={path + "/" + r.id + "/payments"}
                        fields={[
                          {
                            ...amount("amount", "Số tiền nhận"),
                            min: 1,
                            max: remaining,
                          },
                          field("reference", "Mã đối soát"),
                          field(
                            "confirmed",
                            "Tôi xác nhận đã nhận tiền",
                            "checkbox",
                          ),
                        ]}
                        confirmText="Ghi nhận một khoản đã thu bên ngoài hệ thống."
                      />
                    )}
                </div>
              </>
            );
          }}
        </StackRows>
        <Sheet
          open={!!details}
          onClose={() => open(undefined)}
          title={
            section === "contracts" ? "Chi tiết hợp đồng" : "Chi tiết hóa đơn"
          }
        >
          {details &&
            (section === "contracts" ? (
              <div className="stack">
                <b>{roomName(record(details.rooms))}</b>
                <p className="pre">{fmt(details.terms)}</p>
                <p>
                  Cọc {money(Number(details.deposit))} · Phí cố định{" "}
                  {money(Number(details.fees))}
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    const blob = new Blob(
                      [
                        roomName(record(details.rooms)) +
                          "\n" +
                          fmt(details.terms) +
                          "\n" +
                          fmt(details.starts) +
                          " → " +
                          fmt(details.ends) +
                          "\n" +
                          money(Number(details.rent)),
                      ],
                      { type: "text/plain;charset=utf-8" },
                    );
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(blob);
                    a.download = "hop-dong-" + details.id + ".txt";
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                  }}
                >
                  Tải tóm tắt hợp đồng
                </Button>
                <Pending
                  loading={log.isLoading}
                  error={log.error}
                  retry={log.refetch}
                >
                  {log.data?.map((x) => (
                    <p key={fmt(x.created)}>
                      {localTime(fmt(x.created))} ·{" "}
                      {transitions[fmt(x.action).replace("CONTRACT_", "")] ??
                        "Đã cập nhật"}
                    </p>
                  ))}
                </Pending>
              </div>
            ) : (
              <div className="stack">
                {rows(details.invoice_items).map((x) => (
                  <div key={x.id} className="row between">
                    {fmt(x.label)}
                    <b>{money(Number(x.amount))}</b>
                  </div>
                ))}
                <p>Giảm {money(Number(details.discount))}</p>
                <b>Tổng {money(Number(details.total))}</b>
                {rows(details.payments).map((x) => (
                  <p key={fmt(x.reference)}>
                    Đã nhận {money(Number(x.amount))} · {fmt(x.reference)}
                  </p>
                ))}
              </div>
            ))}
        </Sheet>
      </div>
    </Pending>
  );
}
