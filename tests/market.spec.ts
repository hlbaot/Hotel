import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const suffix = randomUUID().slice(0, 8);
const hdr = { "X-Trooi": "1" };
const testPassword = randomUUID();
const password = () => testPassword;
const emails = {
  tenant: `tenant-${suffix}@trooi.test`,
  owner: `owner-${suffix}@trooi.test`,
  otherOwner: `other-owner-${suffix}@trooi.test`,
  admin: `admin-${suffix}@trooi.test`,
};
const schoolName = `Trường kiểm thử ${suffix}`;
const campusName = `Cơ sở kiểm thử ${suffix}`;
let campusId: string;
let publishedRoom: Card;
type Card = {
  id: string;
  title: string;
  slug: string;
  rent: number;
  demo: boolean;
  distance: number;
  amenities: string[];
  room_id: string;
  slots: { id: string; starts: string; ends: string }[];
};
async function post(ctx: BrowserContext, path: string, data?: unknown) {
  const r = await ctx.request.post("/api/v1/" + path, { headers: hdr, data });
  expect(r.ok(), path + ": " + (await r.text())).toBeTruthy();
  return r.json();
}
async function sign(ctx: BrowserContext, email = emails.tenant) {
  return post(ctx, "auth/login", { email, password: password() });
}
test.beforeAll(async ({ browser }) => {
  const requireApi = createRequire(resolve("api/package.json"));
  const { PrismaClient } = requireApi("@prisma/client");
  const { hash } = requireApi("bcryptjs");
  const db = new PrismaClient();
  try {
    const passwordHash = await hash(testPassword, 12);
    for (const [email, role] of [
      [emails.tenant, "TENANT"],
      [emails.owner, "LANDLORD"],
      [emails.otherOwner, "LANDLORD"],
      [emails.admin, "ADMIN"],
    ]) {
      await db.users.create({
        data: {
          email,
          name: `Kiểm thử ${role}`,
          password: passwordHash,
          verified: true,
          onboarded: true,
          user_roles: { create: { role } },
          ...(role === "LANDLORD" && {
            landlord_profiles: {
              create: { state: "VERIFIED", display: "Chủ kiểm thử" },
            },
          }),
        },
      });
    }
  } finally {
    await db.$disconnect();
  }

  const admin = await browser.newContext();
  const owner = await browser.newContext();
  try {
    await sign(admin, emails.admin);
    const school = await post(admin, "admin/universities", {
      name: schoolName,
      aliases: [],
    });
    for (const [name, lat] of [
      [campusName, 10.803],
      [`Cơ sở thứ hai ${suffix}`, 10.84],
    ] as const) {
      const campus = await post(admin, "admin/campuses", {
        university_id: school.id,
        name,
        address: "Địa chỉ kiểm thử",
        source: "https://example.test/campuses",
        verified: true,
        lat,
        lon: 106.714,
      });
      if (name === campusName) campusId = campus.id;
    }

    await sign(owner, emails.owner);
    const property = await post(owner, "landlord/properties", {
      name: `Khu tìm kiếm ${suffix}`,
      address: "Địa chỉ kiểm thử",
      district: "Bình Thạnh",
      city: "TP. Hồ Chí Minh",
      lat: 10.804,
      lon: 106.715,
    });
    const room = await post(owner, "landlord/rooms", {
      property_id: property.id,
      code: "T1",
      kind: "Studio",
      area: 25,
      rent: 2450000,
      deposit: 1000000,
      amenities: ["WC", "AC"],
      fees: { electricity: 3000, water: 17000 },
    });
    const listing = await post(owner, "landlord/listings", {
      room_id: room.id,
      title: `Phòng tìm kiếm ${suffix}`,
      description: "Tin dùng cho luồng tìm kiếm và đặt lịch kiểm thử.",
    });
    const media = await owner.request.post(
      `/api/v1/landlord/listings/${listing.id}/media`,
      {
        headers: hdr,
        multipart: {
          photos: {
            name: "room.jpg",
            mimeType: "image/jpeg",
            buffer: await readFile("frontend/public/images/room-1.jpg"),
          },
        },
      },
    );
    expect(media.ok(), await media.text()).toBeTruthy();
    const pending = await post(
      owner,
      `landlord/listings/${listing.id}/transition`,
      { action: "SUBMIT" },
    );
    const reviewed = await admin.request.patch(
      `/api/v1/admin/listings/${listing.id}`,
      {
        headers: hdr,
        data: {
          action: "PUBLISHED",
          updated: pending.updated,
          reason: "Kiểm tra E2E",
        },
      },
    );
    expect(reviewed.ok(), await reviewed.text()).toBeTruthy();
    const publicResult = await owner.request.get(
      `/api/v1/listings/${listing.slug}`,
    );
    expect(publicResult.ok(), await publicResult.text()).toBeTruthy();
    publishedRoom = await publicResult.json();
  } finally {
    await Promise.all([admin.close(), owner.close()]);
  }
});
async function width(page: Page) {
  const sizes = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    innerWidth,
  ]);
  expect(sizes[0]).toBeLessThanOrEqual(sizes[1] + 1);
}
test("responsive search, sheet, price filter, detail and images", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Tìm phòng trọ vừa ý bạn/ }),
  ).toBeVisible();
  await width(page);
  await page.goto("/search");
  await expect(page.locator(".resultPane .roomCard").first()).toBeVisible();
  await page.getByRole("button", { name: "Bộ lọc", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Bộ lọc tìm phòng" });
  await dialog.getByLabel("Giá thuê đến (đ)").fill("3000000");
  await dialog.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page).toHaveURL(/max=3000000/);
  const link = page.locator(".resultPane .roomCard h3 a").first();
  await link.click();
  await expect(
    page.getByRole("heading", { name: "Chi phí hằng tháng" }),
  ).toBeVisible();
  await width(page);
  await page.getByRole("button", { name: "Mở ảnh toàn màn hình" }).click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await page.getByRole("button", { name: "Thoát ảnh" }).click();
  await expect(
    page.getByRole("button", { name: "Đặt lịch xem" }),
  ).toBeVisible();
});
test("GPS denial and fallback, campus and radius search", async ({
  page,
  context,
}) => {
  await page.goto("/map?location=current");
  const dialog = page.getByRole("dialog", { name: "Tìm quanh một điểm" });
  await expect(dialog).toBeVisible();
  await dialog
    .getByRole("button", { name: "Cho phép truy cập vị trí hiện tại" })
    .click();
  await expect(dialog).toContainText(
    /đã từ chối|chưa hỗ trợ|Chưa xác định|quá thời gian/i,
    { timeout: 13000 },
  );
  await dialog.getByLabel("Vĩ độ").fill("10.803");
  await dialog.getByLabel("Kinh độ").fill("106.714");
  await dialog.getByRole("button", { name: "Dùng điểm này" }).click();
  await expect(dialog).not.toBeVisible();
  const result = (await post(context, "search/nearby", {
    campus: campusId,
    radius: 2000,
    sort: "nearest",
  })) as { items: Card[] };
  expect(result.items.length).toBeGreaterThan(0);
  expect(result.items.every((r) => r.distance <= 2000)).toBe(true);
  await page.goto("/search?campus=" + campusId + "&radius=2000&sort=nearest");
  await expect(page.locator(".roomCard").first()).toBeVisible();
  await width(page);
});
test("GPS allowed only after action", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 10.803,
    longitude: 106.714,
    accuracy: 35,
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Gần tôi", exact: true }).click();
  await expect(page).toHaveURL(/\/map/);
  await expect(
    page.getByRole("button", { name: "Vị trí đã chọn" }),
  ).toBeVisible();
  await expect(page.getByLabel("Bán kính tìm")).toBeVisible();
  expect(page.url()).not.toContain("106.714");
});
test("register, login UI, skip optional onboarding and load discovery", async ({
  page,
  context,
}) => {
  const email =
    "signup-" + suffix + "-" + randomUUID().slice(0, 5) + "@trooi.test";
  await post(context, "auth/register", {
    email,
    password: password(),
    name: "Kiểm thử Trọ Ơi",
    phone: "0901234567",
    terms: true,
  });
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password());
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/onboarding/);
  await expect(
    page.getByRole("heading", { name: /Bạn đang tìm chỗ ở/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  for (let i = 0; i < 5; i++)
    await page.getByRole("button", { name: "Bỏ qua" }).click();
  await page.getByRole("button", { name: "Xem gợi ý" }).click();
  await expect(page).toHaveURL(/discover/);
  await width(page);
});
test("favorite, compare, appointment and TroAI grounded result", async ({
  page,
  context,
}) => {
  const email = "rental-" + randomUUID().slice(0, 9) + "@trooi.test";
  await post(context, "auth/register", {
    email,
    password: password(),
    name: "Khách kiểm thử",
    phone: "0901234567",
    terms: true,
  });
  await sign(context, email);
  const r = publishedRoom;
  const owner = await context.browser()!.newContext();
  try {
    await sign(owner, emails.owner);
    const starts =
      Date.now() + 10 * 86400000 + Math.floor(Math.random() * 10) * 86400000;
    await post(owner, "landlord/rooms/" + r.room_id + "/slots", {
      starts: new Date(starts).toISOString(),
      ends: new Date(starts + 600000).toISOString(),
    });
  } finally {
    await owner.close();
  }
  await page.goto("/rooms/" + r.slug);
  await page
    .locator(".crumbs")
    .getByRole("button", { name: "Lưu phòng " + r.title })
    .click();
  await expect(
    page.locator(".crumbs").getByRole("button", { name: "Bỏ lưu " + r.title }),
  ).toBeVisible();
  await page
    .locator(".crumbs")
    .getByRole("button", { name: "So sánh " + r.title })
    .click();
  await expect(
    page
      .locator(".crumbs")
      .getByRole("button", { name: "Bỏ so sánh " + r.title }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Đặt lịch xem" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio").last().check();
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Xác nhận đặt lịch" }).click();
  await expect(page).toHaveURL(/appointments/);
  await expect(page.getByText(r.title, { exact: false }).first()).toBeVisible();
  await page.goto("/assistant");
  await page
    .getByRole("textbox", { name: "Nhập câu hỏi cho TroAI" })
    .fill(`Tìm phòng gần ${schoolName} dưới 3 triệu có máy lạnh`);
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  await expect(page.getByText(/cơ sở nào của/).first()).toBeVisible();
  const campus = page
    .getByRole("button", { name: new RegExp(campusName) })
    .first();
  await campus.click();
  await page.getByRole("button", { name: "Tiền thuê", exact: true }).click();
  await expect(page.getByText(/Giá thuê tối đa/).first()).toBeVisible();
  await width(page);
});
test("owner creates inventory, media and moderation, foreign owner denied", async ({
  browser,
  page,
  context,
}, info) => {
  await sign(context, emails.owner);
  const k = await post(context, "landlord/properties", {
    name: "Khu E2E " + info.project.name + " " + suffix,
    address: "Địa chỉ thử nghiệm",
    district: "Bình Thạnh",
    city: "TP. Hồ Chí Minh",
    lat: 10.804,
    lon: 106.715,
  });
  const r = await post(context, "landlord/rooms", {
    property_id: k.id,
    code: "T1",
    kind: "Studio",
    area: 25,
    rent: 2450000,
    deposit: 1000000,
    amenities: ["WC", "AC", "PRIVATE"],
    fees: {
      electricity: 3000,
      water: 17000,
      internet: 0,
      parking: 0,
      management: 0,
      other: 0,
    },
  });
  const l = await post(context, "landlord/listings", {
    room_id: r.id,
    title: "Phòng kiểm thử " + suffix,
    description: "Dữ liệu tích hợp trong cơ sở phát triển.",
  });
  const media = await context.request.post(
    "/api/v1/landlord/listings/" + l.id + "/media",
    {
      headers: hdr,
      multipart: {
        photos: {
          name: "room.jpg",
          mimeType: "image/jpeg",
          buffer: await import("node:fs/promises").then((fs) =>
            fs.readFile("frontend/public/images/room-1.jpg"),
          ),
        },
      },
    },
  );
  expect(media.ok(), await media.text()).toBeTruthy();
  await post(context, "landlord/listings/" + l.id + "/transition", {
    action: "SUBMIT",
  });
  const outsider = await browser.newContext();
  const admin = await browser.newContext();
  try {
    await sign(outsider, emails.otherOwner);
    expect(
      (
        await outsider.request.get("/api/v1/landlord/properties/" + k.id)
      ).status(),
    ).toBe(404);
    expect((await outsider.request.get("/api/v1/admin/users")).status()).toBe(
      403,
    );
    await sign(admin, emails.admin);
    const pending = (await (
      await admin.request.get("/api/v1/admin/moderation")
    ).json()) as { id: string; updated: string }[];
    const reviewed = await admin.request.patch(
      "/api/v1/admin/listings/" + l.id,
      {
        headers: hdr,
        data: {
          action: "PUBLISHED",
          updated: pending.find((x) => x.id === l.id)!.updated,
          reason: "Kiểm tra E2E",
        },
      },
    );
    expect(reviewed.ok(), await reviewed.text()).toBeTruthy();
    expect(
      (await context.request.get("/api/v1/listings/" + l.slug)).ok(),
    ).toBeTruthy();
    await page.goto("/landlord/properties/" + k.id);
    await expect(page.getByLabel("Tên khu trọ")).toHaveValue(
      "Khu E2E " + info.project.name + " " + suffix,
    );
    await width(page);
  } finally {
    await post(context, "landlord/listings/" + l.id + "/transition", {
      action: "ARCHIVE",
    });
    await outsider.close();
    await admin.close();
  }
});
test("contract activation, invoices, recorded payment and tenant isolation", async ({
  context,
  browser,
}, info) => {
  const tenant = await browser.newContext(),
    other = await browser.newContext();
  try {
    await sign(context, emails.owner);
    const email = "contract-" + randomUUID().slice(0, 9) + "@trooi.test";
    await post(tenant, "auth/register", {
      email,
      password: password(),
      name: "Khách kiểm thử hợp đồng",
      phone: "0901234567",
      terms: true,
    });
    const t = await sign(tenant, email);
    await sign(other, emails.otherOwner);
    const property = await post(context, "landlord/properties", {
      name: "Hợp đồng kiểm thử " + info.project.name + " " + suffix,
      address: "Địa chỉ thử nghiệm",
      city: "TP. Hồ Chí Minh",
      district: "Bình Thạnh",
      lat: 10.805,
      lon: 106.713,
    });
    const room = await post(context, "landlord/rooms", {
      property_id: property.id,
      code: "CT1",
      kind: "Studio",
      area: 25,
      rent: 2500000,
      deposit: 1000000,
      amenities: ["AC"],
      fees: {},
    });
    // Establish a legitimate interaction on this room using a verified moderation flow.
    const listing = await post(context, "landlord/listings", {
      room_id: room.id,
      title: "Tin kiểm thử hợp đồng " + suffix,
      description: "Dữ liệu kiểm thử phát triển",
    });
    const demoPhoto = await import("node:fs/promises").then((fs) =>
      fs.readFile("frontend/public/images/room-1.jpg"),
    );
    const media = await context.request.post(
      "/api/v1/landlord/listings/" + listing.id + "/media",
      {
        headers: hdr,
        multipart: {
          photos: {
            name: "room.jpg",
            mimeType: "image/jpeg",
            buffer: demoPhoto,
          },
        },
      },
    );
    expect(media.ok(), await media.text()).toBeTruthy();
    const pending = await post(
      context,
      "landlord/listings/" + listing.id + "/transition",
      { action: "SUBMIT" },
    );
    const admin = await browser.newContext();
    try {
      await sign(admin, emails.admin);
      const a = await admin.request.patch(
        "/api/v1/admin/listings/" + listing.id,
        {
          headers: hdr,
          data: {
            action: "PUBLISHED",
            updated: pending.updated,
            reason: "Kiểm thử hợp đồng",
          },
        },
      );
      expect(a.ok(), await a.text()).toBeTruthy();
    } finally {
      await admin.close();
    }
    const conversation = await post(
      tenant,
      "listings/" + listing.id + "/conversations",
      {},
    );
    await post(tenant, "conversations/" + conversation.id + "/messages", {
      body: "Tôi muốn thuê phòng này.",
    });
    expect(
      (
        await other.request.get(
          "/api/v1/conversations/" + conversation.id + "/messages",
        )
      ).status(),
    ).toBe(404);
    const today = new Date(),
      date = (d: Date) => d.toISOString().slice(0, 10);
    const from = date(
        new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)),
      ),
      until = date(new Date(today.getTime() + 365 * 86400000));
    const contract = await post(context, "landlord/contracts", {
      room_id: room.id,
      tenant: t.id,
      rent: 2500000,
      deposit: 1000000,
      fees: 20000,
      starts: from,
      ends: until,
      terms: "Điều khoản thử nghiệm",
    });
    const transition = (who: BrowserContext, status: string) =>
      who.request.patch("/api/v1/contracts/" + contract.id + "/state", {
        headers: hdr,
        data: { status },
      });
    expect((await transition(context, "PENDING_ACCEPTANCE")).ok()).toBeTruthy();
    expect((await transition(other, "ACTIVE")).status()).toBe(404);
    expect((await transition(context, "ACTIVE")).status()).toBe(409);
    const activated = await transition(tenant, "ACTIVE");
    expect(activated.ok(), await activated.text()).toBeTruthy();
    expect(
      (await context.request.get("/api/v1/listings/" + listing.slug)).status(),
    ).toBe(404);
    const invoice = await post(context, "landlord/invoices", {
      contract_id: contract.id,
      period: from,
      due: date(today),
      discount: 10000,
      items: [],
      electricity: { previous: 3, current_value: 13, rate: 3000 },
    });
    expect(String(invoice.total)).toBe("2540000");
    const tenantInvoices = await (
      await tenant.request.get("/api/v1/me/invoices")
    ).json();
    expect(
      tenantInvoices.some((i: { id: string }) => i.id === invoice.id),
    ).toBe(true);
    const payment = await post(
      context,
      "landlord/invoices/" + invoice.id + "/payments",
      { amount: 2540000, reference: randomUUID(), confirmed: true },
    );
    expect(String(payment.amount)).toBe("2540000");
    expect((await transition(context, "TERMINATED")).ok()).toBeTruthy();
    await post(context, "landlord/listings/" + listing.id + "/transition", {
      action: "ARCHIVE",
    });
  } finally {
    await tenant.close();
    await other.close();
  }
});
test("sessions rotate, role injection and CSRF are rejected", async ({
  context,
  browser,
}) => {
  await sign(context);
  const first = (await context.cookies()).find((c) => c.name === "refresh");
  expect(first?.httpOnly).toBe(true);
  await post(context, "auth/refresh");
  const next = (await context.cookies()).find((c) => c.name === "refresh");
  expect(next?.value).not.toBe(first?.value);
  expect(
    (
      await context.request.patch("/api/v1/me", { data: { name: "Khách thử" } })
    ).status(),
  ).toBe(403);
  const extra = await browser.newContext();
  try {
    const included = await extra.request.post("/api/v1/auth/register", {
      headers: hdr,
      data: {
        email: "role-" + randomUUID().slice(0, 9) + "@trooi.test",
        password: password(),
        name: "Role test",
        phone: "0901234567",
        terms: true,
        roles: ["ADMIN"],
      },
    });
    expect(included.status()).toBe(422);
  } finally {
    await extra.close();
  }
  await post(context, "auth/logout");
  expect((await context.request.get("/api/v1/auth/me")).status()).toBe(401);
});
test("authorized CSV import from owner through queue", async ({ context }) => {
  await sign(context, emails.owner);
  const name = "CSV " + randomUUID().slice(0, 8);
  const csv =
    "city,district,property,address,room,title,description,area,rent,deposit,lat,lon\nTP. Hồ Chí Minh,Bình Thạnh," +
    name +
    ",Địa chỉ thử,M1,Phòng nhập thử,Đây là dữ liệu kiểm thử,24,2500000,1000000,10.8,106.71\n";
  const res = await context.request.post("/api/v1/landlord/imports", {
    headers: hdr,
    multipart: {
      authorized: "yes",
      file: {
        name: "rooms.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(csv),
      },
    },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  const job = await res.json();
  await expect
    .poll(
      async () => {
        const statuses = (await (
          await context.request.get("/api/v1/landlord/imports")
        ).json()) as { id: string; status: string }[];
        return statuses.find((x) => x.id === job.id)?.status;
      },
      { timeout: 20000 },
    )
    .toBe("SUCCESS");
  const p = (await (
    await context.request.get("/api/v1/landlord/properties")
  ).json()) as { name: string }[];
  expect(p.some((x) => x.name === name)).toBe(true);
});
