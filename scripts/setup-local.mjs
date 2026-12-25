import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const path = new URL("../.env", import.meta.url);
const example = readFileSync(
  new URL("../.env.example", import.meta.url),
  "utf8",
);
const secret = () => randomBytes(32).toString("hex");
const pg = secret();
const values = {
  PG_PASSWORD: pg,
  JWT_SECRET: secret(),
  REFRESH_SECRET: secret(),
  STORAGE_SECRET: secret(),
};
const env = example
  .replace("REPLACE_ME", pg)
  .replace(/^([A-Z_]+)=$/gm, (line, key) =>
    Object.hasOwn(values, key) ? key + "=" + values[key] : line,
  );
try {
  writeFileSync(path, env, { flag: "wx", mode: 0o600 });
  console.log("Đã tạo .env cho dịch vụ phát triển cục bộ.");
} catch (e) {
  if (e.code === "EEXIST") console.log(".env hiện có được giữ nguyên.");
  else throw e;
}
