import { getPrisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { catalog, type MediaItem } from "@/data/catalog";
import type { Media, Episode } from "@prisma/client";

export function formatDuration(seconds?: number | null) {
  if (!seconds) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h ? `${h}j ${m}m` : `${m}m`;
}
export function toMediaItem(media: Media): MediaItem {
  const original = catalog.find((item) => item.id === media.id || item.slug === media.slug);
  const demoArtist =
    original &&
    ["dusk", "focus", "golden"].includes(original.id) &&
    ["NOVA Collective", "NOVA Sounds"].includes(media.artist ?? "")
      ? original.artist
      : media.artist;
  const demoDescription =
    original?.id === "dusk" && media.description.includes("NOVA Collective")
      ? media.description.replaceAll("NOVA Collective", original.artist ?? "")
      : media.description;
  return {
    id: media.id,
    slug: media.slug,
    title: media.title,
    type: media.type,
    year: media.year,
    rating: media.rating ?? 0,
    genres: media.genres,
    cast: media.cast,
    description: demoDescription,
    poster: media.posterUrl ?? "/images/hero-time.jpg",
    backdrop: media.backdropUrl ?? undefined,
    episodes: media.episodeTotal ?? undefined,
    duration:
      media.type === "MUSIC" && media.duration
        ? `${Math.floor(media.duration / 60)}:${String(media.duration % 60).padStart(2, "0")}`
        : formatDuration(media.duration),
    ageRating: media.ageRating ?? "SU",
    premium: media.premium,
    badge: original?.badge,
    accent: original?.accent,
    subtitle: demoArtist ?? original?.subtitle,
    artist: demoArtist ?? undefined,
    album: media.album ?? undefined,
    releaseDate: media.releaseDate?.toISOString(),
    popularity: media.popularity,
    trending: media.trending,
    featured: media.featured,
  };
}
export async function listCatalog(
  options: { type?: string; query?: string; genre?: string; sort?: string; limit?: number } = {},
) {
  const { type, query, genre, sort, limit } = options;
  const where = {
    status: "PUBLISHED" as const,
    ...(type && ["DRAMA", "MOVIE", "MUSIC"].includes(type)
      ? { type: type as "DRAMA" | "MOVIE" | "MUSIC" }
      : {}),
    ...(genre ? { genres: { has: genre } } : {}),
  };
  const orderBy =
    sort === "terbaru"
      ? [{ releaseDate: "desc" as const }, { year: "desc" as const }]
      : sort === "populer"
        ? [{ popularity: "desc" as const }, { rating: "desc" as const }]
        : sort === "trending"
          ? [{ trending: "desc" as const }, { popularity: "desc" as const }]
          : sort === "rating"
            ? [{ rating: "desc" as const }]
            : [{ featured: "desc" as const }, { popularity: "desc" as const }];
  const data = await getPrisma().media.findMany({ where, orderBy });
  const items = data
    .map(toMediaItem)
    .filter(
      (item) =>
        !query ||
        `${item.title} ${item.artist ?? ""} ${item.album ?? ""} ${item.genres.join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
  return limit ? items.slice(0, limit) : items;
}
export async function findMedia(id: string) {
  const media = await getPrisma().media.findFirst({
    where: { OR: [{ id }, { slug: id }], status: "PUBLISHED" },
  });
  if (!media) throw new AppError("Judul tidak ditemukan.", 404);
  return media;
}
export function episodeItem(episode: Episode) {
  return {
    id: episode.id,
    season: episode.season,
    number: episode.number,
    title: episode.title,
    duration: episode.duration,
    thumbnailUrl: episode.thumbnailUrl,
    description: episode.description,
  };
}
