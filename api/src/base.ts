import "reflect-metadata";
import { config } from "dotenv";
import { PrismaClient, Prisma } from "@prisma/client";
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
  ConflictException,
  ExecutionContext,
  Injectable,
  CanActivate,
  SetMetadata,
  createParamDecorator,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { z } from "zod";
import type { Request } from "express";
import { randomBytes, createHash } from "node:crypto";
import type { User } from "@tro/shared";
config({ path: __dirname + "/../../.env", quiet: true });
export const db = new PrismaClient();
export type Tx = Prisma.TransactionClient;
export const sql = Prisma.sql;
export const secret = (name: string) => {
  const value = process.env[name];
  if (!value || value.length < 32) throw Error("Thiếu cấu hình " + name);
  return value;
};
export const jwt = new JwtService({
  secret: secret("JWT_SECRET"),
  signOptions: { issuer: "trooi", audience: "web", expiresIn: 900 },
  verifyOptions: { algorithms: ["HS256"], issuer: "trooi", audience: "web" },
});
export const hash = (x: string) => createHash("sha256").update(x).digest("hex");
export const token = () => randomBytes(32).toString("base64url");
export const uid = z.uuid();
export const id = (x: unknown) => uid.parse(x);
export const label = z.string().trim().min(1).max(160);
export const content = z.string().trim().min(1).max(5000);
export const money = z.number().int().min(0).max(1000000000);
export const date = z.iso.date().transform((d) => new Date(d));
export const point = z
  .object({
    lon: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
  })
  .strict();
export function requireValue<T>(v: T | null | undefined): T {
  if (v == null) throw new NotFoundException("Không tìm thấy dữ liệu");
  return v;
}
export function check(
  condition: unknown,
  message = "Dữ liệu không hợp lệ",
): asserts condition {
  if (!condition) throw new BadRequestException(message);
}
export function conflict(
  condition: unknown,
  message = "Trạng thái đã thay đổi, vui lòng tải lại",
) {
  if (condition) throw new ConflictException(message);
}
export const notice = async (
  tx: Tx,
  user_id: string,
  body: string,
  dedup?: string,
) => {
  if (
    (await tx.notification_preferences.findUnique({ where: { user_id } }))
      ?.enabled === false
  )
    return;
  await tx.notifications.createMany({
    data: [{ user_id, body, dedup }],
    skipDuplicates: true,
  });
};
export const role = (...roles: string[]) => SetMetadata("roles", roles);
export const Public = () => role("PUBLIC");
export type Actor = User & { sid: string };
export const Me = createParamDecorator(
  (_, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().actor,
);
export const person = {
  id: true,
  email: true,
  name: true,
  phone: true,
  verified: true,
  onboarded: true,
  active: true,
  user_roles: { select: { role: true } },
  landlord_profiles: { select: { state: true } },
} as const;
export async function getUser(key: string, tx: Tx = db) {
  const u = await tx.users.findUnique({ where: { id: key }, select: person });
  if (!u?.active) throw new UnauthorizedException("Phiên đã hết hạn");
  const { user_roles, landlord_profiles, ...profile } = u;
  return {
    ...profile,
    roles: user_roles.map((r) => r.role),
    landlord: landlord_profiles?.state ?? null,
  };
}
@Injectable()
export class SessionGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request & { actor?: Actor }>();
    if (
      req.method !== "GET" &&
      req.method !== "HEAD" &&
      ((req.headers.origin && req.headers.origin !== process.env.WEB_URL) ||
        req.headers["x-trooi"] !== "1")
    )
      throw new ForbiddenException("Yêu cầu không hợp lệ");
    const roles =
      new Reflector().getAllAndOverride<string[]>("roles", [
        ctx.getHandler(),
        ctx.getClass(),
      ]) ?? [];
    if (roles.includes("PUBLIC")) return true;
    let payload: { sub: string; sid: string };
    try {
      payload = jwt.verify(req.cookies.access as string);
    } catch {
      throw new UnauthorizedException("Vui lòng đăng nhập");
    }
    const session = await db.refresh_sessions.findFirst({
      where: {
        id: payload.sid,
        user_id: payload.sub,
        revoked: null,
        expires: { gt: new Date() },
      },
    });
    if (!session) throw new UnauthorizedException("Phiên đã kết thúc");
    const actor = { ...(await getUser(session.user_id)), sid: session.id };
    if (
      (roles.length && !roles.some((r) => actor.roles.includes(r))) ||
      (roles.includes("LANDLORD") && actor.landlord !== "VERIFIED")
    )
      throw new ForbiddenException("Bạn chưa có quyền này");
    req.actor = actor;
    return true;
  }
}
export async function published(key: string, tx: Tx = db) {
  const [row] = await tx.$queryRaw<
    {
      id: string;
      owner: string;
      room_id: string;
      title: string;
      rent: number;
    }[]
  >`SELECT id,owner,room_id,title,rent FROM public_inventory WHERE id=${id(key)}::uuid`;
  return requireValue(row);
}
export const ownerRoom = (owner: string) => ({
  properties: { owner, deleted: null },
  deleted: null,
});
export const missingProvider = () =>
  new ServiceUnavailableException(
    "Dịch vụ chưa được cấu hình hoặc đang gián đoạn",
  );
