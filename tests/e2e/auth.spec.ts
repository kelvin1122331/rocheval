import { chromium, test, expect, type Route } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { loadEnvFile } from "node:process";

if (existsSync(".env")) loadEnvFile(".env");
const database = process.env.DATABASE_URL;
const db = database
  ? new PrismaClient({ adapter: new PrismaPg({ connectionString: database }) })
  : null;
const account = () => {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return {
    username: `nova_${suffix}`,
    email: `nova_${suffix}@example.com`,
    displayName: "Nova Test",
    password: "password-aman-2026",
  };
};

async function proxy(
  route: Route,
  options: {
    host?: string;
    dropCookie?: boolean;
    dropAuthorization?: boolean;
    dropPreviewToken?: boolean;
    onResponse?: (headers: Record<string, string>) => void;
  } = {},
) {
  const incoming = route.request();
  const url = new URL(incoming.url());
  const headers = await incoming.allHeaders();
  delete headers.connection;
  delete headers["transfer-encoding"];
  if (options.dropAuthorization) delete headers.authorization;
  headers["accept-encoding"] = "identity";
  if (options.host) {
    headers.host = options.host;
    headers["x-forwarded-host"] = options.host;
    headers["x-forwarded-proto"] = "https";
    headers["x-forwarded-for"] = "198.18.0.98";
  }
  const body = incoming.postDataBuffer();
  if (body) headers["content-length"] = String(body.length);
  const response = await new Promise<{
    status: number;
    headers: Record<string, string>;
    body: Buffer;
  }>((resolve, reject) => {
    const upstream = httpRequest(
      {
        hostname: "127.0.0.1",
        port: 3000,
        path: `${url.pathname}${url.search}`,
        method: incoming.method(),
        headers,
      },
      (result) => {
        const chunks: Buffer[] = [];
        result.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
        result.on("end", () => {
          const responseHeaders: Record<string, string> = {};
          for (const [key, value] of Object.entries(result.headers)) {
            if (
              value === undefined ||
              key === "connection" ||
              key === "transfer-encoding" ||
              (options.dropCookie && key === "set-cookie")
            )
              continue;
            responseHeaders[key] = Array.isArray(value) ? value.join("\n") : value;
          }
          let body = Buffer.concat(chunks);
          if (
            options.dropPreviewToken &&
            responseHeaders["content-type"]?.includes("application/json")
          ) {
            const data = JSON.parse(body.toString());
            delete data.previewToken;
            body = Buffer.from(JSON.stringify(data));
            responseHeaders["content-length"] = String(body.length);
          }
          resolve({ status: result.statusCode ?? 500, headers: responseHeaders, body });
        });
      },
    );
    upstream.on("error", reject);
    if (body) upstream.write(body);
    upstream.end();
  });
  options.onResponse?.(response.headers);
  await route.fulfill(response);
}

