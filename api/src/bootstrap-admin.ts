import { hash } from "bcryptjs";
import { z } from "zod";
import { db, hash as digest } from "./base";

async function bootstrap() {
  const email = z
    .email()
    .parse(process.env.BOOTSTRAP_ADMIN_EMAIL)
    .trim()
    .toLowerCase();
  const password = z
    .string()
    .min(16)
    .max(72)
    .refine((v) => Buffer.byteLength(v) <= 72)
    .parse(process.env.BOOTSTRAP_ADMIN_PASSWORD);
  const hashed = await hash(password, 12);
  const auditId = digest(email).slice(0, 8);
  await db.$transaction(
    async (tx) => {
      if (await tx.user_roles.count({ where: { role: "ADMIN" } }))
        throw new Error("Database đã có ADMIN");
      const user = await tx.users.create({
        data: {
          email,
          name: "Quản trị Trọ Ơi",
          password: hashed,
          verified: true,
          onboarded: true,
          user_roles: { create: [{ role: "ADMIN" }] },
        },
      });
      await tx.audit_logs.create({
        data: { target: user.id, action: "BOOTSTRAP_ADMIN" },
      });
    },
    { isolationLevel: "Serializable" },
  );
  console.log("Đã tạo tài khoản quản trị, mã kiểm tra " + auditId);
}
bootstrap()
  .catch(() => {
    console.error(
      "Chưa tạo được ADMIN. Kiểm tra biến môi trường và quyền truy cập.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
