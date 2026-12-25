import { semanticConfigured, vectorOf } from "./semantic";
import { route } from "./routing";
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Module,
} from "@nestjs/common";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { amenities, estimate, Listing, Point, Usage } from "@tro/shared";
import {
  db,
  sql,
  uid,
  point,
  money,
  label,
  Public,
  Me,
  Actor,
  id,
  check,
  missingProvider,
  requireValue,
} from "./base";
const radius = z.number().min(1).max(100000);
export const usage = z
  .object({
    kwh: z.number().int().min(0).max(2000),
    waterM3: z.number().int().min(0).max(500),
    vehicles: z.number().int().min(0).max(10),
    travel: money,
  })
  .partial()
  .strict();
const codes = z
  .array(z.enum(Object.keys(amenities) as [string, ...string[]]))
  .max(20);
const target = point.extend({
  weight: z.number().positive().max(100).default(1),
  radius: radius.optional(),
  maxMinutes: z.number().positive().max(300).optional(),
});
export const criteria = z
  .object({
    q: label,
    city: label,
    district: label,
    kind: label,
    campus: uid,
    origin: point,
    destinations: z.array(target).min(1).max(3),
    radius,
    min: money,
    max: money,
    total: money,
    deposit: money,
    area: z.number().min(0).max(5000),
    areaMax: z.number().min(0).max(5000),
    date: z.iso.date(),
    must: codes,
    prefer: codes,
    verified: z.boolean(),
    days: z.number().int().min(1).max(90),
    usage,
    bbox: z.tuple([
      z.number().min(-180).max(180),
      z.number().min(-90).max(90),
      z.number().min(-180).max(180),
      z.number().min(-90).max(90),
    ]),
    sort: z.enum([
      "recommended",
      "nearest",
      "low",
      "high",
      "total",
      "new",
      "area",
    ]),
    page: z.number().int().min(1).max(500),
    limit: z.number().int().min(1).max(100),
    ids: z.array(uid).max(50),
    weights: z
      .array(z.number().min(0).max(1))
      .length(5)
      .refine((a) => a.some(Boolean)),
    mode: z.enum(["walking", "driving", "cycling"]),
    routing: z.boolean(),
    semantic: z.boolean(),
  })
  .partial()
  .strict();
export type Filter = z.infer<typeof criteria>;
export function validateFilter(raw: unknown) {
  const f = criteria.parse(raw);
  check(
    (f.min ?? 0) <= (f.max ?? Infinity) &&
      (f.area ?? 0) <= (f.areaMax ?? Infinity),
    "Khoảng giá hoặc diện tích chưa hợp lệ",
  );
  check(
    [f.campus, f.origin, f.destinations].filter(Boolean).length <= 1,
    "Chỉ chọn một loại điểm đến",
  );
  if (f.radius || f.sort === "nearest")
    check(f.campus || f.origin || f.destinations, "Hãy chọn điểm đến");
  if (f.bbox) check(f.bbox[0] < f.bbox[2] && f.bbox[1] < f.bbox[3]);
  return f;
}
export const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("đ", "d")
    .trim();
export async function schools() {
  const rows = await db.universities.findMany({
    where: process.env.NODE_ENV === "production" ? { demo: false } : undefined,
    include: {
      campuses: {
        include: { campus_locations: { select: { lat: true, lon: true } } },
      },
    },
    orderBy: { name: "asc" },
  });
  return rows.map((s) => ({
    ...s,
    campuses: s.campuses
      .filter((c) => c.campus_locations && (s.demo || c.verified))
      .map((c) => ({
        ...c,
        ...c.campus_locations,
        campus_locations: undefined,
        university: s.name,
        demo: s.demo,
      })),
  }));
}
export async function origins(f: Filter) {
  if (f.campus) {
    const c = await db.campuses.findFirst({
      where: {
        id: f.campus,
        OR:
          process.env.NODE_ENV === "production"
            ? [{ verified: true, universities: { demo: false } }]
            : [{ verified: true }, { universities: { demo: true } }],
      },
      include: { campus_locations: { select: { lon: true, lat: true } } },
    });
    return [
      { ...requireValue(c?.campus_locations), weight: 1, radius: f.radius },
    ];
  }
  return f.origin
    ? [{ ...f.origin, weight: 1, radius: f.radius }]
    : (f.destinations ?? []).map((d) => ({
        ...d,
        radius: d.radius ?? f.radius,
      }));
}
const geo = (p: Point) =>
  sql`ST_SetSRID(ST_MakePoint(${p.lon}::float8,${p.lat}::float8),4326)::geography`;
