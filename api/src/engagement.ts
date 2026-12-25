import {
  Body,
  Controller,
  Delete,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import {
  Actor,
  Me,
  db,
  role,
  id,
  uid,
  check,
  conflict,
  label,
  content,
  published,
  notice,
  requireValue,
  Tx,
  ownerRoom,
} from "./base";
import { validateFilter, search } from "./discovery";

const active = ["PENDING", "CONFIRMED"];
const visitView = {
  slots: true,
  listings: { select: { title: true, slug: true, demo: true } },
  users: { select: { name: true } },
};
const listingLabel = {
  select: {
    id: true,
    title: true,
    slug: true,
    demo: true,
    rooms: { select: { properties: { select: { owner: true } } } },
  },
};
const participant = (user: string) => ({
  OR: [{ tenant: user }, { listings: { rooms: ownerRoom(user) } }],
});
export async function reserve(
  tx: Tx,
  tenant: string,
  listing_id: string,
  slot_id: string,
) {
  const room = await published(listing_id, tx);
  check(room.owner !== tenant, "Bạn đang quản lý phòng này");
  const slot = requireValue(
    await tx.slots.findFirst({
      where: { id: slot_id, room_id: room.room_id, starts: { gt: new Date() } },
    }),
  );
  conflict(
    await tx.appointments.count({
      where: {
        tenant,
        status: { in: active },
        slots: { starts: { lt: slot.ends }, ends: { gt: slot.starts } },
      },
    }),
    "Bạn đã có lịch trong khoảng này",
  );
  const a = await tx.appointments.create({
    data: { listing_id, tenant, slot_id },
  });
  await notice(tx, room.owner, "Có yêu cầu xem phòng mới: " + room.title);
  return a;
}
const noticeState: Record<string, string> = {
  PENDING: "đang chờ xác nhận",
  CONFIRMED: "đã xác nhận",
  REJECTED: "đã từ chối",
  CANCELLED: "đã hủy",
  COMPLETED: "đã hoàn tất",
  NO_SHOW: "khách vắng mặt",
};
@Controller()
export class VisitsController {
  @Post("listings/:key/appointments") request(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { slot_id } = z
      .object({ slot_id: uid, confirm: z.literal(true) })
      .strict()
      .parse(raw);
    return db.$transaction((tx) => reserve(tx, u.id, id(key), slot_id), {
      isolationLevel: "Serializable",
    });
  }
  @Get("me/appointments") mine(@Me() u: Actor) {
    return db.appointments.findMany({
      where: { tenant: u.id },
      include: visitView,
      orderBy: { created: "desc" },
    });
  }
  @role("LANDLORD") @Get("landlord/appointments") owner(@Me() u: Actor) {
    return db.appointments.findMany({
      where: { listings: { rooms: ownerRoom(u.id) } },
      include: { ...visitView, users: { select: { name: true, email: true } } },
      orderBy: { created: "desc" },
    });
  }
  @Patch("appointments/:key") update(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { action, slot_id } = z
      .object({
        action: z.enum([
          "CONFIRMED",
          "CANCELLED",
          "COMPLETED",
          "NO_SHOW",
          "REJECTED",
          "RESCHEDULE",
          "PROPOSE",
        ]),
        slot_id: uid.optional(),
      })
      .strict()
      .parse(raw);
    return db.$transaction(
      async (tx) => {
        const old = requireValue(
          await tx.appointments.findFirst({
            where: { id: id(key), ...participant(u.id) },
            include: { slots: true, listings: listingLabel },
          }),
        );
        conflict(!active.includes(old.status));
        const owner = old.listings.rooms.properties.owner;
        const host = owner === u.id && u.landlord === "VERIFIED";
        check(host || old.tenant === u.id);
        const other = host ? old.tenant : owner;
        if (action === "RESCHEDULE" || action === "PROPOSE") {
          const slot = requireValue(
            await tx.slots.findFirst({
              where: {
                id: uid.parse(slot_id),
                room_id: old.slots.room_id,
                starts: { gt: new Date() },
                appointments: { none: { status: { in: active } } },
              },
            }),
          );
          check(old.slots.starts > new Date() && slot.id !== old.slot_id);
          if (action === "PROPOSE") {
            check(host);
            const chat = await tx.conversations.upsert({
              where: {
                tenant_listing_id: {
                  tenant: old.tenant,
                  listing_id: old.listing_id,
                },
              },
              create: { tenant: old.tenant, listing_id: old.listing_id },
              update: { updated: new Date() },
            });
            check(!chat.blocked_by);
            const body =
              "Bạn có thể xem phòng lúc " +
              slot.starts.toLocaleString("vi-VN", {
                timeZone: "Asia/Ho_Chi_Minh",
              }) +
              " không? Hãy chọn Đổi lịch để xác nhận.";
            await tx.messages.create({
              data: { conversation_id: chat.id, sender: u.id, body },
            });
            await notice(tx, other, body);
            return old;
          }
          check(!host);
          await tx.appointments.update({
            where: { id: old.id, status: old.status },
            data: { status: "CANCELLED" },
          });
          return reserve(tx, u.id, old.listing_id, slot.id);
        }
        if (action === "COMPLETED" || action === "NO_SHOW")
          check(
            host && old.status === "CONFIRMED" && old.slots.ends <= new Date(),
          );
        else {
          check(old.slots.starts > new Date(), "Lịch đã bắt đầu");
          if (action !== "CANCELLED") check(host && old.status === "PENDING");
          if (action === "CONFIRMED") await published(old.listing_id, tx);
        }
        const changed = await tx.appointments.update({
          where: { id: old.id, status: old.status },
          data: { status: action },
        });
        await notice(
          tx,
          other,
          "Lịch xem " + old.listings.title + " " + noticeState[action],
        );
        return changed;
      },
      { isolationLevel: "Serializable" },
    );
  }
}

@Controller("me")
export class LibraryController {
  @Get("favorites") favorites(@Me() u: Actor) {
    return db.favorites.findMany({
      where: { user_id: u.id },
      orderBy: { created: "desc" },
    });
  }
  @Put("favorites/:key") async save(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    await published(key);
    const { collection } = z
      .object({ collection: label.optional() })
      .parse(raw ?? {});
    const pair = { user_id: u.id, listing_id: key };
    return db.favorites.upsert({
      where: { user_id_listing_id: pair },
      create: { ...pair, collection },
      update: { collection },
    });
  }
  @Delete("favorites/:key") remove(@Me() u: Actor, @Param("key") key: string) {
    return db.favorites.deleteMany({
      where: { user_id: u.id, listing_id: id(key) },
    });
  }
  @Post("recent/:key") async seen(@Me() u: Actor, @Param("key") key: string) {
    const l = await published(key);
    const pair = { user_id: u.id, listing_id: key };
    return db.$transaction(async (tx) => {
      const recent = await tx.recent.findUnique({
        where: { user_id_listing_id: pair },
      });
      if (l.owner !== u.id && (!recent || Date.now() - +recent.seen > 86400000))
        await tx.listings.update({
          where: { id: key },
          data: { views: { increment: 1 } },
        });
      return tx.recent.upsert({
        where: { user_id_listing_id: pair },
        create: pair,
        update: { seen: new Date() },
      });
    });
  }
  @Get("recent") async recent(@Me() u: Actor) {
    const rows = await db.recent.findMany({
      where: { user_id: u.id },
      orderBy: { seen: "desc" },
      take: 20,
    });
    const result = await search({
      ids: rows.map((x) => x.listing_id),
      limit: 20,
    });
    return rows.flatMap((x) =>
      result.items.filter((l) => l.id === x.listing_id),
    );
  }
  @Get("compare") compare(@Me() u: Actor) {
    return db.comparison.findMany({ where: { user_id: u.id } });
  }
  @Put("compare/:key") async add(@Me() u: Actor, @Param("key") key: string) {
    await published(key);
    return db.$transaction(
      async (tx) => {
        const pair = { user_id: u.id, listing_id: key };
        if (await tx.comparison.count({ where: pair })) return pair;
        check(
          (await tx.comparison.count({ where: { user_id: u.id } })) < 4,
          "Chỉ so sánh tối đa bốn phòng",
        );
        return tx.comparison.create({ data: pair });
      },
      { isolationLevel: "Serializable" },
    );
  }
  @Delete("compare/:key") uncompare(@Me() u: Actor, @Param("key") key: string) {
    return db.comparison.deleteMany({
      where: { user_id: u.id, listing_id: id(key) },
    });
  }
  @Get("searches") searches(@Me() u: Actor) {
    return db.searches.findMany({
      where: { user_id: u.id },
      orderBy: { created: "desc" },
      take: 100,
    });
  }
  @Post("searches") saveSearch(@Me() u: Actor, @Body() raw: unknown) {
    const b = z
      .object({ criteria: z.unknown(), saved: z.boolean() })
      .parse(raw);
    const f = validateFilter(b.criteria);
    check(
      !f.origin && !f.destinations && !f.bbox,
      "Vui lòng dùng khu vực hoặc cơ sở công khai khi lưu",
    );
    return db.searches.create({
      data: {
        user_id: u.id,
        criteria: JSON.parse(JSON.stringify(f)),
        saved: b.saved,
        enabled: b.saved,
      },
    });
  }
  @Patch("searches/:key") toggle(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { enabled } = z.object({ enabled: z.boolean() }).parse(raw);
    return db.searches.update({
      where: { id: id(key), user_id: u.id, saved: true },
      data: { enabled },
    });
  }
  @Delete("searches/:key") clear(@Me() u: Actor, @Param("key") key: string) {
    return db.searches.delete({ where: { id: id(key), user_id: u.id } });
  }
  @Get("notifications") notifications(@Me() u: Actor) {
    return db.notifications.findMany({
      where: { user_id: u.id },
      orderBy: { created: "desc" },
      take: 100,
    });
  }
  @Patch("notifications/:key") mark(@Me() u: Actor, @Param("key") key: string) {
    return db.notifications.updateMany({
      where: { user_id: u.id, ...(key === "all" ? {} : { id: id(key) }) },
      data: { seen: true },
    });
  }
  @Get("notifications-settings") async settings(@Me() u: Actor) {
    return (
      (await db.notification_preferences.findUnique({
        where: { user_id: u.id },
      })) ?? { enabled: true }
    );
  }
  @Put("notifications-settings") preference(
    @Me() u: Actor,
    @Body() raw: unknown,
  ) {
    const data = z.object({ enabled: z.boolean() }).strict().parse(raw);
    return db.notification_preferences.upsert({
      where: { user_id: u.id },
      create: { user_id: u.id, ...data },
      update: data,
    });
  }
}
@Controller()
export class CommunicationController {
  @Get("conversations") chats(@Me() u: Actor, @Query("q") q?: string) {
    return db.conversations.findMany({
      where: {
        ...participant(u.id),
        ...(q
          ? {
              messages: {
                some: {
                  body: { contains: label.parse(q), mode: "insensitive" },
                },
              },
            }
          : {}),
      },
      include: {
        listings: { select: { title: true, slug: true } },
        messages: { take: 1, orderBy: { created: "desc" } },
        _count: {
          select: {
            messages: { where: { read_at: null, sender: { not: u.id } } },
          },
        },
      },
      orderBy: { updated: "desc" },
      take: 100,
    });
  }
  @Post("listings/:key/conversations") async open(
    @Me() u: Actor,
    @Param("key") key: string,
  ) {
    const l = await published(key);
    check(l.owner !== u.id);
    const data = { tenant: u.id, listing_id: key };
    return db.conversations.upsert({
      where: { tenant_listing_id: data },
      create: data,
      update: {},
    });
  }
  @Get("conversations/:key/messages") async messages(
    @Me() u: Actor,
    @Param("key") key: string,
    @Query("before") before?: string,
  ) {
    const conv = requireValue(
      await db.conversations.findFirst({
        where: { id: id(key), ...participant(u.id) },
      }),
    );
    const rows = await db.messages.findMany({
      where: {
        conversation_id: conv.id,
        ...(before
          ? { created: { lt: new Date(z.iso.datetime().parse(before)) } }
          : {}),
      },
      orderBy: [{ created: "desc" }, { id: "desc" }],
      take: 40,
    });
    return rows.reverse();
  }
  @Patch("conversations/:key/read") read(
    @Me() u: Actor,
    @Param("key") key: string,
  ) {
    return db.messages.updateMany({
      where: {
        conversation_id: id(key),
        conversations: participant(u.id),
        sender: { not: u.id },
        read_at: null,
      },
      data: { read_at: new Date() },
    });
  }
  @Post("conversations/:key/messages") async send(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { body } = z.object({ body: content }).parse(raw);
    return db.$transaction(async (tx) => {
      const c = requireValue(
        await tx.conversations.findFirst({
          where: { id: id(key), ...participant(u.id), blocked_by: null },
          include: { listings: listingLabel },
        }),
      );
      const owner = c.listings.rooms.properties.owner;
      const recipient = c.tenant === u.id ? owner : c.tenant;
      await tx.conversations.update({
        where: { id: c.id, blocked_by: null },
        data: { updated: new Date() },
      });
      const msg = await tx.messages.create({
        data: { sender: u.id, conversation_id: c.id, body },
      });
      await notice(tx, recipient, "Tin nhắn mới về " + c.listings.title);
      return msg;
    });
  }
  @Patch("conversations/:key/block") block(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { block } = z.object({ block: z.boolean() }).parse(raw);
    return db.conversations.update({
      where: {
        id: id(key),
        ...participant(u.id),
        blocked_by: block ? null : u.id,
      },
      data: { blocked_by: block ? u.id : null },
    });
  }
  @Post("listings/:key/reports") async report(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { reason } = z.object({ reason: content }).parse(raw);
    await published(key);
    return db.reports.create({
      data: { listing_id: key, reporter: u.id, reason },
    });
  }
  @Post("listings/:key/reviews") async review(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const rating = z.number().int().min(1).max(5);
    const data = z
      .object({ rating, owner_rating: rating, body: content })
      .strict()
      .parse(raw);
    requireValue(
      await db.appointments.findFirst({
        where: {
          tenant: u.id,
          listing_id: id(key),
          status: "COMPLETED",
          slots: { ends: { lt: new Date() } },
        },
      }),
    );
    return db.reviews.create({
      data: { ...data, tenant: u.id, listing_id: key },
    });
  }
}
@Module({
  controllers: [VisitsController, LibraryController, CommunicationController],
})
export class EngagementModule {}