test.describe("integrasi akun PostgreSQL", () => {
  test.skip(
    !process.env.TEST_DATABASE || !database,
    "Set TEST_DATABASE=true dan DATABASE_URL untuk tes integrasi.",
  );

  test("registrasi, login, profil, logout, dan proteksi admin", async ({ request }) => {
    const data = account();
    const register = await request.post("/api/auth/register", { data });
    expect(register.status()).toBe(201);
    const registered = await register.json();
    expect(registered.user.username).toBe(data.username);
    expect(registered.user.passwordHash).toBeUndefined();
    expect((await request.get("/api/auth/me")).ok()).toBe(true);
    expect((await request.get("/api/admin/status")).status()).toBe(403);
    await db?.user.update({ where: { id: registered.user.id }, data: { role: "ADMIN" } });
    expect((await request.get("/api/admin/status")).status()).toBe(200);
    await db?.user.update({ where: { id: registered.user.id }, data: { role: "USER" } });
    const profile = await request.patch("/api/profile", { data: { displayName: "Nama Baru" } });
    expect(profile.status()).toBe(200);
    expect((await profile.json()).user.displayName).toBe("Nama Baru");
    expect((await request.post("/api/auth/logout")).ok()).toBe(true);
    expect((await request.get("/api/admin/status")).status()).toBe(401);
    const login = await request.post("/api/auth/login", {
      data: { identifier: data.username, password: data.password },
    });
    expect(login.status()).toBe(200);
    expect((await login.json()).user.displayName).toBe("Nama Baru");
    const duplicate = await request.post("/api/auth/register", {
      data: { ...account(), username: data.username.toUpperCase() },
    });
    expect(duplicate.status()).toBe(409);
    await db?.user.delete({ where: { id: registered.user.id } });
  });

  test("origin proxy berantai diterima, origin asing tetap ditolak", async ({ request }) => {
    const origin = "https://3000-proxy-test.e2b.app";
    const data = { identifier: "invalid", password: "invalid" };
    const proxied = await request.post("/api/auth/login", {
      data,
      headers: {
        "x-forwarded-host": "3000-proxy-test.e2b.app, internal:3000",
        "x-forwarded-proto": "https, http",
        "x-forwarded-for": "198.18.0.99",
        origin,
        "sec-fetch-site": "same-origin",
      },
    });
    expect(proxied.status()).toBe(401);
    expect((await proxied.json()).error).toContain("password salah");
    const crossSite = await request.post("/api/auth/login", {
      data,
      headers: { origin, "sec-fetch-site": "cross-site" },
    });
    expect(crossSite.status()).toBe(403);
    const untrusted = await request.post("/api/auth/login", {
      data,
      headers: { origin: "https://untrusted.example" },
    });
    expect(untrusted.status()).toBe(403);
  });

  test("login admin tetap aktif di iframe preview saat cookie pihak ketiga dibatasi", async ({
    request,
  }) => {
    test.skip(process.env.E2B_SANDBOX !== "true", "Khusus preview Arena.");
    const data = account();
    const register = await request.post("/api/auth/register", {
      data,
      headers: { "x-forwarded-for": "198.18.0.98" },
    });
    expect(register.status()).toBe(201);
    const user = (await register.json()).user;
    await db?.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
    const browser = await chromium.launch({
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
      args: [
        // Playwright disables this feature by default; restore normal browser cookie policy.
        "--disable-features=",
        "--enable-features=ThirdPartyStoragePartitioning,TrackingProtection3pcd",
        "--test-third-party-cookie-phaseout",
      ],
    });
    try {
      const context = await browser.newContext();
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.setCookieControls", {
        enableThirdPartyCookieRestriction: true,
        disableThirdPartyCookieMetadata: false,
        disableThirdPartyCookieHeuristics: false,
      });
      await page.route("https://arena.test/**", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: '<body style="margin:0"><iframe style="width:100vw;height:100vh;border:0" src="https://preview.test/masuk"></iframe></body>',
        }),
      );
      let cookie: string | undefined;
      await page.route("https://preview.test/**", (route) =>
        proxy(route, {
          host: "preview.test",
          onResponse: (headers) => {
            if (route.request().url().endsWith("/api/auth/login")) cookie = headers["set-cookie"];
          },
        }),
      );
      await page.goto("https://arena.test/");
      const frame = page.frameLocator("iframe");
      await frame.getByLabel("Email atau username").fill(data.username);
      await frame.getByLabel("Password", { exact: true }).fill(data.password);
      const login = page.waitForResponse((response) => response.url().endsWith("/api/auth/login"));
      await frame.getByRole("button", { name: "Masuk", exact: true }).click();
      const response = await login;
      expect(response.status()).toBe(200);
      expect(cookie).toMatch(/SameSite=none/i);
      expect(cookie).toMatch(/; Secure/i);
      expect(cookie).toMatch(/; Partitioned/i);
      await frame.getByRole("heading", { name: "Dashboard.", exact: true }).waitFor();
      const child = page.frames().find((entry) => entry.url().startsWith("https://preview.test"));
      expect(child).toBeTruthy();
      const current = await child?.evaluate(async () => {
        const response = await fetch("/api/auth/me");
        return response.json();
      });
      expect(current.user.id).toBe(user.id);
      const status = await child?.evaluate(async () => {
        const response = await fetch("/api/admin/status");
        return response.status;
      });
      expect(status).toBe(200);
      await frame.getByRole("button", { name: "Logout", exact: true }).click();
      await frame.getByRole("heading", { name: "Masuk ke NOVA STREAM.", exact: true }).waitFor();
      const afterLogout = await child?.evaluate(async () => {
        const response = await fetch("/api/auth/me");
        return response.json();
      });
      expect(afterLogout.user).toBeNull();
    } finally {
      await browser.close();
      await db?.auditLog.deleteMany({ where: { actorId: user.id } });
      await db?.user.delete({ where: { id: user.id } });
    }
  });

  test("login memberi petunjuk jika browser menolak cookie sesi", async ({ request, page }) => {
    const data = account();
    const register = await request.post("/api/auth/register", {
      data,
      headers: { "x-forwarded-for": "198.18.0.97" },
    });
    expect(register.status()).toBe(201);
    const user = (await register.json()).user;
    try {
      await page.route("http://127.0.0.1:3001/**", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: '<body style="margin:0"><iframe style="width:100vw;height:100vh;border:0" src="http://localhost:3000/masuk"></iframe></body>',
        }),
      );
      await page.route("**/api/auth/login", (route) =>
        proxy(route, { dropCookie: true, dropPreviewToken: true }),
      );
      await page.goto("http://127.0.0.1:3001/");
      const frame = page.frameLocator("iframe");
      await frame.getByLabel("Email atau username").fill(data.username);
      await frame.getByLabel("Password", { exact: true }).fill(data.password);
      await frame.getByRole("button", { name: "Masuk", exact: true }).click();
      await expect(frame.locator(".form-error")).toContainText("Sesi tidak tersimpan");
      await expect(
        frame.getByRole("link", { name: "Buka halaman masuk di tab baru" }),
      ).toHaveAttribute("target", "_blank");
    } finally {
      await db?.user.delete({ where: { id: user.id } });
    }
  });

  test("admin bisa login, ganti password, refresh, dan logout tanpa cookie atau Authorization", async ({
    request,
    page,
  }) => {
    test.skip(process.env.E2B_SANDBOX !== "true", "Khusus preview Arena.");
    const data = account();
    const register = await request.post("/api/auth/register", {
      data,
      headers: { "x-forwarded-for": "198.18.0.96" },
    });
    expect(register.status()).toBe(201);
    const user = (await register.json()).user;
    await db?.user.update({
      where: { id: user.id },
      data: { role: "ADMIN", mustChangePassword: true },
    });
    try {
      await page.route("http://127.0.0.1:3001/**", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: '<body style="margin:0"><iframe style="width:100vw;height:100vh;border:0" src="http://localhost:3000/masuk"></iframe></body>',
        }),
      );
      await page.route("**/api/**", (route) =>
        proxy(route, { dropCookie: true, dropAuthorization: true }),
      );
      await page.goto("http://127.0.0.1:3001/");
      const frame = page.frameLocator("iframe");
      await frame.getByLabel("Email atau username").fill(data.username);
      await frame.getByLabel("Password", { exact: true }).fill(data.password);
      await frame.getByRole("button", { name: "Masuk", exact: true }).click();
      await expect(
        frame.getByRole("heading", { name: "Ganti password sebelum melanjutkan" }),
      ).toBeVisible();
      const child = page.frames().find((entry) => entry.url().startsWith("http://localhost:3000"));
      expect(child).toBeTruthy();
      const oldToken = await child?.evaluate(() => sessionStorage.getItem("nova_preview_session"));
      expect(oldToken).toBeTruthy();
      expect(
        (await page.context().cookies("http://localhost:3000")).some(
          (cookie) => cookie.name === "nova_session",
        ),
      ).toBe(false);
      await frame.getByLabel("Password saat ini").fill(data.password);
      await frame.getByLabel("Password baru", { exact: true }).fill("baru-aman-2026");
      await frame.getByLabel("Konfirmasi password baru").fill("baru-aman-2026");
      await frame.getByRole("button", { name: "Ganti password", exact: true }).click();
      await expect(frame.getByRole("heading", { name: "Dashboard.", exact: true })).toBeVisible();
      const newToken = await child?.evaluate(() => sessionStorage.getItem("nova_preview_session"));
      expect(newToken).toBeTruthy();
      expect(newToken).not.toBe(oldToken);
      await child?.goto("http://localhost:3000/admin");
      await expect(frame.getByRole("heading", { name: "Dashboard.", exact: true })).toBeVisible();
      const status = await child?.evaluate(
        async () =>
          (
            await fetch("/api/admin/status", {
              headers: {
                "X-Nova-Preview-Session": sessionStorage.getItem("nova_preview_session") ?? "",
              },
            })
          ).status,
      );
      expect(status).toBe(200);
      await frame.getByRole("button", { name: "Logout", exact: true }).click();
      await expect(
        frame.getByRole("heading", { name: "Masuk ke NOVA STREAM.", exact: true }),
      ).toBeVisible();
      expect(
        await child?.evaluate(() => sessionStorage.getItem("nova_preview_session")),
      ).toBeNull();
    } finally {
      await db?.auditLog.deleteMany({ where: { actorId: user.id } });
      await db?.user.delete({ where: { id: user.id } });
    }
  });

  test("reset password satu kali pakai dan origin check", async ({ request }) => {
    const data = account();
    const register = await request.post("/api/auth/register", { data });
    expect(register.status()).toBe(201);
    const user = (await register.json()).user;
    const token = randomBytes(32).toString("hex");
    const tokenHash = process.env.SESSION_SECRET
      ? createHmac("sha256", process.env.SESSION_SECRET).update(token).digest("hex")
      : createHash("sha256").update(token).digest("hex");
    await db?.passwordReset.create({
      data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 30 * 60 * 1000) },
    });
    const reset = await request.post("/api/auth/reset-password", {
      data: { token, password: "password-baru-2026" },
    });
    expect(reset.status()).toBe(200);
    expect(
      (
        await request.post("/api/auth/reset-password", {
          data: { token, password: "password-lain-2026" },
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await request.post("/api/auth/login", {
          data: { identifier: data.username, password: "password-baru-2026" },
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await request.post("/api/auth/login", {
          data: { identifier: data.username, password: data.password },
          headers: { origin: "https://untrusted.example" },
        })
      ).status(),
    ).toBe(403);
    await db?.user.delete({ where: { id: user.id } });
  });
});
