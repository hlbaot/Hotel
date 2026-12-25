import { defineConfig, devices } from "@playwright/test";
import { loadEnvFile } from "node:process";
try {
  loadEnvFile(".env");
} catch {}
if (
  !process.env.DATABASE_URL?.match(
    /^postgresql:\/\/[^/]+@(localhost|127\.0\.0\.1):55439\/trooi_test(\?|$)/,
  )
) {
  throw new Error("Chạy Playwright với ứng dụng đang kết nối trooi_test.");
}
export default defineConfig({
  testDir: "tests",
  timeout: 70000,
  expect: { timeout: 15000 },
  workers: 1,
  use: {
    baseURL: process.env.WEB_URL ?? "http://localhost:3000",
    channel: process.env.PW_CHANNEL || undefined,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
  ],
});
