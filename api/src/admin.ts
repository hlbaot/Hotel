import {
  Get,
  Post,
  Patch,
  Body,
  Controller,
  Param,
  Module,
} from "@nestjs/common";
import {
  db,
  id,
  uid,
  content,
  role,
  Actor,
  Me,
  Tx,
  check,
  conflict,
  notice,
  requireValue,
  person,
  label,
  point,
} from "./base";
import { closeVisits, listingNotice } from "./market";
import { z } from "zod";
const audit = (tx: Tx, actor: string, target: string, action: string) =>
  tx.audit_logs.create({ data: { actor, target, action } });
const decision = z.object({ action: label, reason: content }).strict();
const school = z
  .object({ name: label, aliases: z.array(label).max(20) })
  .strict();
const campus = point
  .extend({
    university_id: uid,
    name: label,
    address: label,
    verified: z.boolean(),
    source: z.url({ protocol: /^https$/ }),
  })
  .strict();
const landlordInfo = {
  users: { select: { name: true, email: true, phone: true, verified: true } },
};
const roomData = {
  properties: {
    select: { name: true, district: true, city: true, owner: true },
  },
  pricing_details: true,
  room_amenities: true,
};
@Controller("admin")
@role("ADMIN")
export class AdminController {
  @Get("stats") async overview() {
    const [
      users,
      owners,
      rooms,
      listings,
      reports,
      appointments,
      pending,
      toolCalls,
    ] = await Promise.all([
      db.users.count(),
      db.landlord_profiles.count({ where: { state: "VERIFIED" } }),
      db.rooms.count({ where: { deleted: null } }),
      db.$queryRaw<
        { n: number }[]
      >`SELECT count(*)::int n FROM public_inventory`,
      db.reports.count({ where: { status: "OPEN" } }),
      db.appointments.count(),
      db.listings.count({ where: { state: "PENDING" } }),
      db.ai_tool_logs.count(),
    ]);
    return {
      users,
      owners,
      rooms,
      listings: listings[0].n,
      reports,
      appointments,
      pending,
      toolCalls,
    };
  }
  @Get("users") users() {
    return db.users.findMany({
      select: person,
      orderBy: { created: "desc" },
      take: 200,
    });
  }
  @Patch("users/:key") account(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() body: unknown,
  ) {
    const { active, reason } = z
      .object({ active: z.boolean(), reason: label })
      .strict()
      .parse(body);
    check(u.id !== id(key));
    return db.$transaction(async (tx) => {
      const result = await tx.users.update({
        where: {
          id: key,
          user_roles: { none: { role: "ADMIN" } },
          active: !active,
        },
        data: { active },
        select: person,
      });
      await tx.refresh_sessions.updateMany({
        where: { user_id: key, revoked: null },
        data: { revoked: new Date() },
      });
      if (!active) await hideInventory(tx, key);
      await audit(tx, u.id, key, (active ? "UNLOCK: " : "LOCK: ") + reason);
      return result;
    });
  }
  @Get("landlords") landlords() {
    return db.landlord_profiles.findMany({
      include: landlordInfo,
      orderBy: { state: "asc" },
      take: 200,
    });
  }
  @Patch("landlords/:key") landlord(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() body: unknown,
  ) {
    const { action, reason } = decision.parse(body);
    const state = z.enum(["VERIFIED", "REJECTED", "SUSPENDED"]).parse(action);
    check(u.id !== id(key), "Không thể tự duyệt");
    return db.$transaction(async (tx) => {
      const result = await tx.landlord_profiles.update({
        where: {
          user_id: key,
          state: state === "SUSPENDED" ? "VERIFIED" : "PENDING",
          users: { active: true },
        },
        data: { state },
      });
      if (state === "VERIFIED")
        await tx.user_roles.create({
          data: { user_id: key, role: "LANDLORD" },
        });
      else {
        await tx.user_roles.deleteMany({
          where: { user_id: key, role: "LANDLORD" },
        });
        await hideInventory(tx, key);
      }
      await tx.refresh_sessions.updateMany({
        where: { user_id: key, revoked: null },
        data: { revoked: new Date() },
      });
      await audit(tx, u.id, key, "LANDLORD_" + state + ": " + reason);
      await notice(tx, key, "Kết quả xét duyệt hồ sơ chủ trọ: " + reason);
      return result;
    });
  }
  @Get("properties") props() {
    return db.properties.findMany({
      where: { deleted: null },
      orderBy: { created: "desc" },
      select: { id: true, name: true, district: true, city: true, owner: true },
      take: 200,
    });
  }
  @Get("rooms") rooms() {
    return db.rooms.findMany({
      where: { deleted: null },
      include: roomData,
      take: 200,
    });
  }
  @Get("appointments") visits() {
    return db.appointments.findMany({
      include: { slots: true, listings: { select: { title: true } } },
      orderBy: { created: "desc" },
      take: 200,
    });
  }
  @Get(["moderation", "listings"]) listings() {
    return db.listings.findMany({
      orderBy: [{ state: "asc" }, { updated: "desc" }],
      where: { state: { not: "ARCHIVED" } },
      include: {
        rooms: { include: roomData },
        listing_media: { orderBy: { position: "asc" } },
      },
      take: 200,
    });
  }
  @Patch("listings/:key") moderate(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() body: unknown,
  ) {
    const { action, reason, updated } = decision
      .extend({ updated: z.iso.datetime() })
      .parse(body);
    const state = z
      .enum(["PUBLISHED", "REJECTED", "PAUSED", "ARCHIVED"])
      .parse(action);
    return db.$transaction(async (tx) => {
      const row = requireValue(
        await tx.listings.findFirst({
          where: {
            id: id(key),
            updated: new Date(updated),
            rooms: { properties: { owner: { not: u.id } } },
          },
          include: {
            listing_media: true,
            rooms: {
              include: {
                properties: {
                  include: {
                    property_locations: { select: { lat: true, lon: true } },
                    landlord_profiles: true,
                  },
                },
              },
            },
          },
        }),
      );
      const prop = row.rooms.properties;
      if (["PUBLISHED", "REJECTED"].includes(state))
        conflict(row.state !== "PENDING");
      else
        conflict(
          !["PENDING", "PUBLISHED", "PAUSED", "REJECTED"].includes(row.state),
        );
      if (state === "PUBLISHED")
        check(
          row.listing_media.length &&
            prop.property_locations &&
            row.rooms.status === "AVAILABLE" &&
            !row.rooms.deleted &&
            !prop.deleted &&
            prop.landlord_profiles.state === "VERIFIED",
          "Thiếu điều kiện đăng tin",
        );
      const result = await tx.listings.update({
        where: { id: key, updated: row.updated, state: row.state },
        data: {
          state,
          reason,
          verified_at: state === "PUBLISHED" && !row.demo ? new Date() : null,
          updated: new Date(),
        },
      });
      if (state === "PAUSED" || state === "ARCHIVED")
        await closeVisits(tx, row.room_id);
      await listingNotice(
        tx,
        result,
        state === "PUBLISHED"
          ? "đã đăng với thông tin mới"
          : "đã ngừng hiển thị",
      );
      await audit(tx, u.id, key, "LISTING_" + state + ": " + reason);
      await notice(tx, prop.owner, "Tin “" + row.title + "”: " + reason);
      return result;
    });
  }
  @Get("reports") reports() {
    return db.reports.findMany({
      orderBy: { created: "desc" },
      include: { listings: { select: { title: true } } },
      take: 200,
    });
  }
  @Patch("reports/:key") resolve(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { action, reason } = decision.parse(raw);
    const status = z.enum(["RESOLVED", "DISMISSED", "HIDE"]).parse(action);
    return db.$transaction(async (tx) => {
      const row = await tx.reports.update({
        where: {
          id: id(key),
          status: "OPEN",
          reporter: { not: u.id },
          listings: { rooms: { properties: { owner: { not: u.id } } } },
        },
        data: { status: status === "HIDE" ? "RESOLVED" : status },
        include: {
          listings: { include: { rooms: { include: { properties: true } } } },
        },
      });
      if (status === "HIDE") {
        await tx.listings.update({
          where: { id: row.listing_id, state: { not: "ARCHIVED" } },
          data: { state: "PAUSED", reason, verified_at: null },
        });
        await closeVisits(tx, row.listings.room_id);
        await notice(
          tx,
          row.listings.rooms.properties.owner,
          "Tin tạm ẩn: " + reason,
        );
      }
      await audit(tx, u.id, key, "REPORT_" + status + ": " + reason);
      await notice(tx, row.reporter, "Đã xử lý báo cáo: " + reason);
      return row;
    });
  }
  @Get("reviews") reviews() {
    return db.reviews.findMany({
      orderBy: { created: "desc" },
      include: { listings: { select: { title: true } } },
      take: 200,
    });
  }
  @Patch("reviews/:key") review(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { action, reason } = decision.parse(raw);
    const status = z.enum(["APPROVED", "REJECTED"]).parse(action);
    return db.$transaction(async (tx) => {
      const r = await tx.reviews.update({
        where: {
          id: id(key),
          tenant: { not: u.id },
          listings: { rooms: { properties: { owner: { not: u.id } } } },
        },
        data: { status },
      });
      await audit(tx, u.id, key, "REVIEW_" + status + ": " + reason);
      await notice(tx, r.tenant, "Kết quả đánh giá: " + reason);
      return r;
    });
  }
  @Post("universities") school(@Me() u: Actor, @Body() input: unknown) {
    const data = school.parse(input);
    return db.$transaction(async (tx) => {
      const s = await tx.universities.create({ data });
      await audit(tx, u.id, s.id, "CREATE_SCHOOL");
      return s;
    });
  }
  @Patch("universities/:key") rename(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() input: unknown,
  ) {
    const data = school.parse(input);
    return db.$transaction(async (tx) => {
      const s = await tx.universities.update({
        where: { id: id(key), demo: false },
        data,
      });
      await audit(tx, u.id, s.id, "UPDATE_SCHOOL");
      return s;
    });
  }
  @Get("universities") schools() {
    return db.universities.findMany({ orderBy: { name: "asc" } });
  }
  @Get("campuses") campuses() {
    return db.campuses.findMany({
      include: {
        universities: true,
        campus_locations: { select: { lat: true, lon: true } },
      },
    });
  }
  @Post("campuses") create(@Me() u: Actor, @Body() input: unknown) {
    return this.saveCampus(u, input);
  }
  @Patch("campuses/:key") edit(
    @Me() u: Actor,
    @Body() input: unknown,
    @Param("key") key: string,
  ) {
    return this.saveCampus(u, input, id(key));
  }
  saveCampus(u: Actor, input: unknown, key?: string) {
    const { lon, lat, ...fields } = campus.parse(input);
    return db.$transaction(async (tx) => {
      requireValue(
        await tx.universities.findFirst({
          where: { id: fields.university_id, demo: false },
        }),
      );
      const data = { ...fields, updated: new Date() };
      const row = key
        ? await tx.campuses.update({
            where: { id: key, universities: { demo: false } },
            data,
          })
        : await tx.campuses.create({ data });
      await tx.campus_locations.upsert({
        where: { campus_id: row.id },
        create: { campus_id: row.id, lon, lat },
        update: { lon, lat },
      });
      await audit(tx, u.id, row.id, "SAVE_CAMPUS");
      return row;
    });
  }
  @Get("audit-logs") logs() {
    return db.audit_logs.findMany({ orderBy: { created: "desc" }, take: 200 });
  }
  @Get("ai-monitoring") ai() {
    return db.ai_tool_logs.groupBy({
      by: ["tool", "success"],
      _count: true,
      _avg: { elapsed: true },
    });
  }
  @Get("quality") quality() {
    return db.$queryRaw`SELECT l.id,l.title, (l.updated<now()-interval '30 days') AS stale, r.rent<0.5*avg(r.rent) OVER (PARTITION BY p.city,p.district) AS low, count(*) OVER(PARTITION BY lower(title),city,district)>1 AS duplicate FROM listings l JOIN rooms r ON r.id=l.room_id JOIN properties p ON p.id=r.property_id WHERE state IN ('PENDING','PUBLISHED') ORDER BY l.updated DESC LIMIT 300`;
  }
  @Get("analytics") async analytics() {
    return db.$queryRaw`SELECT to_char(created,'YYYY-MM') AS month,count(*)::int AS users FROM users GROUP BY 1 ORDER BY 1 DESC LIMIT 12`;
  }
}
async function hideInventory(tx: Tx, owner: string) {
  const rows = await tx.listings.updateManyAndReturn({
    where: {
      rooms: { properties: { owner } },
      state: { in: ["PENDING", "PUBLISHED"] },
    },
    data: { state: "PAUSED", verified_at: null },
  });
  for (const r of rows) await closeVisits(tx, r.room_id);
}
@Module({ controllers: [AdminController] })
export class AdministrationModule {}
