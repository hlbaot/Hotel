import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Module,
  UploadedFiles,
  UseInterceptors,
  StreamableFile,
  Res,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import type { Response } from "express";
import sharp from "sharp";
import { z } from "zod";
import { amenities } from "@tro/shared";
import {
  db,
  role,
  Me,
  Actor,
  Tx,
  id,
  uid,
  label,
  content,
  money,
  point,
  date,
  check,
  conflict,
  requireValue,
  ownerRoom,
  notice,
  Public,
  missingProvider,
} from "./base";
const features = z
  .array(z.enum(Object.keys(amenities) as [string, ...string[]]))
  .max(20)
  .transform((a) => [...new Set(a)]);
export const propertyIn = point
  .extend({
    name: label,
    address: label,
    city: label,
    district: label,
    description: content.optional(),
    rules: content.optional(),
    amenities: features.optional(),
  })
  .strict();
const nullable = money.nullable().optional();
export const pricing = z
  .object({
    electricity: nullable,
    water: nullable,
    internet: nullable,
    management: nullable,
    parking: nullable,
    other: nullable,
  })
  .strict();
export const roomIn = z
  .object({
    property_id: uid,
    code: label,
    kind: label,
    area: z.number().positive().max(9999),
    rent: money.positive(),
    deposit: nullable,
    status: z.enum(["AVAILABLE", "MAINTENANCE", "UNAVAILABLE"]).optional(),
    amenities: features,
    fees: pricing,
  })
  .strict();
const listingIn = z
  .object({
    room_id: uid,
    title: label,
    description: content,
    available: date.optional(),
  })
  .strict();
const mediaInclude = {
  listing_media: { orderBy: { position: "asc" as const } },
};
const roomInclude = {
  pricing_details: true,
  room_amenities: true,
  properties: { select: { name: true, district: true } },
  slots: {
    where: { starts: { gte: new Date(0) } },
    orderBy: { starts: "desc" as const },
    take: 30,
  },
};
const own = (owner: string) => ({ rooms: ownerRoom(owner) });
export async function scopeListing(owner: string, key: string, tx: Tx = db) {
  return requireValue(
    await tx.listings.findFirst({
      where: { id: id(key), ...own(owner) },
      include: mediaInclude,
    }),
  );
}
export async function invalidate(
  tx: Tx,
  where: { room_id: string } | { rooms: { property_id: string } },
) {
  const changed = await tx.listings.updateManyAndReturn({
    where: { ...where, state: { in: ["PUBLISHED", "PENDING", "PAUSED"] } },
    data: { state: "DRAFT", verified_at: null, updated: new Date() },
  });
  for (const listing of changed)
    await listingNotice(tx, listing, "đang được cập nhật thông tin");
}
export const bucket = process.env.STORAGE_BUCKET ?? "trooi";
const storage = () =>
  new S3Client({
    endpoint: process.env.STORAGE_ENDPOINT,
    forcePathStyle: true,
    region: "us-east-1",
    credentials: {
      accessKeyId: process.env.STORAGE_ACCESS_KEY ?? "",
      secretAccessKey: process.env.STORAGE_SECRET ?? "",
    },
    maxAttempts: 2,
  });
