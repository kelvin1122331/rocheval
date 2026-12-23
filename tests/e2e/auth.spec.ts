import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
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

  test("login admin tetap aktif di iframe preview sandbox", async ({ request, page }) => {
    test.skip(process.env.E2B_SANDBOX !== "true", "Khusus preview Arena.");
    const data = account();
    const register = await request.post("/api/auth/register", { data });
    expect(register.status()).toBe(201);
    const user = (await register.json()).user;
    await db?.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
    try {
      await page.setExtraHTTPHeaders({ "x-forwarded-for": "198.18.0.98" });
      await page.route("http://127.0.0.1:3001/**", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: '<iframe src="http://localhost:3000/masuk"></iframe>',
        }),
      );
      await page.goto("http://127.0.0.1:3001/");
      const frame = page.frameLocator("iframe");
      await frame.getByLabel("Email atau username").fill(data.username);
      await frame.getByLabel("Password", { exact: true }).fill(data.password);
      const login = page.waitForResponse((response) => response.url().endsWith("/api/auth/login"));
      await frame.getByRole("button", { name: "Masuk", exact: true }).click();
      const response = await login;
      expect(response.status()).toBe(200);
      expect(await response.headerValue("set-cookie")).toMatch(/SameSite=none/i);
      expect(await response.headerValue("set-cookie")).toMatch(/; Secure/i);
      await frame.getByRole("heading", { name: "Dashboard.", exact: true }).waitFor();
      const child = page.frames().find((entry) => entry.url().startsWith("http://localhost:3000"));
      expect(child).toBeTruthy();
      const current = await child?.evaluate(async () => {
        const response = await fetch("/api/auth/me");
        return response.json();
      });
      expect(current.user.id).toBe(user.id);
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
