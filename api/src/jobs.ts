import {
  Body,
  Controller,
  Get,
  Post,
  Module,
  UseInterceptors,
  UploadedFile,
  InternalServerErrorException,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
  Injectable,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Queue, Worker } from "bullmq";
import { Prisma } from "@prisma/client";
import ExcelJS from "exceljs";
import { z } from "zod";
import { Readable } from "node:stream";
import {
  db,
  Actor,
  Me,
  role,
  hash,
  check,
  id,
  Tx,
  notice,
  missingProvider,
} from "./base";
import { propertyIn, roomIn } from "./market";
import { search, validateFilter } from "./discovery";
import { markDue } from "./billing";
import { semanticConfigured, vectorOf } from "./semantic";
const numeric = (value: unknown) =>
  typeof value === "number"
    ? value
    : typeof value === "string" && value.trim()
      ? Number(value)
      : undefined;
const text = (value: unknown) =>
  typeof value === "string"
    ? value.trim()
    : typeof value === "number"
      ? String(value)
      : "";
const codeRow = z.object({
  city: z.string(),
  district: z.string(),
  property: z.string(),
  address: z.string(),
  room: z.string(),
  title: z.string().min(3).max(160),
  description: z.string().min(3).max(5000),
  area: z.number().positive(),
  rent: z.number().int().positive(),
  deposit: z.number().int().min(0).optional(),
  lat: z.number(),
  lon: z.number(),
});
type ImportRow = z.infer<typeof codeRow>;
function normalize(cells: Record<string, unknown>) {
  const strings = Object.fromEntries(
    [
      "city",
      "district",
      "property",
      "address",
      "room",
      "title",
      "description",
    ].map((k) => [k, text(cells[k])]),
  );
  const nums = Object.fromEntries(
    ["area", "rent", "deposit", "lat", "lon"].map((k) => [
      k,
      numeric(cells[k]),
    ]),
  );
  const row = codeRow.parse({ ...strings, ...nums });
  propertyIn.parse({
    name: row.property,
    address: row.address,
    city: row.city,
    district: row.district,
    lat: row.lat,
    lon: row.lon,
  });
  roomIn
    .omit({ property_id: true })
    .parse({
      code: row.room,
      kind: "Phòng trọ",
      area: row.area,
      rent: row.rent,
      deposit: row.deposit,
      amenities: [],
      fees: {},
    });
  return row;
}
async function table(file: { buffer: Buffer; originalname: string }) {
  const book = new ExcelJS.Workbook();
  const name = file.originalname.toLowerCase();
  check(name.endsWith(".csv") || name.endsWith(".xlsx"), "Chọn CSV hoặc XLSX");
  const sheet = name.endsWith(".csv")
    ? await book.csv.read(Readable.from([file.buffer]))
    : await book.xlsx
        .load(file.buffer as unknown as ExcelJS.Buffer)
        .then((b) => b.worksheets[0]);
  check(
    sheet?.rowCount > 1 && sheet.rowCount <= 201,
    "Mỗi tệp gồm 1–200 dòng dữ liệu",
  );
  const first = sheet.getRow(1);
  const fields = Array.from({ length: Math.min(first.cellCount, 32) }, (_, i) =>
    text(first.getCell(i + 1).value)
      .toLowerCase()
      .replace(/^\uFEFF/, ""),
  );
  return Array.from({ length: sheet.rowCount - 1 }, (_, i) =>
    Object.fromEntries(
      fields.map((f, j) => [f, sheet.getRow(i + 2).getCell(j + 1).value]),
    ),
  );
}
function connect() {
  const raw = process.env.REDIS_URL;
  if (!raw) return;
  const u = new URL(raw);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    username: u.username || undefined,
    password: u.password || undefined,
    db: Number(u.pathname.slice(1) || 0),
    maxRetriesPerRequest: null,
    tls: u.protocol === "rediss:" ? {} : undefined,
  };
}
const connection = connect();
const queue = connection
  ? new Queue("trooi-jobs", {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 100,
      },
    })
  : null;
