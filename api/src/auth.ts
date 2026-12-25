import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Body,
  Res,
  Req,
  UnauthorizedException,
  ForbiddenException,
  ServiceUnavailableException,
  Module,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { IsEmail, IsString, Length, validateOrReject } from "class-validator";
import { plainToInstance } from "class-transformer";
import { ApiProperty } from "@nestjs/swagger";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { compare, hash as bcrypt } from "bcryptjs";
import type { Request, Response } from "express";
import { createTransport } from "nodemailer";
import {
  db,
  hash,
  token,
  jwt,
  secret,
  Public,
  Me,
  Actor,
  getUser,
  check,
  conflict,
  label,
  Tx,
} from "./base";
const email = z
  .email()
  .max(200)
  .transform((v) => v.toLowerCase());
const password = z
  .string()
  .min(10)
  .max(72)
  .refine((s) => Buffer.byteLength(s) <= 72);
const phone = z.string().regex(/^(0[0-9]{9}|\+84[0-9]{9})$/);
const signup = z
  .object({ email, name: label, phone, password, terms: z.literal(true) })
  .strict();
const cookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
const refreshPath = "/api/v1/auth";
const digest = (s: string) => hash(secret("REFRESH_SECRET") + s);
class Login {
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty() @IsString() @Length(1, 72) password!: string;
}
async function mail(
  user: { id: string; email: string },
  kind: "verify-email" | "reset-password",
) {
  if (!process.env.SMTP_URL)
    throw new ServiceUnavailableException("Chưa cấu hình máy chủ thư");
  const raw = token();
  await db.tokens.create({
    data: {
      user_id: user.id,
      digest: hash(raw),
      kind,
      expires: new Date(Date.now() + 1800000),
    },
  });
  try {
    await createTransport(process.env.SMTP_URL, {
      connectionTimeout: 4000,
      greetingTimeout: 4000,
      socketTimeout: 5000,
    }).sendMail({
      to: user.email,
      from: process.env.MAIL_FROM,
      subject:
        kind === "verify-email"
          ? "Xác nhận email Trọ Ơi"
          : "Đặt lại mật khẩu Trọ Ơi",
      text:
        "Mở liên kết trong vòng 30 phút: " +
        process.env.WEB_URL +
        "/" +
        kind +
        "#" +
        raw,
    });
  } catch {
    throw new ServiceUnavailableException(
      "Chưa gửi được thư. Vui lòng yêu cầu gửi lại.",
    );
  }
}
async function issue(
  tx: Tx,
  user_id: string,
  remember: boolean,
  family = randomUUID() as string,
) {
  const raw = token(),
    ttl = (remember ? 30 : 1) * 86400000;
  const session = await tx.refresh_sessions.create({
    data: {
      user_id,
      family,
      digest: digest(raw),
      expires: new Date(Date.now() + ttl),
    },
  });
  const user = await getUser(user_id, tx);
  return {
    raw,
    ttl,
    user,
    access: jwt.sign({ sub: user_id, sid: session.id }),
  };
}
function send(res: Response, s: Awaited<ReturnType<typeof issue>>) {
  res.cookie("access", s.access, { ...cookie, maxAge: 900000 });
  res.cookie("refresh", s.raw, { ...cookie, path: refreshPath, maxAge: s.ttl });
  return s.user;
}
@Controller("auth")
export class AuthController {
  @Public()
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === "production" ? 10 : 40,
      ttl: 60000,
    },
  })
  @Post("register")
  async register(@Body() input: unknown) {
    const { password: pw, email, name, phone } = signup.parse(input);
    const user = await db.users.create({
      data: {
        email,
        name,
        phone,
        password: await bcrypt(pw, 12),
        user_roles: { create: { role: "TENANT" } },
      },
    });
    const verificationSent = process.env.SMTP_URL
      ? await mail(user, "verify-email").then(
          () => true,
          () => false,
        )
      : false;
    return { email, verificationSent };
  }
  @Public()
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === "production" ? 10 : 40,
      ttl: 60000,
    },
  })
  @Post("login")
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const b = z
      .object({
        email,
        password: z
          .string()
          .min(1)
          .max(72)
          .refine((v) => Buffer.byteLength(v) <= 72),
        remember: z.boolean().default(false),
      })
      .strict()
      .parse(body);
    await validateOrReject(plainToInstance(Login, b)).catch(() => check(false));
    const u = await db.users.findUnique({ where: { email: b.email } });
    if (!u || !(await compare(b.password, u.password)))
      throw new UnauthorizedException("Email hoặc mật khẩu chưa đúng");
    if (!u.active) throw new ForbiddenException("Tài khoản đã bị khóa");
    return send(
      res,
      await db.$transaction((tx) => issue(tx, u.id, b.remember)),
    );
  }
  @Public()
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === "production" ? 10 : 40,
      ttl: 60000,
    },
  })
  @Post("refresh")
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const d = digest(String(req.cookies.refresh ?? ""));
    const result = await db.$transaction(async (tx) => {
      const old = await tx.refresh_sessions.findUnique({
        where: { digest: d },
      });
      if (!old || old.expires <= new Date()) return null;
      const used = await tx.refresh_sessions.updateMany({
        where: { digest: d, revoked: null },
        data: { revoked: new Date() },
      });
      if (!used.count) {
        await tx.refresh_sessions.updateMany({
          where: { family: old.family, revoked: null },
          data: { revoked: new Date() },
        });
        return null;
      }
      return issue(
        tx,
        old.user_id,
        old.expires.getTime() - old.created.getTime() > 86401000,
        old.family,
      );
    });
    if (!result) throw new UnauthorizedException("Hãy đăng nhập lại");
    return send(res, result);
  }
  @Get("me") me(@Me() user: Actor) {
    return getUser(user.id);
  }
  @Public() @Post("logout") async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await db.refresh_sessions.updateMany({
      where: { digest: digest(String(req.cookies.refresh ?? "")) },
      data: { revoked: new Date() },
    });
    res.clearCookie("access", cookie);
    res.clearCookie("refresh", { ...cookie, path: refreshPath });
    return { ended: true };
  }
  @Post("logout-all") revoke(@Me() u: Actor) {
    return db.refresh_sessions.updateMany({
      where: { user_id: u.id, revoked: null },
      data: { revoked: new Date() },
    });
  }
  @Get("sessions") sessions(@Me() u: Actor) {
    return db.refresh_sessions.findMany({
      where: { user_id: u.id, revoked: null, expires: { gt: new Date() } },
      select: { id: true, created: true, expires: true },
    });
  }
  @Public()
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === "production" ? 10 : 40,
      ttl: 60000,
    },
  })
  @Post("forgot-password")
  async forgot(@Body() body: unknown) {
    const data = z.object({ email }).parse(body);
    if (!process.env.SMTP_URL)
      throw new ServiceUnavailableException("Chưa cấu hình email");
    const user = await db.users.findUnique({ where: data });
    if (user?.active) await mail(user, "reset-password");
    return { requested: true };
  }
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === "production" ? 10 : 40,
      ttl: 60000,
    },
  })
  @Post("send-verification")
  async verifyAgain(@Me() u: Actor) {
    await mail(u, "verify-email");
    return { sent: true };
  }
  @Public()
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === "production" ? 10 : 40,
      ttl: 60000,
    },
  })
  @Post("verify-email")
  verify(@Body() body: unknown) {
    return this.consume(body, "verify-email");
  }
  @Public()
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === "production" ? 10 : 40,
      ttl: 60000,
    },
  })
  @Post("reset-password")
  reset(@Body() body: unknown) {
    return this.consume(body, "reset-password");
  }
  async consume(body: unknown, kind: string) {
    const b = z
      .object({
        token: z.string().length(43),
        password: kind === "verify-email" ? z.undefined() : password,
      })
      .parse(body);
    const pw = b.password ? await bcrypt(b.password, 12) : undefined;
    return db.$transaction(async (tx) => {
      const found = await tx.tokens.findFirst({
        where: { digest: hash(b.token), kind, expires: { gt: new Date() } },
      });
      check(found, "Liên kết không hợp lệ hoặc đã hết hạn");
      const user_id = found.user_id;
      const used = await tx.tokens.deleteMany({
        where: { user_id, kind, digest: found.digest },
      });
      check(used.count, "Liên kết đã dùng");
      await tx.tokens.deleteMany({ where: { user_id, kind } });
      await tx.users.update({
        where: { id: user_id },
        data: pw ? { password: pw } : { verified: true },
      });
      if (pw)
        await tx.refresh_sessions.updateMany({
          where: { user_id, revoked: null },
          data: { revoked: new Date() },
        });
      return { confirmed: true };
    });
  }
}
@Controller("me")
export class ProfileController {
  @Patch() async edit(@Me() u: Actor, @Body() body: unknown) {
    const data = z
      .object({ name: label.optional(), phone: phone.optional() })
      .strict()
      .parse(body);
    await db.users.update({ where: { id: u.id }, data });
    return getUser(u.id);
  }
  @Put("landlord") async apply(@Me() u: Actor, @Body() body: unknown) {
    const { display } = z
      .object({ display: label, consent: z.literal(true) })
      .strict()
      .parse(body);
    return db.$transaction(async (tx) => {
      const existing = await tx.landlord_profiles.findUnique({
        where: { user_id: u.id },
      });
      conflict(existing && existing.state !== "REJECTED", "Bạn đã gửi hồ sơ");
      return tx.landlord_profiles.upsert({
        where: { user_id: u.id },
        create: { user_id: u.id, display },
        update: { state: "PENDING", display },
      });
    });
  }
}
@Module({ controllers: [AuthController, ProfileController] })
export class IdentityModule {}