export function weighted(
  scores: number[],
  weights = [0.3, 0.25, 0.2, 0.15, 0.1],
) {
  return (
    Math.round(
      (10000 *
        scores.reduce(
          (s, v, i) => s + weights[i] * Math.max(0, Math.min(1, v)),
          0,
        )) /
        weights.reduce((a, b) => a + b, 0),
    ) / 100
  );
}
function costSql(u: Usage = {}) {
  const { kwh = 80, waterM3 = 4, vehicles = 1, travel = 0 } = u;
  return sql`rent::bigint + (CASE WHEN ${kwh}::int=0 THEN 0 ELSE electricity::bigint*${kwh} END)
 + (CASE WHEN ${waterM3}::int=0 THEN 0 ELSE water::bigint*${waterM3} END)
 + (CASE WHEN ${vehicles}::int=0 THEN 0 ELSE parking::bigint*${vehicles} END) + internet::bigint+management+other+${travel}`;
}
export async function search(raw: unknown) {
  const f = validateFilter(raw),
    points = await origins(f);
  const predicates: Prisma.Sql[] = [sql`true`];
  if (process.env.NODE_ENV === "production") predicates.push(sql`NOT demo`);
  if (f.ids) predicates.push(sql`id=ANY(${f.ids}::uuid[])`);
  const model = process.env.EMBEDDING_MODEL;
  const vector =
    f.q && f.semantic && semanticConfigured() ? await vectorOf(f.q) : null;
  const semantic = vector
    ? sql`COALESCE((SELECT greatest(0,1-(embedding <=> ${vector}::vector)) FROM listing_embeddings e WHERE e.listing_id=public_inventory.id AND e.model=${model}),0)`
    : sql`0::float8`;
  if (f.q) {
    const keyword = f.q.replace(/[%_\\]/g, " ").trim();
    check(keyword.length > 0);
    predicates.push(
      sql`(title ILIKE ${"%" + keyword + "%"} OR district ILIKE ${"%" + keyword + "%"} OR city ILIKE ${"%" + keyword + "%"} OR property ILIKE ${"%" + keyword + "%"} OR to_tsvector('simple',title||' '||description) @@ plainto_tsquery('simple',${keyword}) OR similarity(title,${keyword})>0.32 OR ${semantic}>0.65)`,
    );
  }
  for (const key of ["city", "district", "kind"] as const)
    if (f[key])
      predicates.push(sql`${Prisma.raw(key)} ILIKE ${"%" + f[key] + "%"}`);
  if (f.max != null) predicates.push(sql`rent<=${f.max}`);
  if (f.min != null) predicates.push(sql`rent>=${f.min}`);
  if (f.area != null) predicates.push(sql`area>=${f.area}`);
  if (f.areaMax != null) predicates.push(sql`area<=${f.areaMax}`);
  if (f.deposit != null) predicates.push(sql`deposit<=${f.deposit}`);
  if (f.must?.length) predicates.push(sql`amenities @> ${f.must}::text[]`);
  if (f.verified) predicates.push(sql`verified_at IS NOT NULL`);
  if (f.days)
    predicates.push(sql`updated >= now()-${f.days}::int*interval '1 day'`);
  if (f.date) predicates.push(sql`available<=${f.date}::date`);
  if (f.bbox) {
    const [w, s, e, n] = f.bbox;
    predicates.push(
      sql`ST_Intersects(point::geometry,ST_MakeEnvelope(${w},${s},${e},${n},4326))`,
    );
  }
  for (const p of points)
    if (p.radius)
      predicates.push(sql`ST_DWithin(point,${geo(p)},${p.radius}::float8)`);
  const distances = points.map((p) => sql`ST_Distance(point,${geo(p)})`);
  const dist = points.length
    ? sql`(${Prisma.join(
        distances.map((d, i) => sql`${d}*${points[i].weight}::float8`),
        " + ",
      )})/${points.reduce((a, p) => a + p.weight, 0)}::float8`
    : sql`NULL::float8`;
  const pref = f.prefer ?? [],
    w = f.weights ?? [0.3, 0.25, 0.2, 0.15, 0.1];
  const order = {
    recommended: sql`score DESC`,
    nearest: sql`distance ASC,score DESC`,
    low: sql`rent ASC`,
    high: sql`rent DESC`,
    new: sql`updated DESC`,
    area: sql`area DESC`,
    total: sql`monthly ASC NULLS LAST`,
  }[f.sort ?? "recommended"];
  const limit = f.limit ?? 12,
    page = f.page ?? 1;
  const timeRequired = points.some(
    (p) => "maxMinutes" in p && p.maxMinutes != null,
  );
  check(
    !timeRequired || f.routing === true,
    "Cần đồng ý gửi điểm đến để lọc thời gian",
  );
  const routeLimit =
    f.routing && points.length ? Math.floor(24 / points.length) : 0;
  const result = await db.$queryRaw<(Listing & { count: number })[]>(sql`
 WITH candidates AS (
 SELECT id,room_id,slug,title,description,available,updated,verified_at,demo,city,district,property,rules,area::float8,kind,deposit,rent,display,lon,lat,photos,amenities,electricity,water,internet,parking,management,other,
 ${dist} AS distance,ARRAY[${distances.length ? Prisma.join(distances) : Prisma.empty}]::float8[] AS distances,(${costSql(f.usage)})::float8 AS monthly,${semantic} AS semantic_score
 FROM public_inventory WHERE ${Prisma.join(predicates, " AND ")}
 ), features AS (
 SELECT *, ARRAY[
 COALESCE(1/(1+distance/2000),0),
 greatest(0,1-rent::float8/${Math.max(1, f.max ?? 10000000)}),
 COALESCE(greatest(0,1-monthly/${Math.max(1, f.total ?? 12000000)}),0)*CASE WHEN monthly IS NULL THEN 0 ELSE 1 END,
 (SELECT count(*)::float8 FROM unnest(${pref}::text[]) a WHERE a=ANY(amenities))/${Math.max(1, pref.length)},
 .5*exp(-extract(epoch FROM now()-updated)::float8/1209600)+CASE WHEN verified_at IS NULL THEN 0 ELSE .5 END
 ] AS components FROM candidates ${f.total != null ? sql`WHERE monthly<=${f.total}` : Prisma.empty}
 ), ranked AS (
 SELECT *,round((least(100,5*semantic_score+100*(${Prisma.join(
   w.map((weight, i) => sql`components[${i + 1}::int]*${weight}::float8`),
   " + ",
 )})/${w.reduce((a, b) => a + b, 0)}))::numeric,2)::float8 AS score FROM features
 ) SELECT *,count(*) OVER()::int AS count,(SELECT round(avg(rating),1)::float8 FROM reviews WHERE listing_id=ranked.id AND status='APPROVED') AS rating
 FROM ranked ORDER BY ${order},updated DESC,id LIMIT ${routeLimit || limit} OFFSET ${routeLimit ? 0 : (page - 1) * limit}`);
  const items = result.map((r) => ({
    ...r,
    reasons: [
      r.distance != null
        ? "Cách điểm chọn " + Math.round(r.distance) + " m theo đường chim bay"
        : "",
      f.max != null ? "Trong ngân sách thuê" : "",
      ...pref
        .filter((c) => r.amenities.includes(c))
        .map((c) => amenities[c as keyof typeof amenities]),
    ].filter(Boolean),
  }));
  if (!routeLimit) return { items, page, count: items[0]?.count ?? 0, limit };
  const enriched = await Promise.all(
    items.map(async (r) => {
      const trips = await Promise.all(
        points.map((p) => route(r, p, f.mode ?? "driving").catch(() => null)),
      );
      const reject = points.some(
        (p, i) =>
          "maxMinutes" in p &&
          typeof p.maxMinutes === "number" &&
          (trips[i] == null || trips[i]!.seconds > p.maxMinutes * 60),
      );
      const totalWeight = points.reduce((a, p) => a + p.weight, 0);
      const travelMinutes = trips.every((t) => t !== null)
        ? trips.reduce((a, t, i) => a + t!.seconds * points[i].weight, 0) /
          totalWeight /
          60
        : undefined;
      return { ...r, trips, travelMinutes, reject };
    }),
  );
  const ranked = enriched
    .filter((r) => !r.reject)
    .sort(
      (a, b) => (a.travelMinutes ?? Infinity) - (b.travelMinutes ?? Infinity),
    );
  return {
    items: ranked.slice((page - 1) * limit, page * limit),
    page,
    count: ranked.length,
    limit,
    warning: enriched.some((r) => r.trips.some((t) => t === null))
      ? "Chưa tính được đủ tuyến đường. Khoảng cách thẳng vẫn có trong kết quả."
      : "Đã tính thời gian trên nhóm ứng viên gần nhất.",
  };
}
@Controller()
@Public()
export class DiscoveryController {
  @Get("universities") universities() {
    return schools();
  }
  @Get("universities/:key/campuses") async campuses(@Param("key") key: string) {
    return requireValue((await schools()).find((s) => s.id === id(key)))
      .campuses;
  }
  @Get("amenities") amenities() {
    return amenities;
  }
  @Get("locations/autocomplete") async auto(@Query("q") q: string) {
    const term = plain(label.parse(q));
    return (await schools()).filter((s) =>
      plain(
        [s.name, ...s.aliases, ...s.campuses.map((c) => c.name)].join(" "),
      ).includes(term),
    );
  }
  @Post("locations/geocode") geocode(@Body() body: unknown) {
    const q = z.object({ q: label }).parse(body);
    return locate(q);
  }
  @Post("locations/reverse-geocode") reverse(@Body() body: unknown) {
    return locate(point.parse(body));
  }
  @Get("listings") list(@Query("page") page?: string) {
    return search({ page: page ? Number(page) : 1 });
  }
  @Post(["search/advanced", "search/nearby", "search/multi-destination"])
  async find(@Body() body: unknown) {
    return search(body);
  }
  @Post("search/compare") async compare(@Body() body: unknown) {
    const b = criteria.extend({ ids: z.array(uid).min(1).max(4) }).parse(body);
    return search(b);
  }
  @Post("search/estimate-cost") async cost(@Body() body: unknown) {
    const b = z.object({ id: uid, usage }).parse(body);
    return estimate(
      requireValue((await search({ ids: [b.id] })).items[0]),
      b.usage,
    );
  }
  @Get("listings/:slug") async detail(@Param("slug") slug: string) {
    const l = requireValue(
      await db.listings.findFirst({
        where: uid.safeParse(slug).success
          ? { OR: [{ id: slug }, { slug }] }
          : { slug: label.parse(slug) },
        select: { id: true },
      }),
    );
    const room = requireValue((await search({ ids: [l.id] })).items[0]);
    const [nearby, slots, reviews] = await Promise.all([
      db.$queryRaw`SELECT c.id,c.name,u.name AS university,u.demo, ST_Distance(g.point,ST_SetSRID(ST_MakePoint(${room.lon},${room.lat}),4326)::geography) AS distance FROM campuses c JOIN universities u ON u.id=c.university_id JOIN campus_locations g ON g.campus_id=c.id WHERE (c.verified OR u.demo) AND (${process.env.NODE_ENV !== "production"} OR NOT u.demo) ORDER BY distance LIMIT 4`,
      db.slots.findMany({
        where: {
          room_id: room.room_id,
          starts: { gt: new Date() },
          appointments: {
            none: {
              status: { in: ["PENDING", "CONFIRMED", "COMPLETED", "NO_SHOW"] },
            },
          },
        },
        orderBy: { starts: "asc" },
        take: 40,
      }),
      db.reviews.findMany({
        where: { listing_id: l.id, status: "APPROVED" },
        select: { rating: true, owner_rating: true, body: true, created: true },
      }),
    ]);
    return { ...room, nearby, slots, reviews };
  }
}
export async function locate(input: Point | { q: string }) {
  if (!process.env.GEOCODER_URL) throw missingProvider();
  const url = new URL(
    "q" in input ? "search" : "reverse",
    process.env.GEOCODER_URL,
  );
  for (const [k, v] of Object.entries({
    ...input,
    format: "jsonv2",
    limit: 5,
    countrycodes: "vn",
  }))
    url.searchParams.set(k, String(v));
  const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw missingProvider();
  const data = await res.json();
  return z
    .array(
      z.object({
        display_name: z.string().trim().min(1).max(500),
        lon: z.coerce.number(),
        lat: z.coerce.number(),
      }),
    )
    .parse(Array.isArray(data) ? data : [data])
    .map((p) => ({
      ...point.parse({ lon: p.lon, lat: p.lat }),
      name: p.display_name,
    }));
}
@Controller("me")
export class PreferenceController {
  @Get("preferences") async get(@Me() u: Actor) {
    return (
      (await db.preferences.findUnique({ where: { user_id: u.id } }))
        ?.criteria ?? {}
    );
  }
  @Post("preferences") async save(@Me() u: Actor, @Body() input: unknown) {
    const { purpose, profile, ...filter } = criteria
      .extend({
        purpose: z.enum(["tenant", "owner"]),
        profile: z.enum(["student", "worker", "other"]),
      })
      .parse(input);
    validateFilter(filter);
    const data = {
      criteria: JSON.parse(
        JSON.stringify({ ...filter, purpose, profile }),
      ) as Prisma.InputJsonValue,
    };
    await db.$transaction([
      db.preferences.upsert({
        where: { user_id: u.id },
        create: { user_id: u.id, ...data },
        update: data,
      }),
      db.users.update({ where: { id: u.id }, data: { onboarded: true } }),
    ]);
    return data.criteria;
  }
  @Post("recommendations") async recommend(@Me() u: Actor) {
    const { profile, purpose, ...filter } = criteria
      .extend({ purpose: label.optional(), profile: label.optional() })
      .parse(await this.get(u));
    return { ...(await search(filter)), profile, purpose };
  }
}
@Module({ controllers: [DiscoveryController, PreferenceController] })
export class DiscoveryModule {}