async function writeDraft(tx: Tx, owner: string, job: string, r: ImportRow) {
  const props = { owner, name: r.property, address: r.address, deleted: null };
  const property =
    (await tx.properties.findFirst({ where: props })) ??
    (await tx.properties.create({
      data: {
        ...props,
        city: r.city,
        district: r.district,
        property_locations: { create: { lat: r.lat, lon: r.lon } },
      },
    }));
  const existing = await tx.rooms.findFirst({
    where: {
      property_id: property.id,
      code: { equals: r.room, mode: "insensitive" },
      deleted: null,
    },
  });
  if (existing) return false;
  const room = await tx.rooms.create({
    data: {
      property_id: property.id,
      code: r.room,
      rent: r.rent,
      deposit: r.deposit,
      area: r.area,
      kind: "Phòng trọ",
    },
  });
  await tx.listings.create({
    data: {
      room_id: room.id,
      slug: room.id,
      title: r.title,
      description: r.description,
      source: "IMPORT:" + job,
    },
  });
  return true;
}
async function perform(job: string, owner: string, data: unknown) {
  const input = z.array(codeRow).max(200).parse(data);
  await db.$transaction(
    async (tx) => {
      const lock = await tx.imports.updateMany({
        where: { id: id(job), owner, status: { in: ["QUEUED", "FAILED"] } },
        data: { status: "RUNNING" },
      });
      if (!lock.count) return;
      check(
        await tx.landlord_profiles.count({
          where: { user_id: owner, state: "VERIFIED", users: { active: true } },
        }),
        "Hồ sơ chủ trọ không còn hiệu lực",
      );
      const errors = [];
      for (const [i, row] of input.entries())
        if (!(await writeDraft(tx, owner, job, row)))
          errors.push({ row: i + 2, message: "Phòng đã có trong khu" });
      await tx.imports.update({
        where: { id: job },
        data: { status: "SUCCESS", errors },
      });
    },
    { isolationLevel: "Serializable", timeout: 25000 },
  );
}
async function maintenance() {
  await db.$transaction((tx) => markDue(tx));
  const recent = await db.$queryRaw<
    { id: string }[]
  >`SELECT id FROM public_inventory WHERE updated>=now()-interval '2 hours' ORDER BY updated DESC LIMIT 50`;
  if (recent.length) {
    const criteria = await db.searches.findMany({
      where: { enabled: true, saved: true, users: { active: true } },
      select: { id: true, user_id: true, criteria: true },
      take: 25,
      orderBy: { created: "desc" },
    });
    for (const p of criteria) {
      const { items } = await search({
        ...validateFilter(p.criteria),
        page: 1,
        limit: 50,
        ids: recent.map((l) => l.id),
        routing: false,
      });
      await db.$transaction(async (tx) => {
        for (const l of items)
          await notice(
            tx,
            p.user_id,
            "Phòng phù hợp với tìm kiếm đã lưu: " + l.title,
            "saved:" +
              p.id +
              ":" +
              l.id +
              ":" +
              new Date(l.updated).toISOString(),
          );
      });
    }
  }
  if (semanticConfigured()) {
    const todo = await db.$queryRaw<
      {
        id: string;
        title: string;
        kind: string;
        district: string;
        amenities: string[];
      }[]
    >`SELECT i.id,i.title,i.kind,i.district,i.amenities FROM public_inventory i LEFT JOIN listing_embeddings e ON e.listing_id=i.id WHERE NOT i.demo AND (e.listing_id IS NULL OR e.updated<i.updated OR e.model<> ${process.env.EMBEDDING_MODEL}) LIMIT 8`;
    for (const row of todo) {
      const value = await vectorOf(
        [row.title, row.kind, row.district, row.amenities.join(" ")].join(" "),
      );
      if (value)
        await db.$executeRaw`INSERT INTO listing_embeddings (listing_id,embedding,model) VALUES (${row.id}::uuid,${value}::vector,${process.env.EMBEDDING_MODEL}) ON CONFLICT (listing_id) DO UPDATE SET embedding=EXCLUDED.embedding,model=EXCLUDED.model,updated=now()`;
    }
  }
}
@Controller("landlord/imports")
@role("LANDLORD")
class ImportController {
  @Get() list(@Me() u: Actor) {
    return db.imports.findMany({
      where: { owner: u.id },
      orderBy: { created: "desc" },
      take: 60,
    });
  }
  @Post()
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 1024 * 1024, files: 1, fields: 1, fieldSize: 1000 },
    }),
  )
  async accept(
    @Me() u: Actor,
    @UploadedFile() file: { buffer: Buffer; originalname: string } | undefined,
    @Body("authorized") authorized: string,
  ) {
    check(file && authorized === "yes", "Xác nhận bạn có quyền nhập dữ liệu");
    if (!queue) throw missingProvider();
    const raw = await table(file).catch(() => {
      check(
        false,
        "Không đọc được tệp. Hãy kiểm tra định dạng, tiêu đề và số dòng.",
      );
    });
    const rows: ImportRow[] = [],
      errors: { row: number; message: string }[] = [];
    for (const [i, cells] of raw.entries()) {
      try {
        rows.push(normalize(cells));
      } catch {
        errors.push({
          row: i + 2,
          message: "Kiểm tra mã phòng, giá, diện tích, địa chỉ và tọa độ",
        });
      }
    }
    const digest = hash(file.buffer.toString("base64"));
    const result = await db.imports.upsert({
      where: { owner_digest: { owner: u.id, digest } },
      update: {},
      create: {
        digest,
        owner: u.id,
        source: file.originalname.slice(0, 120),
        status: errors.length ? "INVALID" : "QUEUED",
        errors,
      },
    });
    if (result.status === "QUEUED" || result.status === "FAILED") {
      try {
        await queue.add(
          "import",
          { id: result.id, owner: u.id, rows },
          { jobId: result.id },
        );
      } catch {
        throw new InternalServerErrorException(
          "Chưa xếp được tệp vào hàng đợi",
        );
      }
    }
    return result;
  }
}
@Injectable()
class Jobs implements OnApplicationBootstrap, OnApplicationShutdown {
  private worker?: Worker;
  async onApplicationBootstrap() {
    if (!queue || !connection || process.env.DISABLE_WORKERS === "1") return;
    this.worker = new Worker(
      queue.name,
      async (job) => {
        if (job.name === "maintenance") {
          await maintenance();
          return;
        }
        const { id, owner, rows } = z
          .object({ id: z.uuid(), owner: z.uuid(), rows: z.unknown() })
          .parse(job.data);
        try {
          await perform(id, owner, rows);
        } catch (e) {
          await db.imports.updateMany({
            where: { id, owner, status: { not: "SUCCESS" } },
            data: {
              status: "FAILED",
              errors: [
                { message: "Không thể nhập. Kiểm tra hồ sơ chủ trọ hoặc tệp." },
              ] as Prisma.InputJsonValue,
            },
          });
          throw e;
        }
      },
      { connection, concurrency: 1 },
    );
    this.worker.on("error", () =>
      console.error("Background queue connection unavailable"),
    );
    await queue.upsertJobScheduler(
      "platform-maintenance",
      { every: 15 * 60 * 1000 },
      { name: "maintenance" },
    );
  }
  async onApplicationShutdown() {
    await this.worker?.close();
    await queue?.close();
  }
}
@Module({ controllers: [ImportController], providers: [Jobs] })
export class JobsModule {}
