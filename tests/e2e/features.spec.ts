import { test, expect } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

if (existsSync(".env")) loadEnvFile(".env");
const database = process.env.DATABASE_URL;
const db = database
  ? new PrismaClient({ adapter: new PrismaPg({ connectionString: database }) })
  : null;
const account = () => {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
  return {
    username: `stage2_${suffix}`,
    email: `stage2_${suffix}@example.com`,
    displayName: "Stage Two",
    password: "password-aman-2026",
  };
};
async function register(request: APIRequestContext) {
  const data = account();
  const response = await request.post("/api/auth/register", {
    data,
    headers: {
      "x-forwarded-for": `198.18.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}`,
    },
  });
  expect(response.status()).toBe(201);
  return (await response.json()).user as { id: string; username: string };
}

test.describe("fitur pengguna PostgreSQL", () => {
  test.skip(
    !process.env.TEST_DATABASE || !database,
    "Set TEST_DATABASE=true dan DATABASE_URL untuk tes integrasi.",
  );

  test("katalog database, pencarian, episode, dan aturan akses baru", async ({ request }) => {
    const list = await request.get("/api/catalog");
    expect(list.status()).toBe(200);
    expect((await list.json()).items.length).toBeGreaterThanOrEqual(12);
    const search = await request.get("/api/catalog?q=Jazz&type=MUSIC");
    expect((await search.json()).items.map((item: { id: string }) => item.id)).toEqual(["jazz"]);
    const genre = await request.get("/api/catalog?type=DRAMA&genre=Romansa&sort=terbaru");
    expect(
      (await genre.json()).items.every((item: { genres: string[] }) =>
        item.genres.includes("Romansa"),
      ),
    ).toBe(true);
    const detail = await request.get("/api/media/palace");
    expect(detail.status()).toBe(200);
    const data = await detail.json();
    expect(data.episodes[0]).toMatchObject({ season: 1, number: 1 });
    expect(data.episodes.at(-1)).toMatchObject({ season: 3, number: 4 });
    expect(data.access).toMatchObject({ full: false, freeEpisodes: 3 });
    expect(data.access.lockedEpisodeIds).toHaveLength(data.episodes.length - 3);
    expect(data.access.lockedEpisodeIds).not.toContain("palace-s1-e1");
    const movie = await request.get("/api/media/desert/play");
    expect(movie.status()).toBe(200);
    const movieData = await movie.json();
    expect(movieData.url).toContain("/api/media/desert/stream");
    expect(movieData.access).toMatchObject({ full: false, previewSeconds: 60 });
    const range = await request.get("/api/media/desert/stream", {
      headers: { Range: "bytes=0-99" },
    });
    expect(range.status()).toBe(206);
    expect(range.headers()["content-range"]).toMatch(/^bytes 0-99\//);
    expect((await range.body()).length).toBe(100);
    const free = await request.get("/api/media/time/play?episode=time-s1-e1");
    expect(free.status()).toBe(200);
    expect((await free.json()).access).toMatchObject({
      full: false,
      previewSeconds: null,
      freeEpisodes: 3,
    });
    expect((await request.get("/api/media/time/play?episode=time-s1-e4")).status()).toBe(401);
    expect((await request.get("/api/media/time/stream?episode=time-s1-e4")).status()).toBe(401);
    const music = await request.get("/api/media/dusk/play");
    expect(music.status()).toBe(200);
    expect((await music.json()).access).toMatchObject({ full: true, previewSeconds: null });
    expect((await request.get("/media/demo/drama.mp4")).status()).toBe(404);
    expect((await request.get("/api/favorites")).status()).toBe(401);
    expect((await request.get("/api/history")).status()).toBe(401);
    expect((await request.post("/api/media/desert/likes")).status()).toBe(401);
    expect(
      (await request.post("/api/media/desert/comments", { data: { body: "test" } })).status(),
    ).toBe(401);
  });

  test("like, komentar, favorit, dan riwayat tersimpan serta terisolasi", async ({
    request,
    playwright,
  }) => {
    const a = await register(request);
    const other = await playwright.request.newContext({ baseURL: "http://localhost:3000" });
    const b = await register(other);
    try {
      const base = (await (await request.get("/api/media/desert/likes")).json()).count;
      let response = await request.post("/api/media/desert/likes");
      expect(await response.json()).toEqual({ liked: true, count: base + 1 });
      response = await request.post("/api/media/desert/likes");
      expect(await response.json()).toEqual({ liked: false, count: base });
      await request.post("/api/media/desert/likes");
      expect(await db?.like.count({ where: { userId: a.id, mediaId: "desert" } })).toBe(1);
      expect((await (await other.get("/api/media/desert/likes")).json()).liked).toBe(false);
      expect(
        (await request.post("/api/media/desert/comments", { data: { body: "   " } })).status(),
      ).toBe(400);
      const comment = await request.post("/api/media/desert/comments", {
        data: { body: "Komentar permanen untuk pengujian." },
      });
      expect(comment.status()).toBe(201);
      const commentId = (await comment.json()).comment.id;
      expect((await other.delete(`/api/comments/${commentId}`)).status()).toBe(403);
      expect((await db?.comment.findUnique({ where: { id: commentId } }))?.status).toBe("VISIBLE");
      expect((await other.get("/api/admin/comments")).status()).toBe(403);
      await db?.user.update({ where: { id: b.id }, data: { role: "ADMIN" } });
      expect(
        (
          await other.patch(`/api/admin/comments/${commentId}`, { data: { status: "HIDDEN" } })
        ).status(),
      ).toBe(200);
      expect((await db?.comment.findUnique({ where: { id: commentId } }))?.moderatedBy).toBe(b.id);
      expect(
        (await (await request.get("/api/media/desert/comments")).json()).comments.some(
          (item: { id: string }) => item.id === commentId,
        ),
      ).toBe(false);
      expect(
        (
          await other.patch(`/api/admin/comments/${commentId}`, { data: { status: "VISIBLE" } })
        ).status(),
      ).toBe(200);
      expect((await other.delete(`/api/comments/${commentId}`)).status()).toBe(403);
      expect((await request.delete(`/api/comments/${commentId}`)).status()).toBe(200);
      expect((await db?.comment.findUnique({ where: { id: commentId } }))?.status).toBe("DELETED");
      expect(
        (await (await request.get("/api/media/desert/comments")).json()).comments.some(
          (item: { id: string }) => item.id === commentId,
        ),
      ).toBe(false);
      expect((await request.post("/api/favorites", { data: { mediaId: "desert" } })).status()).toBe(
        200,
      );
      expect(
        (await (await request.get("/api/favorites")).json()).favorites.map(
          (item: { id: string }) => item.id,
        ),
      ).toEqual(["desert"]);
      expect((await (await other.get("/api/favorites")).json()).favorites).toEqual([]);
      expect(await db?.favorite.count({ where: { userId: a.id, mediaId: "desert" } })).toBe(1);
      await request.post("/api/favorites", { data: { mediaId: "desert" } });
      expect(await db?.favorite.count({ where: { userId: a.id, mediaId: "desert" } })).toBe(0);
      expect(
        (await request.post("/api/history", { data: { mediaId: "desert", position: 5 } })).status(),
      ).toBe(200);
      expect((await (await request.get("/api/media/desert/play")).json()).position).toBe(5);
      expect((await (await other.get("/api/history")).json()).history).toEqual([]);
      expect(
        (
          await db?.watchHistory.findUnique({
            where: { userId_mediaId_key: { userId: a.id, mediaId: "desert", key: "main" } },
          })
        )?.position,
      ).toBe(5);
      await request.post("/api/history", {
        data: { mediaId: "palace", episodeId: "palace-s1-e1", position: 7 },
      });
      await request.post("/api/history", {
        data: { mediaId: "palace", episodeId: "palace-s1-e2", position: 3 },
      });
      await request.post("/api/history", { data: { mediaId: "dusk", position: 4 } });
      expect((await (await request.get("/api/media/dusk/play")).json()).position).toBe(4);
      expect(
        (
          await db?.watchHistory.findUnique({
            where: { userId_mediaId_key: { userId: a.id, mediaId: "dusk", key: "main" } },
          })
        )?.position,
      ).toBe(4);
      expect((await (await request.get("/api/history")).json()).history).toHaveLength(4);
      expect(await db?.watchHistory.count({ where: { userId: a.id } })).toBe(4);
      await request.delete("/api/history");
      expect(await db?.watchHistory.count({ where: { userId: a.id } })).toBe(0);
    } finally {
      await db?.user.deleteMany({ where: { id: { in: [a.id, b.id] } } });
      await other.dispose();
    }
  });

  test("demo tidak mengaktifkan, admin grant, stacking, permanen dan expiry", async ({
    request,
    playwright,
  }) => {
    const user = await register(request);
    const admin = await playwright.request.newContext({ baseURL: "http://localhost:3000" });
    const adminUser = await register(admin);
    await db?.user.update({ where: { id: adminUser.id }, data: { role: "ADMIN" } });
    try {
      const plans = (await (await request.get("/api/plans")).json()).plans;
      expect(plans.map((item: { price: number }) => item.price)).toEqual([
        6000, 32000, 80000, 1800000, 5000000,
      ]);
      const demo = await request.post("/api/payments", { data: { planSlug: "3-hari" } });
      expect(demo.status()).toBe(201);
      const transaction = (await demo.json()).transaction;
      expect(transaction).toMatchObject({ status: "DEMO", demo: true, amount: 6000 });
      expect(
        (await db?.paymentTransaction.findUnique({ where: { id: transaction.id } }))?.status,
      ).toBe("DEMO");
      expect((await (await request.get("/api/subscriptions")).json()).active).toBe(false);
      expect(
        (
          await request.post("/api/payments/webhook", {
            data: { reference: transaction.id, status: "PAID", amount: 6000, currency: "IDR" },
          })
        ).status(),
      ).toBe(503);
      expect((await request.get("/api/media/time/play?episode=time-s1-e4")).status()).toBe(403);
      expect((await request.get("/api/media/time/stream?episode=time-s1-e4")).status()).toBe(403);
      expect(
        (
          await request.post("/api/admin/subscriptions", {
            data: { username: user.username, planSlug: "3-hari" },
          })
        ).status(),
      ).toBe(403);
      const first = await admin.post("/api/admin/subscriptions", {
        data: { username: user.username, planSlug: "3-hari" },
      });
      expect(first.status()).toBe(201);
      const one = (await first.json()).subscription;
      expect(one.source).toBe("ADMIN");
      expect(new Date(one.endsAt).getTime() - new Date(one.startsAt).getTime()).toBe(
        3 * 86_400_000,
      );
      expect((await request.get("/api/media/time/play?episode=time-s1-e4")).status()).toBe(200);
      expect((await request.get("/api/media/time/stream?episode=time-s1-e4")).status()).toBe(200);
      const grantedMovie = await request.get("/api/media/desert/play");
      expect((await grantedMovie.json()).access).toMatchObject({
        full: true,
        previewSeconds: null,
      });
      const second = await admin.post("/api/admin/subscriptions", {
        data: { username: user.username, planSlug: "1-minggu" },
      });
      expect(second.status()).toBe(201);
      const two = (await second.json()).subscription;
      expect(two.startsAt).toBe(one.endsAt);
      expect(new Date(two.endsAt).getTime() - new Date(two.startsAt).getTime()).toBe(
        7 * 86_400_000,
      );
      expect((await (await request.get("/api/subscriptions")).json()).scheduled).toHaveLength(1);
      await db?.subscription.update({
        where: { id: one.id },
        data: { endsAt: new Date(Date.now() - 1000) },
      });
      await db?.subscription.update({
        where: { id: two.id },
        data: {
          startsAt: new Date(Date.now() + 60_000),
          endsAt: new Date(Date.now() + 8 * 86_400_000),
        },
      });
      expect((await (await request.get("/api/subscriptions")).json()).active).toBe(false);
      expect((await db?.subscription.findUnique({ where: { id: one.id } }))?.status).toBe(
        "EXPIRED",
      );
      expect((await request.get("/api/media/time/play?episode=time-s1-e4")).status()).toBe(403);
      const expiredMovie = await request.get("/api/media/desert/play");
      expect((await expiredMovie.json()).access).toMatchObject({
        full: false,
        previewSeconds: 60,
      });
      const lifetime = await admin.post("/api/admin/subscriptions", {
        data: { username: user.username, planSlug: "permanen" },
      });
      expect(lifetime.status()).toBe(201);
      const permanent = (await lifetime.json()).subscription;
      expect(permanent.endsAt).toBeNull();
      expect((await (await request.get("/api/subscriptions")).json()).lifetime).toBe(true);
      expect((await request.get("/api/media/time/play?episode=time-s1-e4")).status()).toBe(200);
      expect(
        (await request.post("/api/payments", { data: { planSlug: "1-bulan" } })).status(),
      ).toBe(409);
    } finally {
      await db?.user.deleteMany({ where: { id: { in: [user.id, adminUser.id] } } });
      await admin.dispose();
    }
  });

  test("UI favorit, komentar, video dan pemutar global musik", async ({ page }) => {
    const user = await register(page.request);
    try {
      await page.goto("/judul/jejak-di-pasir");
      await page.getByRole("button", { name: "Favorit", exact: true }).click();
      await expect(page.getByRole("button", { name: "Tersimpan", exact: true })).toBeVisible();
      await page.getByRole("link", { name: "Favorit", exact: true }).click();
      await expect(
        page.getByRole("link", { name: "Lihat Jejak di Pasir", exact: true }),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByRole("link", { name: "Lihat Jejak di Pasir", exact: true }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Lihat Jejak di Pasir", exact: true }).click();
      await page.getByRole("textbox", { name: "Tulis komentar" }).fill("Komentar dari UI.");
      await page.getByRole("button", { name: "Kirim komentar" }).click();
      await expect(page.getByText("Komentar dari UI.")).toBeVisible();
      await page.getByRole("button", { name: /Suka/ }).click();
      await expect(page.getByRole("button", { name: /Disukai/ })).toBeVisible();
      await page.getByRole("button", { name: "Tonton pratinjau" }).click();
      const video = page.locator("video");
      await expect(video).toBeVisible();
      await video.evaluate((element) => (element as HTMLVideoElement).play());
      await expect
        .poll(() => video.evaluate((element) => (element as HTMLVideoElement).currentTime))
        .toBeGreaterThan(0);
      await page.goto("/musik");
      await page.getByRole("link", { name: "Lihat After the Dusk", exact: true }).click();
      await page.getByRole("button", { name: "Dengarkan musik" }).click();
      await expect(page.getByRole("complementary", { name: "Pemutar musik global" })).toBeVisible();
      await expect
        .poll(() =>
          page.locator("audio").evaluate((element) => (element as HTMLAudioElement).readyState),
        )
        .toBeGreaterThan(0);
      await expect(page.getByRole("button", { name: "Jeda musik" })).toBeVisible();
      await page.getByRole("button", { name: "Lagu berikutnya" }).click();
      await expect(page.getByText("Midnight Jazz", { exact: true }).last()).toBeVisible();
      await page.getByRole("button", { name: "Lagu sebelumnya" }).click();
      await expect(page.getByText("After the Dusk", { exact: true }).last()).toBeVisible();
      await page.getByRole("slider", { name: "Volume musik" }).focus();
      await page.getByRole("slider", { name: "Volume musik" }).press("Home");
      await expect
        .poll(() =>
          page.locator("audio").evaluate((element) => (element as HTMLAudioElement).volume),
        )
        .toBe(0);
      await page.getByRole("slider", { name: "Volume musik" }).press("End");
      await expect
        .poll(() =>
          page.locator("audio").evaluate((element) => (element as HTMLAudioElement).volume),
        )
        .toBe(1);
      await page.getByRole("button", { name: "Tutup pemutar musik" }).click();
      await expect(page.getByRole("complementary", { name: "Pemutar musik global" })).toHaveCount(
        0,
      );
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/musik");
      await page.getByRole("link", { name: "Lihat Midnight Jazz", exact: true }).click();
      await page.getByRole("button", { name: "Dengarkan musik" }).click();
      await expect(page.getByRole("complementary", { name: "Pemutar musik global" })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await expect(page.getByRole("button", { name: "Tutup pemutar musik" })).toBeVisible();
      await page.getByRole("button", { name: "Tutup pemutar musik" }).click();
    } finally {
      await db?.user.delete({ where: { id: user.id } });
    }
  });

  test("pratinjau film berhenti setelah batas waktu dan menawarkan langganan", async ({ page }) => {
    await page.route("**/api/media/desert/play", async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      body.access.previewSeconds = 1;
      await route.fulfill({ response, json: body });
    });
    await page.goto("/judul/jejak-di-pasir");
    await page.getByRole("button", { name: "Tonton pratinjau" }).click();
    const video = page.locator("video");
    await video.evaluate((element) => (element as HTMLVideoElement).play());
    await expect(page.getByRole("dialog", { name: "Pratinjau selesai" })).toBeVisible();
    await expect(
      page.getByText("Berlangganan untuk menonton film ini sampai selesai", { exact: false }),
    ).toBeVisible();
  });

  test("episode drama setelah tiga episode pertama terkunci", async ({ page }) => {
    await page.goto("/judul/di-balik-gerbang-waktu");
    await page.getByRole("button", { name: /Episode 4/ }).click();
    await expect(page.getByRole("dialog", { name: "Buka semua episode" })).toBeVisible();
    await expect(page.getByText(/Episode 4 dan seterusnya terkunci/)).toBeVisible();
  });
});
