import { test, expect, type APIRequestContext } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import bcrypt from "bcryptjs";

if (existsSync(".env")) loadEnvFile(".env");
const database = process.env.DATABASE_URL;
const db = database
  ? new PrismaClient({ adapter: new PrismaPg({ connectionString: database }) })
  : null;
const id = () => `${Date.now()}${Math.floor(Math.random() * 10000)}`;
const headers = () => ({
  "x-forwarded-for": `198.18.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}`,
});
async function account(
  request: APIRequestContext,
  role: "USER" | "ADMIN" = "USER",
  forced = false,
) {
  const suffix = id();
  const data = {
    username: `qa3_${suffix}`,
    email: `qa3_${suffix}@example.com`,
    displayName: "QA Admin",
    password: "qa-password-2026",
  };
  const response = await request.post("/api/auth/register", { data, headers: headers() });
  expect(response.status()).toBe(201);
  const user = (await response.json()).user as { id: string; username: string };
  if (role === "ADMIN" || forced)
    await db?.user.update({ where: { id: user.id }, data: { role, mustChangePassword: forced } });
  return { ...data, id: user.id };
}
async function cleanup(ids: string[]) {
  if (!db) return;
  await db.auditLog.deleteMany({ where: { actorId: { in: ids } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
}

test.describe("admin stage 3", () => {
  test.skip(
    !process.env.TEST_DATABASE || !database,
    "Set TEST_DATABASE=true dan DATABASE_URL untuk tes integrasi.",
  );
  test("seed admin aman, guard server, reserved username dan forced password", async ({
    request,
    playwright,
  }) => {
    const seeded = await db?.user.findUnique({ where: { username: "admin00" } });
    expect(seeded?.role).toBe("ADMIN");
    expect(seeded?.passwordHash).toMatch(/^\$2[aby]\$/);
    if (seeded?.mustChangePassword)
      expect(await bcrypt.compare(seeded.username, seeded.passwordHash)).toBe(true);
    else expect(seeded?.passwordChangedAt).toBeTruthy();
    const guest = await playwright.request.newContext({ baseURL: "http://localhost:3000" });
    const user = await account(request);
    const forced = await account(guest, "ADMIN", true);
    try {
      expect((await request.get("/api/admin/status")).status()).toBe(403);
      expect((await request.get("/api/admin/users")).status()).toBe(403);
      expect((await request.patch("/api/admin/plans", { data: { prices: [] } })).status()).toBe(
        403,
      );
      expect((await guest.get("/api/admin/status")).status()).toBe(403);
      expect((await guest.get("/api/admin/settings")).status()).toBe(200);
      expect(
        (
          await guest.post("/api/admin/password", {
            data: {
              currentPassword: forced.password,
              newPassword: "baru-aman-2026",
              confirmPassword: "baru-aman-2026",
            },
            headers: headers(),
          })
        ).status(),
      ).toBe(200);
      expect((await guest.get("/api/admin/status")).status()).toBe(200);
      expect((await db?.user.findUnique({ where: { id: forced.id } }))?.mustChangePassword).toBe(
        false,
      );
      const reserved = await request.post("/api/auth/register", {
        data: {
          username: "admin00",
          email: `reserved${id()}@example.com`,
          displayName: "Reserved",
          password: "password-aman",
        },
        headers: headers(),
      });
      expect(reserved.status()).toBe(400);
      const escalation = await request.post("/api/auth/register", {
        data: {
          username: `normal_${id()}`,
          email: `normal${id()}@example.com`,
          displayName: "Normal",
          password: "password-aman",
          role: "ADMIN",
        },
        headers: headers(),
      });
      expect(escalation.status()).toBe(400);
      expect(
        (
          await guest.patch(`/api/admin/users/${user.id}`, {
            data: { blocked: true, reason: "QA blokir" },
          })
        ).status(),
      ).toBe(200);
      expect((await request.get("/api/favorites")).status()).toBe(403);
      expect((await request.get("/api/media/desert/play")).status()).toBe(403);
      const denied = await request.post("/api/auth/login", {
        data: { identifier: user.username, password: user.password },
        headers: headers(),
      });
      expect(denied.status()).toBe(403);
      expect((await denied.json()).error).toContain("diblokir");
      expect(
        (
          await guest.patch(`/api/admin/users/${user.username}`, { data: { blocked: false } })
        ).status(),
      ).toBe(200);
      expect(
        (
          await request.post("/api/auth/login", {
            data: { identifier: user.username, password: user.password },
            headers: headers(),
          })
        ).status(),
      ).toBe(200);
      expect(
        await db?.auditLog.count({
          where: {
            actorId: forced.id,
            action: { in: ["USER_BLOCK", "USER_UNBLOCK", "ADMIN_PASSWORD_CHANGE"] },
          },
        }),
      ).toBe(3);
    } finally {
      await cleanup([user.id, forced.id]);
      await guest.dispose();
    }
  });
  test("grant custom, extend, revoke, audit dan harga paket", async ({ request, playwright }) => {
    const admin = await playwright.request.newContext({ baseURL: "http://localhost:3000" });
    const user = await account(request);
    const actor = await account(admin, "ADMIN");
    const original = await db?.plan.findUnique({ where: { slug: "3-hari" } });
    try {
      const start = new Date(Date.now() - 60000).toISOString();
      const end = new Date(Date.now() + 2 * 86400000).toISOString();
      const grant = await admin.post("/api/admin/subscriptions", {
        data: {
          username: user.username,
          custom: true,
          startsAt: start,
          endsAt: end,
          note: "QA custom",
        },
      });
      expect(grant.status()).toBe(201);
      const sub = (await grant.json()).subscription;
      expect(sub.custom).toBe(true);
      expect(sub.grantedByUsername).toBe(actor.username);
      expect((await (await request.get("/api/subscriptions")).json()).active).toBe(true);
      const extended = await admin.patch(`/api/admin/subscriptions/${sub.id}`, {
        data: { action: "extend", days: 2 },
      });
      expect(extended.status()).toBe(200);
      expect(
        new Date((await extended.json()).subscription.endsAt).getTime() - new Date(end).getTime(),
      ).toBe(2 * 86400000);
      expect(
        (
          await admin.patch(`/api/admin/subscriptions/${sub.id}`, {
            data: { action: "revoke", note: "QA revoke" },
          })
        ).status(),
      ).toBe(200);
      expect((await (await request.get("/api/subscriptions")).json()).active).toBe(false);
      expect(
        await db?.auditLog.count({
          where: {
            actorId: actor.id,
            action: { in: ["SUBSCRIPTION_CUSTOM", "SUBSCRIPTION_EXTEND", "SUBSCRIPTION_REVOKE"] },
          },
        }),
      ).toBe(3);
      const price = await admin.patch("/api/admin/plans", {
        data: { prices: [{ slug: "3-hari", price: original!.price + 1 }] },
      });
      expect(price.status()).toBe(200);
      expect((await (await request.get("/api/plans")).json()).plans[0].price).toBe(
        original!.price + 1,
      );
      expect(
        (
          await admin.patch("/api/admin/plans", {
            data: { prices: [{ slug: "3-hari", price: original!.price }] },
          })
        ).status(),
      ).toBe(200);
    } finally {
      if (original)
        await db?.plan.update({ where: { slug: original.slug }, data: { price: original.price } });
      await cleanup([user.id, actor.id]);
      await admin.dispose();
    }
  });
  test("CRUD media, episode, upload, publikasi dan audit", async ({ request, playwright }) => {
    const admin = await playwright.request.newContext({ baseURL: "http://localhost:3000" });
    const actor = await account(admin, "ADMIN");
    const created: string[] = [];
    try {
      const invalid = await admin.post("/api/admin/upload", {
        multipart: {
          kind: "images",
          file: { name: "bad.png", mimeType: "image/png", buffer: Buffer.from("invalid") },
        },
      });
      expect(invalid.status()).toBe(415);
      const image = await admin.post("/api/admin/upload", {
        multipart: {
          kind: "images",
          file: {
            name: "test.png",
            mimeType: "image/png",
            buffer: Buffer.from(
              "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j3ioAAAAASUVORK5CYII=",
              "base64",
            ),
          },
        },
      });
      expect(image.status()).toBe(201);
      const uploaded = (await image.json()).url;
      expect((await request.get(uploaded)).status()).toBe(200);
      const base = {
        title: `QA3 Drama ${id()}`,
        description: "Konten pengujian admin yang memiliki deskripsi lengkap.",
        genres: ["Romansa"],
        cast: ["Pemeran QA"],
        year: 2026,
        status: "PUBLISHED",
        premium: false,
        posterUrl: uploaded,
        rightsConfirmed: true,
      };
      const video = await admin.post(
        "/api/admin/upload?kind=video&name=clip.mp4&type=video%2Fmp4",
        {
          data: readFileSync("media/demo/drama.mp4"),
          headers: { "content-type": "application/octet-stream" },
        },
      );
      expect(video.status()).toBe(201);
      const clip = (await video.json()) as { url: string; duration: number | null };
      expect(clip.duration).toBe(12);
      const probed = await admin.post("/api/admin/media", {
        data: {
          ...base,
          title: `QA3 Movie probe ${id()}`,
          type: "MOVIE",
          duration: null,
          source: clip.url,
          mimeType: "video/mp4",
        },
      });
      expect(probed.status()).toBe(201);
      const probedMedia = (await probed.json()).media as { id: string };
      created.push(probedMedia.id);
      const probedDetail = await (await admin.get(`/api/admin/media/${probedMedia.id}`)).json();
      expect(probedDetail.media.duration).toBe(12);
      expect(probedDetail.media.assets[0]).toMatchObject({ duration: 12, mimeType: "video/mp4" });
      const drama = await admin.post("/api/admin/media", { data: { ...base, type: "DRAMA" } });
      expect(drama.status()).toBe(201);
      const d = (await drama.json()).media;
      created.push(d.id);
      expect(
        (
          await (
            await request.get(`/api/catalog?type=DRAMA&q=${encodeURIComponent(base.title)}`)
          ).json()
        ).items[0],
      ).toMatchObject({ title: base.title, cast: ["Pemeran QA"] });
      expect(
        (
          await admin.patch(`/api/admin/media/${d.id}`, {
            data: { ...base, title: `${base.title} edit`, type: "DRAMA" },
          })
        ).status(),
      ).toBe(200);
      const episode = await admin.post(`/api/admin/media/${d.id}/episodes`, {
        data: {
          season: 2,
          number: 3,
          title: "QA episode",
          duration: 120,
          thumbnailUrl: uploaded,
          source: "demo/drama.mp4",
          rightsConfirmed: true,
        },
      });
      expect(episode.status()).toBe(201);
      const e = (await episode.json()).episode;
      expect((await (await request.get(`/api/media/${d.id}`)).json()).episodes[0]).toMatchObject({
        season: 2,
        number: 3,
        thumbnailUrl: uploaded,
      });
      expect(
        (
          await admin.patch(`/api/admin/media/${d.id}/episodes/${e.id}`, {
            data: {
              season: 2,
              number: 4,
              title: "QA episode edit",
              duration: 130,
              thumbnailUrl: uploaded,
              source: "demo/drama.mp4",
              rightsConfirmed: true,
            },
          })
        ).status(),
      ).toBe(200);
      expect((await admin.delete(`/api/admin/media/${d.id}/episodes/${e.id}`)).status()).toBe(200);
      for (const type of ["MOVIE", "MUSIC"] as const) {
        const title = `QA3 ${type} ${id()}`;
        const result = await admin.post("/api/admin/media", {
          data: {
            ...base,
            title,
            type,
            artist: type === "MUSIC" ? "QA Artist" : null,
            album: type === "MUSIC" ? "QA Album" : null,
            duration: 18,
            source: type === "MUSIC" ? "demo/dusk.mp3" : "demo/film.mp4",
          },
        });
        expect(result.status()).toBe(201);
        const media = (await result.json()).media;
        created.push(media.id);
        expect((await request.get(`/api/media/${media.id}/play`)).status()).toBe(200);
        expect(
          (
            await admin.patch(`/api/admin/media/${media.id}`, {
              data: {
                ...base,
                title: `${title} edit`,
                type,
                artist: type === "MUSIC" ? "QA Artist" : null,
                album: type === "MUSIC" ? "QA Album" : null,
                duration: 19,
                source: type === "MUSIC" ? "demo/dusk.mp3" : "demo/film.mp4",
              },
            })
          ).status(),
        ).toBe(200);
      }
      expect(
        await db?.auditLog.count({
          where: {
            actorId: actor.id,
            action: {
              in: [
                "CONTENT_CREATE",
                "CONTENT_UPDATE",
                "EPISODE_CREATE",
                "EPISODE_UPDATE",
                "EPISODE_DELETE",
                "MEDIA_UPLOAD",
              ],
            },
          },
        }),
      ).toBe(12);
    } finally {
      if (db) await db.media.deleteMany({ where: { id: { in: created } } });
      await cleanup([actor.id]);
      await admin.dispose();
    }
  });
  test("pengaturan akun admin menyediakan pintasan kelola dan tambah konten", async ({ page }) => {
    const actor = await account(page.request, "ADMIN");
    const ids = [actor.id];
    try {
      await page.goto("/profil");
      await expect(
        page.getByRole("heading", { name: "Pengaturan admin", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Tambah drama China", exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("link", { name: "Tambah film", exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: "Tambah musik", exact: true })).toBeVisible();
      await page.getByRole("link", { name: "Tambah drama China", exact: true }).click();
      await expect(page.getByRole("dialog", { name: "Tambah konten" })).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Tambah drama China", exact: true }),
      ).toBeVisible();
      await expect(page).toHaveURL(/\/admin\?tab=drama$/);
      await page.getByRole("button", { name: "Tutup", exact: true }).click();

      await page.goto("/admin?tab=settings");
      await expect(
        page.getByRole("heading", { name: "Manajemen konten", exact: true }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Tambah film", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Tambah film", exact: true })).toBeVisible();
      await expect(page.getByLabel("Durasi (detik)")).toBeVisible();
      await page.getByRole("button", { name: "Tutup", exact: true }).click();

      await page.goto("/admin?tab=settings");
      await page.getByRole("link", { name: "Tambah musik", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Tambah musik", exact: true })).toBeVisible();
      await expect(page.getByLabel("Artis", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Tutup", exact: true }).click();

      await page.goto("/admin?tab=settings");
      await page.getByRole("link", { name: "Kelola drama China", exact: true }).click();
      await expect(
        page.getByRole("heading", { name: "Manajemen Drama China.", exact: true }),
      ).toBeVisible();

      const normal = await account(page.request, "USER");
      ids.push(normal.id);
      await page.goto("/profil");
      await expect(page.getByRole("heading", { name: "Profil akun.", exact: true })).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Pengaturan admin", exact: true }),
      ).toHaveCount(0);
    } finally {
      await cleanup(ids);
    }
  });

  test("UI admin responsif, navigasi, password wajib dan pengaturan", async ({ page }) => {
    const actor = await account(page.request, "ADMIN", true);
    try {
      await page.goto("/profil");
      await expect(
        page.getByRole("link", { name: "Ganti password admin", exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("link", { name: "Tambah film", exact: true })).toHaveCount(0);
      await page.getByRole("link", { name: "Ganti password admin", exact: true }).click();
      await expect(
        page.getByRole("heading", { name: "Ganti password sebelum melanjutkan" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Manajemen konten", exact: true }),
      ).toHaveCount(0);
      await page.getByLabel("Password saat ini").fill(actor.password);
      await page.getByLabel("Password baru", { exact: true }).fill("baru-aman-2026");
      await page.getByLabel("Konfirmasi password baru").fill("baru-aman-2026");
      await page.getByRole("button", { name: "Ganti password", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Dashboard." })).toBeVisible();
      for (const [name, heading] of [
        ["Manajemen Pengguna", "Manajemen Pengguna."],
        ["Manajemen Langganan", "Manajemen Langganan."],
        ["Manajemen Drama China", "Manajemen Drama China."],
        ["Manajemen Film", "Manajemen Film."],
        ["Manajemen Musik", "Manajemen Musik."],
        ["Manajemen Komentar", "Manajemen Komentar."],
        ["Riwayat Aktivitas", "Riwayat Aktivitas."],
        ["Pengaturan", "Pengaturan."],
      ]) {
        await page.getByRole("button", { name, exact: true }).click();
        await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
      }
      await expect(
        page.getByRole("heading", { name: "Manajemen konten", exact: true }),
      ).toBeVisible();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("button", { name: "Buka navigasi admin" }).click();
      await expect(page.getByRole("button", { name: "Dashboard", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Dashboard", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Dashboard." })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    } finally {
      await cleanup([actor.id]);
    }
  });
});