async function putImage(file: { mimetype: string; buffer: Buffer }) {
  check(
    ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype),
    "Hãy chọn ảnh JPG, PNG hoặc WebP",
  );
  const picture = sharp(file.buffer, {
    limitInputPixels: 24000000,
    failOn: "error",
  });
  const meta = await picture.metadata().catch(() => null);
  check(
    meta?.format && ["jpeg", "png", "webp"].includes(meta.format),
    "Ảnh không hợp lệ",
  );
  const data = await picture
    .rotate()
    .resize(1600, 1200, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer();
  const client = storage(),
    key = randomUUID() + ".webp";
  try {
    await client
      .send(new HeadBucketCommand({ Bucket: bucket }))
      .catch(async (e) => {
        if (e.name !== "NotFound" || process.env.NODE_ENV === "production")
          throw e;
        await client
          .send(new CreateBucketCommand({ Bucket: bucket }))
          .catch((err) => {
            if (err.name !== "BucketAlreadyOwnedByYou") throw err;
          });
      });
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: data,
        ContentType: "image/webp",
      }),
    );
    return "/api/v1/media/" + key;
  } catch {
    throw missingProvider();
  }
}
@Controller("media")
export class MediaController {
  @Public() @Get(":key") async get(
    @Param("key") key: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const objectKey = id(key.replace(/\.webp$/, "")) + ".webp";
    check(objectKey === key);
    requireValue(
      await db.$queryRaw<
        { id: string }[]
      >`SELECT id FROM public_inventory WHERE ${"/api/v1/media/" + objectKey}=ANY(photos) LIMIT 1`.then(
        (r) => r[0],
      ),
    );
    const obj = await storage()
      .send(new GetObjectCommand({ Bucket: bucket, Key: key }))
      .catch(() => {
        throw missingProvider();
      });
    response.setHeader("Cache-Control", "private,max-age=60");
    return new StreamableFile(
      Buffer.from(await requireValue(obj.Body).transformToByteArray()),
      { type: "image/webp" },
    );
  }
  @Get("private/:asset") async privatePhoto(
    @Param("asset") asset: string,
    @Me() u: Actor,
  ) {
    const row = requireValue(
      await db.listing_media.findFirst({
        where: {
          id: id(asset),
          ...(!u.roles.includes("ADMIN") ? { listings: own(u.id) } : {}),
        },
      }),
    );
    const key =
      id(
        row.url
          .split("/")
          .pop()
          ?.replace(/\.webp$/, ""),
      ) + ".webp";
    const obj = await storage()
      .send(new GetObjectCommand({ Bucket: bucket, Key: key }))
      .catch(() => {
        throw missingProvider();
      });
    return new StreamableFile(
      Buffer.from(await requireValue(obj.Body).transformToByteArray()),
      { type: "image/webp" },
    );
  }
}
@Controller("landlord")
@role("LANDLORD")
export class InventoryController {
  @Get("properties") properties(@Me() u: Actor) {
    return db.properties.findMany({
      where: { owner: u.id, deleted: null },
      include: {
        property_locations: { select: { lat: true, lon: true } },
        _count: { select: { rooms: { where: { deleted: null } } } },
      },
      orderBy: { created: "desc" },
    });
  }
  @Get("properties/:key") async property(
    @Me() u: Actor,
    @Param("key") key: string,
  ) {
    return requireValue(
      await db.properties.findFirst({
        where: { id: id(key), owner: u.id, deleted: null },
        include: {
          property_locations: { select: { lat: true, lon: true } },
          rooms: { where: { deleted: null } },
        },
      }),
    );
  }
  @Post("properties") create(@Me() u: Actor, @Body() raw: unknown) {
    const { lon, lat, ...data } = propertyIn.parse(raw);
    return db.properties.create({
      data: {
        ...data,
        owner: u.id,
        property_locations: { create: { lon, lat } },
      },
    });
  }
  @Patch("properties/:key") change(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { lon, lat, ...data } = propertyIn.parse(raw);
    return db.$transaction(async (tx) => {
      const saved = await tx.properties.update({
        where: { id: id(key), owner: u.id, deleted: null },
        data: {
          ...data,
          property_locations: {
            upsert: { create: { lon, lat }, update: { lon, lat } },
          },
        },
      });
      await invalidate(tx, { rooms: { property_id: key } });
      return saved;
    });
  }
  @Delete("properties/:key") archive(
    @Me() u: Actor,
    @Param("key") key: string,
  ) {
    return db.properties.update({
      where: {
        id: id(key),
        owner: u.id,
        deleted: null,
        rooms: { none: { deleted: null } },
      },
      data: { deleted: new Date() },
    });
  }
  @Get("rooms") rooms(@Me() u: Actor) {
    return db.rooms.findMany({
      where: ownerRoom(u.id),
      include: roomInclude,
      orderBy: { code: "asc" },
    });
  }
  @Get("rooms/:key") async room(@Me() u: Actor, @Param("key") key: string) {
    return requireValue(
      await db.rooms.findFirst({
        where: { ...ownerRoom(u.id), id: id(key) },
        include: roomInclude,
      }),
    );
  }
  @Post("rooms") async createRoom(@Me() u: Actor, @Body() raw: unknown) {
    const { fees, amenities, property_id, ...data } = roomIn.parse(raw);
    return db.rooms.create({
      data: {
        ...data,
        properties: {
          connect: { id: property_id, owner: u.id, deleted: null },
        },
        pricing_details: { create: fees },
        room_amenities: { create: amenities.map((code) => ({ code })) },
      },
    });
  }
  @Patch("rooms/:key") changeRoom(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { fees, amenities, property_id, ...data } = roomIn.parse(raw);
    return db.$transaction(async (tx) => {
      const room = await tx.rooms.update({
        where: {
          ...ownerRoom(u.id),
          id: id(key),
          property_id,
          status: { not: "OCCUPIED" },
        },
        data: {
          ...data,
          pricing_details: { upsert: { create: fees, update: fees } },
          room_amenities: {
            deleteMany: {},
            create: amenities.map((code) => ({ code })),
          },
        },
      });
      await invalidate(tx, { room_id: key });
      if (room.status !== "AVAILABLE") await closeVisits(tx, key);
      return room;
    });
  }
  @Delete("rooms/:key") remove(@Me() u: Actor, @Param("key") key: string) {
    return db.rooms.update({
      where: {
        ...ownerRoom(u.id),
        id: id(key),
        contracts: {
          none: { status: { in: ["ACTIVE", "PENDING_ACCEPTANCE"] } },
        },
        listings: { none: { state: { not: "ARCHIVED" } } },
      },
      data: { deleted: new Date() },
    });
  }
  @Post("rooms/:key/slots") async createSlot(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const data = z
      .object({
        starts: z.iso.datetime().transform((v) => new Date(v)),
        ends: z.iso.datetime().transform((v) => new Date(v)),
      })
      .parse(raw);
    check(
      data.starts > new Date() &&
        data.ends > data.starts &&
        +data.ends - +data.starts <= 7200000,
      "Chọn khung giờ sắp tới, tối đa hai giờ",
    );
    await this.room(u, key);
    return db.slots.create({ data: { room_id: key, ...data } });
  }
  @Delete("slots/:key") deleteSlot(@Me() u: Actor, @Param("key") key: string) {
    return db.slots.delete({
      where: {
        id: id(key),
        rooms: ownerRoom(u.id),
        appointments: { none: {} },
      },
    });
  }
  @Get("listings") listings(@Me() u: Actor) {
    return db.listings.findMany({
      where: own(u.id),
      include: {
        ...mediaInclude,
        rooms: { select: { code: true, rent: true } },
      },
      orderBy: { updated: "desc" },
    });
  }
  @Get("listings/:key") listing(@Me() u: Actor, @Param("key") key: string) {
    return scopeListing(u.id, key);
  }
  @Post("listings") async add(@Me() u: Actor, @Body() raw: unknown) {
    const { room_id, ...data } = listingIn.parse(raw);
    return db.listings.create({
      data: {
        ...data,
        slug: randomUUID(),
        rooms: { connect: { id: room_id, ...ownerRoom(u.id) } },
      },
    });
  }
  @Patch("listings/:key") edit(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const data = listingIn.omit({ room_id: true }).parse(raw);
    return db.listings.update({
      where: { ...own(u.id), id: id(key), state: { not: "ARCHIVED" } },
      data: { ...data, state: "DRAFT", updated: new Date(), verified_at: null },
    });
  }
  @Post("listings/:key/transition") async decide(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { action } = z
      .object({
        action: z.enum(["SUBMIT", "PAUSE", "ARCHIVE", "RENEW", "UNAVAILABLE"]),
      })
      .parse(raw);
    return db.$transaction(async (tx) => {
      const l = await scopeListing(u.id, key, tx);
      const states = {
        SUBMIT: ["DRAFT", "REJECTED", "PAUSED"],
        RENEW: ["PUBLISHED"],
        PAUSE: ["PUBLISHED"],
        ARCHIVE: ["DRAFT", "PENDING", "PUBLISHED", "REJECTED", "PAUSED"],
        UNAVAILABLE: ["PUBLISHED", "PAUSED"],
      };
      conflict(!states[action].includes(l.state));
      if (action === "SUBMIT" || action === "RENEW") {
        check(l.listing_media.length, "Vui lòng thêm ảnh phòng");
        check(
          await tx.rooms.count({
            where: { id: l.room_id, status: "AVAILABLE" },
          }),
          "Phòng chưa sẵn sàng",
        );
      }
      const updated = await tx.listings.update({
        where: { id: l.id, updated: l.updated, state: l.state },
        data: {
          state:
            action === "ARCHIVE"
              ? "ARCHIVED"
              : action === "SUBMIT" || action === "RENEW"
                ? "PENDING"
                : "PAUSED",
          verified_at: null,
          updated: new Date(),
          reason: null,
        },
      });
      if (l.state === "PUBLISHED")
        await listingNotice(tx, updated, "đã ngừng hiển thị");
      if (action === "UNAVAILABLE") {
        await tx.rooms.update({
          where: { id: l.room_id },
          data: { status: "UNAVAILABLE" },
        });
        await closeVisits(tx, l.room_id);
      }
      return updated;
    });
  }
  @Delete("listings/:key") archiveListing(
    @Me() u: Actor,
    @Param("key") key: string,
  ) {
    return this.decide(u, key, { action: "ARCHIVE" });
  }
  @Post("listings/:key/media")
  @UseInterceptors(
    FilesInterceptor("photos", 12, {
      limits: { fileSize: 8 * 1024 * 1024, files: 12, fields: 0 },
    }),
  )
  async upload(
    @Me() u: Actor,
    @Param("key") key: string,
    @UploadedFiles() files: { mimetype: string; buffer: Buffer }[],
  ) {
    const listing = await scopeListing(u.id, key);
    check(
      files?.length &&
        files.length + listing.listing_media.length <= 12 &&
        listing.state === "DRAFT",
      "Chỉ thêm tối đa 12 ảnh vào bản nháp",
    );
    const urls: string[] = [];
    for (const file of files) urls.push(await putImage(file));
    return db.listings.update({
      where: {
        id: listing.id,
        state: "DRAFT",
        updated: listing.updated,
        ...own(u.id),
      },
      data: {
        updated: new Date(),
        listing_media: {
          create: urls.map((url, n) => ({
            url,
            position: n + (listing.listing_media.at(-1)?.position ?? -1) + 1,
          })),
        },
      },
      include: mediaInclude,
    });
  }
  @Patch("listings/:key/media") async reorder(
    @Me() u: Actor,
    @Param("key") key: string,
    @Body() raw: unknown,
  ) {
    const { ids } = z.object({ ids: z.array(uid).max(12) }).parse(raw);
    const l = await scopeListing(u.id, key);
    check(
      new Set(ids).size === ids.length &&
        ids.every((i) => l.listing_media.some((m) => m.id === i)),
    );
    return db.$transaction(async (tx) => {
      await tx.listings.update({
        where: { id: l.id, updated: l.updated, state: "DRAFT" },
        data: { updated: new Date() },
      });
      await tx.listing_media.deleteMany({ where: { listing_id: l.id } });
      await tx.listing_media.createMany({
        data: ids.map((i, position) => ({
          id: i,
          position,
          url: requireValue(l.listing_media.find((m) => m.id === i)).url,
          listing_id: l.id,
        })),
      });
      return scopeListing(u.id, key, tx);
    });
  }
  @Get("stats") async stats(@Me() u: Actor) {
    const props = { owner: u.id, deleted: null },
      rooms = ownerRoom(u.id),
      listings = own(u.id);
    const [
      properties,
      groups,
      active,
      visits,
      contracts,
      unpaid,
      monthly,
      views,
    ] = await Promise.all([
      db.properties.count({ where: props }),
      db.rooms.groupBy({ by: ["status"], where: rooms, _count: true }),
      db.listings.count({ where: { ...listings, state: "PUBLISHED" } }),
      db.appointments.count({ where: { listings, status: "PENDING" } }),
      db.contracts.count({ where: { rooms, status: "ACTIVE" } }),
      db.invoices.count({
        where: {
          contracts: { rooms },
          status: { in: ["UNPAID", "OVERDUE", "PARTIALLY_PAID"] },
        },
      }),
      db.$queryRaw<
        { month: string; amount: number }[]
      >`SELECT to_char(date_trunc('month',v.created AT TIME ZONE 'Asia/Ho_Chi_Minh'),'YYYY-MM') AS month,sum(v.amount)::float8 AS amount FROM payments v JOIN invoices i ON i.id=v.invoice_id JOIN contracts c ON c.id=i.contract_id JOIN rooms r ON r.id=c.room_id JOIN properties p ON p.id=r.property_id WHERE p.owner=${u.id}::uuid GROUP BY 1 ORDER BY 1 DESC LIMIT 12`,
      db.listings.aggregate({ where: listings, _sum: { views: true } }),
    ]);
    const total = groups.reduce((n, x) => n + x._count, 0),
      occupied = groups.find((x) => x.status === "OCCUPIED")?._count ?? 0;
    return {
      properties,
      total,
      available: groups.find((x) => x.status === "AVAILABLE")?._count ?? 0,
      occupied,
      maintenance: groups.find((x) => x.status === "MAINTENANCE")?._count ?? 0,
      active,
      visits,
      contracts,
      unpaid,
      monthly,
      views: views._sum.views ?? 0,
      occupancy: total ? Math.round((occupied / total) * 100) : 0,
    };
  }
}
export async function listingNotice(
  tx: Tx,
  l: { id: string; title: string; updated: Date },
  message: string,
) {
  const favorites = await tx.favorites.findMany({
    where: { listing_id: l.id },
    select: { user_id: true },
    take: 500,
  });
  for (const { user_id } of favorites)
    await notice(
      tx,
      user_id,
      l.title + " · " + message,
      "fav:" + l.id + ":" + l.updated.toISOString(),
    );
}
export async function closeVisits(tx: Tx, room_id: string) {
  const changed = await tx.appointments.updateManyAndReturn({
    where: {
      slots: { room_id, starts: { gte: new Date() } },
      status: { in: ["PENDING", "CONFIRMED"] },
    },
    data: { status: "CANCELLED" },
  });
  for (const a of changed)
    await notice(tx, a.tenant, "Lịch xem đã hủy do phòng thay đổi trạng thái.");
}
@Module({ controllers: [InventoryController, MediaController] })
export class InventoryModule {}
