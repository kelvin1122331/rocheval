import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { plans } from "../src/config/plans";
import { catalog } from "../src/data/catalog";

if (existsSync(".env")) loadEnvFile(".env");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL wajib diisi sebelum seed.");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  for (const plan of plans) {
    const data = {
      name: plan.name,
      price: plan.price,
      currency: plan.currency,
      interval: plan.interval,
      features: plan.features,
      durationDays: plan.durationDays,
      lifetime: plan.lifetime,
      sortOrder: plan.sortOrder,
      active: true,
    };
    await db.plan.upsert({
      where: { slug: plan.slug },
      update: {
        name: plan.name,
        currency: plan.currency,
        interval: plan.interval,
        features: plan.features,
        durationDays: plan.durationDays,
        lifetime: plan.lifetime,
        sortOrder: plan.sortOrder,
        active: true,
      },
      create: { slug: plan.slug, ...data },
    });
  }
  await db.plan.updateMany({
    where: { slug: { notIn: plans.map((plan) => plan.slug) } },
    data: { active: false },
  });
  const album: Record<string, string> = {
    dusk: "After the Dusk",
    jazz: "Midnight Sessions",
    focus: "Quiet Spaces",
    golden: "Golden Hour",
  };
  const musicFiles: Record<string, string> = {
    dusk: "dusk",
    jazz: "jazz",
    focus: "focus",
    golden: "golden",
  };
  const catalogSeeded = await db.appSetting.findUnique({ where: { key: "catalogSeeded" } });
  const resetDemo = process.env.SEED_DEMO_RESET === "true";
  if (!catalogSeeded || resetDemo)
    for (const [index, item] of catalog.entries()) {
      const duration =
        item.type === "MUSIC"
          ? 18
          : item.type === "MOVIE"
            ? item.id === "night"
              ? 6480
              : 6720
            : 2700;
      const data = {
        slug: item.slug,
        title: item.title,
        description: item.description,
        type: item.type,
        status: "PUBLISHED" as const,
        year: item.year,
        rating: item.rating,
        genres: item.genres,
        posterUrl: item.poster,
        backdropUrl: item.backdrop ?? null,
        ageRating: item.ageRating,
        premium: Boolean(item.premium),
        duration,
        episodeTotal: item.episodes ?? null,
        artist: item.type === "MUSIC" ? item.subtitle : null,
        album: item.type === "MUSIC" ? album[item.id] : null,
        releaseDate: new Date(
          `${item.year}-${String(12 - index).padStart(2, "0")}-01T12:00:00.000Z`,
        ),
        popularity: 1200 - index * 73,
        trending: ((index * 7 + 11) % 23) * 13,
        featured: ["time", "night", "dusk"].includes(item.id),
      };
      await db.media.upsert({
        where: { id: item.id },
        update: {},
        create: { id: item.id, ...data, rightsConfirmed: true },
      });
      if (item.type === "DRAMA") {
        for (let number = 1; number <= (item.episodes ?? 0); number++) {
          const season = Math.floor((number - 1) / 18) + 1;
          const inSeason = ((number - 1) % 18) + 1;
          const episodeId = `${item.id}-s${season}-e${inSeason}`;
          const episode = { title: `Episode ${inSeason}`, duration: 2700 };
          await db.episode.upsert({
            where: { id: episodeId },
            update: {},
            create: { id: episodeId, mediaId: item.id, season, number: inSeason, ...episode },
          });
          const asset = {
            provider: "local",
            objectKey: "demo/drama.mp4",
            mimeType: "video/mp4",
            duration: 12,
            isDemo: true,
          };
          await db.mediaAsset.upsert({
            where: { id: `${episodeId}-asset` },
            update: {},
            create: { id: `${episodeId}-asset`, mediaId: item.id, episodeId, ...asset },
          });
        }
      } else {
        const asset =
          item.type === "MOVIE"
            ? {
                provider: "local",
                objectKey: "demo/film.mp4",
                mimeType: "video/mp4",
                duration: 75,
                isDemo: true,
              }
            : {
                provider: "local",
                objectKey: `demo/${musicFiles[item.id]}.mp3`,
                mimeType: "audio/mpeg",
                duration: 18,
                isDemo: true,
              };
        await db.mediaAsset.upsert({
          where: { id: `${item.id}-asset` },
          update: { duration: asset.duration },
          create: { id: `${item.id}-asset`, mediaId: item.id, ...asset },
        });
      }
    }
  if (!catalogSeeded) await db.appSetting.create({ data: { key: "catalogSeeded", value: "true" } });
  const username = (process.env.ADMIN_USERNAME ?? "admin00").toLowerCase();
  const email = (process.env.ADMIN_EMAIL ?? `${username}@nova.local`).toLowerCase();
  const existing = await db.user.findFirst({ where: { OR: [{ username }, { email }] } });
  if (
    existing &&
    (existing.username !== username || existing.email !== email || existing.role !== "ADMIN")
  )
    throw new Error(
      "Username/email admin sudah dipakai akun lain; periksa ADMIN_USERNAME/ADMIN_EMAIL.",
    );
  if (!existing) {
    if (process.env.NODE_ENV === "production" && !process.env.ADMIN_PASSWORD)
      throw new Error("ADMIN_PASSWORD wajib untuk seed admin pertama di produksi.");
    const password = process.env.ADMIN_PASSWORD ?? (username === "admin00" ? username : undefined);
    if (!password || password.length < 7 || Buffer.byteLength(password, "utf8") > 72)
      throw new Error("ADMIN_PASSWORD harus 7–72 byte (minimal 12 karakter di produksi).");
    if (process.env.NODE_ENV === "production" && password.length < 12)
      throw new Error("ADMIN_PASSWORD produksi minimal 12 karakter.");
    await db.user.create({
      data: {
        username,
        email,
        displayName: "Admin",
        role: "ADMIN",
        passwordHash: await bcrypt.hash(password, 12),
        mustChangePassword: true,
      },
    });
    console.log(`Admin dibuat: @${username}. Wajib ganti password saat login pertama.`);
  } else {
    console.log(`Admin @${username} sudah ada; password dan perubahan data dipertahankan.`);
  }
  console.log("Seed selesai: katalog, episode, media demo, paket langganan, dan admin.");
}
main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
