import {
  Controller,
  Module,
  Get,
  Post,
  Body,
  Param,
  Patch,
} from "@nestjs/common";
import {
  db,
  Tx,
  ownerRoom,
  Actor,
  Me,
  role,
  uid,
  id,
  label,
  money,
  content,
  date,
  check,
  requireValue,
  conflict,
  notice,
} from "./base";
import { closeVisits } from "./market";
import { z } from "zod";
const contract = z
  .object({
    room_id: uid,
    tenant: uid,
    rent: money.positive(),
    deposit: money,
    starts: date,
    ends: date,
    terms: content,
    fees: money,
  })
  .strict();
const reading = z
  .object({ previous: money, current_value: money, rate: money })
  .strict();
const bill = z
  .object({
    contract_id: uid,
    period: date,
    due: date,
    discount: money,
    items: z.array(z.object({ label, amount: money })).max(30),
    electricity: reading.optional(),
    water: reading.optional(),
  })
  .strict();
const contractView = {
  rooms: { select: { code: true, properties: { select: { name: true } } } },
  users: { select: { name: true } },
};
const invoiceView = {
  invoice_items: true,
  meter_readings: true,
  payments: { select: { amount: true, reference: true, created: true } },
  contracts: { include: contractView },
};
export function calculateBill(
  c: { rent: number; fees: number },
  data: z.infer<typeof bill>,
) {
  const items = [
    { label: "Tiền thuê", amount: BigInt(c.rent) },
    { label: "Phí cố định", amount: BigInt(c.fees) },
    ...data.items.map((x) => ({ ...x, amount: BigInt(x.amount) })),
  ];
  const readings = [];
  for (const [unit, r] of [
    ["KWH", data.electricity],
    ["M3", data.water],
  ] as const) {
    if (!r) continue;
    check(
      r.current_value >= r.previous,
      "Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ",
    );
    readings.push({ ...r, unit });
    items.push({
      label: unit === "KWH" ? "Điện" : "Nước",
      amount: BigInt(r.current_value - r.previous) * BigInt(r.rate),
    });
  }
  const total =
    items.reduce((n, x) => n + x.amount, 0n) - BigInt(data.discount);
  check(
    total >= 0n && total <= BigInt(Number.MAX_SAFE_INTEGER),
    "Tổng hóa đơn không hợp lệ",
  );
  return { total, items, readings };
}
const transitionMap: Record<string, string[]> = {
  DRAFT: ["PENDING_ACCEPTANCE", "CANCELLED"],
  PENDING_ACCEPTANCE: ["ACTIVE", "CANCELLED"],
  ACTIVE: ["TERMINATED", "EXPIRED"],
};
export function canTransition(current: string, next: string, tenant: boolean) {
  return (
    (transitionMap[current] ?? []).includes(next) &&
    (tenant ? current === "PENDING_ACCEPTANCE" : next !== "ACTIVE")
  );
}
export async function changeContract(
  tx: Tx,
  key: string,
  who: Actor,
  status: string,
) {
  const c = requireValue(
    await tx.contracts.findFirst({
      where: {
        id: id(key),
        OR: [{ tenant: who.id }, { rooms: ownerRoom(who.id) }],
      },
      include: { rooms: { include: { properties: true } } },
    }),
  );
  const tenant = c.tenant === who.id,
    owner = c.rooms.properties.owner;
  check(tenant || who.landlord === "VERIFIED");
  conflict(!canTransition(c.status, status, tenant));
  const today = new Date(new Date().toISOString().slice(0, 10));
  if (status === "EXPIRED") check(today > c.ends, "Hợp đồng chưa hết hạn");
  const row = await tx.contracts.update({
    where: { id: key, status: c.status },
    data: { status },
  });
  if (status === "ACTIVE") {
    check(c.ends >= today);
    await tx.rooms.update({
      where: {
        id: c.room_id,
        status: "AVAILABLE",
        deleted: null,
        properties: { deleted: null, landlord_profiles: { state: "VERIFIED" } },
      },
      data: { status: "OCCUPIED" },
    });
    await tx.listings.updateMany({
      where: { room_id: c.room_id, state: { in: ["PUBLISHED", "PENDING"] } },
      data: { state: "PAUSED", updated: new Date() },
    });
    await closeVisits(tx, c.room_id);
  } else if (["TERMINATED", "EXPIRED"].includes(status)) {
    await tx.rooms.update({
      where: { id: c.room_id, status: "OCCUPIED" },
      data: { status: "AVAILABLE" },
    });
  }
  await tx.audit_logs.create({
    data: { actor: who.id, action: "CONTRACT_" + status, target: key },
  });
  await notice(
    tx,
    tenant ? owner : c.tenant,
    "Trạng thái hợp đồng " + c.rooms.code + " vừa thay đổi.",
  );
  return row;
}
export const ownedContract = (owner: string) => ({ rooms: ownerRoom(owner) });
export async function markDue(tx: Tx) {
  const late = await tx.invoices.updateManyAndReturn({
    where: {
      status: { in: ["UNPAID", "PARTIALLY_PAID"] },
      due: {
        lt: new Date(
          new Date().toLocaleDateString("sv-SE", {
            timeZone: "Asia/Ho_Chi_Minh",
          }),
        ),
      },
    },
    data: { status: "OVERDUE" },
  });
  for (const v of late) {
    const c = await tx.contracts.findUniqueOrThrow({
      where: { id: v.contract_id },
    });
    await notice(
      tx,
      c.tenant,
      "Hóa đơn tháng " + v.period.toISOString().slice(0, 7) + " đã quá hạn.",
      "overdue:" + v.id,
    );
  }
}
@Controller()
export class RentalController {
  @role("LANDLORD") @Get("landlord/tenants") tenants(@Me() u: Actor) {
    return db.users.findMany({
      where: {
        OR: [
          { contracts: { some: ownedContract(u.id) } },
          { appointments: { some: { listings: ownedContract(u.id) } } },
          {
            conversations_conversations_tenantTousers: {
              some: { listings: ownedContract(u.id) },
            },
          },
        ],
      },
      select: { id: true, name: true, email: true },
    });
  }
  @role("LANDLORD") @Get("landlord/contracts") owner(@Me() u: Actor) {
    return db.contracts.findMany({
      where: ownedContract(u.id),
      include: contractView,
      orderBy: { created: "desc" },
    });
  }
  @Get("me/contracts") mine(@Me() u: Actor) {
    return db.contracts.findMany({
      where: { tenant: u.id, status: { not: "DRAFT" } },
      include: contractView,
      orderBy: { created: "desc" },
    });
  }
  @role("LANDLORD") @Post("landlord/contracts") async create(
    @Me() u: Actor,
    @Body() body: unknown,
  ) {
    const data = contract.parse(body);
    check(data.ends >= data.starts && u.id !== data.tenant);
    const room = requireValue(
      await db.rooms.findFirst({
        where: {
          id: data.room_id,
          ...ownerRoom(u.id),
          status: "AVAILABLE",
          OR: [
            {
              listings: {
                some: { appointments: { some: { tenant: data.tenant } } },
              },
            },
            {
              listings: {
                some: { conversations: { some: { tenant: data.tenant } } },
              },
            },
          ],
        },
      }),
    );
    return db.contracts.create({ data: { ...data, room_id: room.id } });
  }
  @role("LANDLORD") @Patch("landlord/contracts/:key") async edit(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() body: unknown,
  ) {
    const data = contract.omit({ tenant: true, room_id: true }).parse(body);
    check(data.ends >= data.starts);
    return db.contracts.update({
      where: { id: id(key), ...ownedContract(u.id), status: "DRAFT" },
      data,
    });
  }
  @Patch("contracts/:key/state") state(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() body: unknown,
  ) {
    const { status } = z
      .object({
        status: z.enum([
          "PENDING_ACCEPTANCE",
          "CANCELLED",
          "ACTIVE",
          "EXPIRED",
          "TERMINATED",
        ]),
      })
      .parse(body);
    return db.$transaction((tx) => changeContract(tx, key, u, status), {
      isolationLevel: "Serializable",
    });
  }
  @Get("contracts/:key/history") async history(
    @Me() u: Actor,
    @Param("key") key: string,
  ) {
    requireValue(
      await db.contracts.findFirst({
        where: {
          id: id(key),
          OR: [
            { tenant: u.id, status: { not: "DRAFT" } },
            {
              ...ownedContract(u.id),
              rooms: {
                ...ownerRoom(u.id),
                properties: {
                  ...ownerRoom(u.id).properties,
                  landlord_profiles: { state: "VERIFIED" },
                },
              },
            },
          ],
        },
      }),
    );
    return db.audit_logs.findMany({
      where: { target: key, action: { startsWith: "CONTRACT_" } },
      select: { action: true, created: true },
      orderBy: { created: "asc" },
    });
  }
  @role("LANDLORD") @Get("landlord/invoices") invoices(@Me() u: Actor) {
    return db.invoices.findMany({
      where: { contracts: ownedContract(u.id) },
      include: invoiceView,
      orderBy: { period: "desc" },
    });
  }
  @Get("me/invoices") bills(@Me() u: Actor) {
    return db.invoices.findMany({
      where: { contracts: { tenant: u.id }, status: { not: "DRAFT" } },
      include: invoiceView,
      orderBy: { period: "desc" },
    });
  }
  @role("LANDLORD") @Post("landlord/invoices") async invoice(
    @Me() u: Actor,
    @Body() raw: unknown,
  ) {
    const data = bill.parse(raw);
    return db.$transaction(async (tx) => {
      const c = requireValue(
        await tx.contracts.findFirst({
          where: {
            ...ownedContract(u.id),
            id: data.contract_id,
            status: "ACTIVE",
          },
        }),
      );
      const { period, due, discount } = data;
      check(
        period.getUTCDate() === 1 &&
          period <= c.ends &&
          new Date(
            Date.UTC(period.getUTCFullYear(), period.getUTCMonth() + 1, 1),
          ) > c.starts &&
          due >= period,
        "Kỳ hóa đơn nằm ngoài hợp đồng",
      );
      const { total, items, readings } = calculateBill(c, data);
      const row = await tx.invoices.create({
        data: {
          contract_id: c.id,
          period,
          due,
          discount,
          total,
          status: total === 0n ? "PAID" : "UNPAID",
          invoice_items: { create: items },
          meter_readings: { create: readings },
        },
        include: invoiceView,
      });
      await notice(
        tx,
        c.tenant,
        "Có hóa đơn mới cho tháng " + period.toISOString().slice(0, 7),
      );
      return row;
    });
  }
  @role("LANDLORD") @Post("landlord/invoices/:key/payments") async pay(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { amount, reference, confirmed } = z
      .object({
        amount: money.positive(),
        reference: label,
        confirmed: z.literal(true),
      })
      .strict()
      .parse(raw);
    check(confirmed);
    return db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT i.id FROM invoices i JOIN contracts c ON c.id=i.contract_id JOIN rooms r ON r.id=c.room_id JOIN properties p ON p.id=r.property_id WHERE i.id=${id(key)}::uuid AND p.owner=${u.id}::uuid FOR UPDATE OF i`;
      const invoice = requireValue(
        await tx.invoices.findFirst({
          where: { id: key, contracts: ownedContract(u.id) },
          include: { contracts: true, payments: true },
        }),
      );
      const duplicate = invoice.payments.find((p) => p.reference === reference);
      if (duplicate) {
        conflict(duplicate.amount !== BigInt(amount));
        return duplicate;
      }
      check(!["CANCELLED", "PAID", "DRAFT"].includes(invoice.status));
      const paid = invoice.payments.reduce(
        (s, p) => s + p.amount,
        BigInt(amount),
      );
      check(paid <= invoice.total, "Khoản ghi nhận vượt số dư");
      const row = await tx.payments.create({
        data: { amount, invoice_id: key, recorded_by: u.id, reference },
      });
      await tx.invoices.update({
        where: { id: key },
        data: { status: paid === invoice.total ? "PAID" : "PARTIALLY_PAID" },
      });
      await tx.audit_logs.create({
        data: { actor: u.id, target: row.id, action: "MANUAL_PAYMENT" },
      });
      await notice(
        tx,
        invoice.contracts.tenant,
        "Chủ trọ đã ghi nhận khoản thanh toán " +
          amount.toLocaleString("vi-VN") +
          " đ.",
      );
      return row;
    });
  }
  @role("LANDLORD") @Get("landlord/payments") records(@Me() u: Actor) {
    return db.payments.findMany({
      where: { invoices: { contracts: ownedContract(u.id) } },
      orderBy: { created: "desc" },
      take: 200,
    });
  }
}
@Module({ controllers: [RentalController] })
export class BillingModule {}
