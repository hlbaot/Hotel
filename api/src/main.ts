import { JobsModule } from "./jobs";
import { AssistantModule } from "./assistant";
import { AdministrationModule } from "./admin";
import { BillingModule } from "./billing";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { EngagementModule } from "./engagement";
import { db, Public, SessionGuard } from "./base";
import {
  ArgumentsHost,
  Catch,
  Controller,
  ExceptionFilter,
  Get,
  HttpException,
  Module,
  ValidationPipe,
} from "@nestjs/common";
import { NestFactory, APP_GUARD } from "@nestjs/core";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import helmet from "helmet";
import cookies from "cookie-parser";
import { IdentityModule } from "./auth";
import { DiscoveryModule } from "./discovery";
import { InventoryModule } from "./market";
declare global {
  interface BigInt {
    toJSON(): string;
  }
}
BigInt.prototype.toJSON = function () {
  return this.toString();
};
@Catch()
export class SafeError implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const requestId = res.getHeader("x-request-id");
    let status = 500,
      message = "Hệ thống đang bận, vui lòng thử lại.";
    if (error instanceof ZodError) {
      status = 422;
      message =
        "Kiểm tra lại thông tin: " +
        error.issues
          .slice(0, 4)
          .map((i) => i.path.join(".") || "biểu mẫu")
          .join(", ");
    } else if (error instanceof HttpException) {
      status = error.getStatus();
      message =
        status === 429
          ? "Quá nhiều thao tác, bạn vui lòng thử lại sau."
          : error.message;
    } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
      status =
        error.code === "P2025"
          ? 404
          : ["P2002", "P2003", "P2034", "P2004"].includes(error.code) ||
              ["23P01", "23505"].includes(String(error.meta?.code))
            ? 409
            : error.code === "P2010" && String(error.meta?.code) === "23514"
              ? 422
              : 500;
      if (status === 409)
        message = "Dữ liệu trùng hoặc khung giờ đã được chọn. Hãy tải lại.";
      if (status === 404) message = "Không tìm thấy dữ liệu";
      if (status === 422) message = "Dữ liệu vượt giới hạn cho phép";
    }
    if (status >= 500)
      console.error(
        JSON.stringify({
          requestId,
          status,
          type: error instanceof Error ? error.name : "error",
          code:
            error instanceof Prisma.PrismaClientKnownRequestError
              ? error.code
              : undefined,
        }),
      );
    if (!res.headersSent)
      res.status(status).json({ status, message, requestId });
    else res.end();
  }
}
@Controller()
class HealthController {
  @Get("health") @Public() async health() {
    await db.$queryRaw`SELECT 1`;
    return {
      ok: true,
      geocoding: !!process.env.GEOCODER_URL,
      routing: !!process.env.ROUTING_URL,
      ai:
        !!process.env.AI_API_KEY &&
        !!process.env.AI_MODEL &&
        !!process.env.AI_PROVIDER,
    };
  }
}
@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 180 }]),
    JobsModule,
    AssistantModule,
    AdministrationModule,
    BillingModule,
    EngagementModule,
    IdentityModule,
    DiscoveryModule,
    InventoryModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
})
export class AppModule {}
export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ["warn", "error", "log"],
    bodyParser: false,
  });
  app.useBodyParser("json", { limit: "128kb" });
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "img-src": ["'self'", "data:"],
          "script-src": ["'self'", "'unsafe-inline'"],
        },
      },
    }),
  );
  app.use(cookies());
  app.enableCors({
    origin: process.env.WEB_URL,
    credentials: true,
    allowedHeaders: ["Content-Type", "X-Trooi", "Idempotency-Key"],
  });
  app.use((req: Request, res: Response, next: () => void) => {
    const requestId = randomUUID(),
      start = Date.now();
    res.setHeader("X-Request-Id", requestId);
    res.setHeader("Cache-Control", "no-store");
    res.once("finish", () =>
      console.log(
        JSON.stringify({
          requestId,
          method: req.method,
          status: res.statusCode,
          ms: Date.now() - start,
        }),
      ),
    );
    next();
  });
  app.enableShutdownHooks();
  app.setGlobalPrefix("api/v1");
  app.useGlobalFilters(new SafeError());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  if (process.env.NODE_ENV !== "production")
    SwaggerModule.setup(
      "docs",
      app,
      SwaggerModule.createDocument(
        app,
        new DocumentBuilder()
          .setTitle("Trọ Ơi")
          .setVersion("1")
          .addCookieAuth("access")
          .build(),
      ),
    );
  return app;
}
if (require.main === module)
  createApp().then(async (app) => {
    await db.$connect();
    await app.listen(
      Number(process.env.PORT ?? 4100),
      process.env.API_HOST ?? "127.0.0.1",
    );
  });
