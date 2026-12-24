import { getPrisma } from "@/lib/db";
import { blockedSession, getCurrentUser } from "@/lib/auth/session";
import { hasActiveSubscription } from "@/lib/subscriptions";
import { AppError } from "@/lib/errors";
import { findMedia } from "@/lib/catalog";
import { ACCESS_RULES } from "@/config/access";

export async function getAsset(id: string, episodeId?: string | null) {
  const media = await findMedia(id);
  if (media.type === "DRAMA" && !episodeId)
    throw new AppError("Pilih episode terlebih dahulu.", 400);
  let episode: { id: string; season: number; number: number } | null = null;
  if (episodeId) {
    episode = await getPrisma().episode.findFirst({
      where: { id: episodeId, mediaId: media.id },
      select: { id: true, season: true, number: true },
    });
    if (!episode) throw new AppError("Episode tidak ditemukan.", 404);
  }
  const asset = await getPrisma().mediaAsset.findFirst({
    where: { mediaId: media.id, episodeId: episodeId ?? null },
  });
  if (!asset) throw new AppError("Media belum tersedia.", 404);
  return { media, asset, episode };
}

export type MediaAccess = {
  full: boolean;
  previewSeconds: number | null;
  freeEpisodes: number | null;
};

export async function resolveMediaAccess(
  media: { id: string; type: "DRAMA" | "MOVIE" | "MUSIC" },
  episode?: { season: number; number: number } | null,
): Promise<MediaAccess> {
  const user = await getCurrentUser();
  if (await blockedSession())
    throw new AppError("Akun Anda diblokir. Hubungi admin untuk bantuan.", 403);
  const subscribed = user ? await hasActiveSubscription(user.id) : false;
  const freeEpisodes = media.type === "DRAMA" ? ACCESS_RULES.freeDramaEpisodes : null;
  if (subscribed || media.type === "MUSIC")
    return { full: true, previewSeconds: null, freeEpisodes };
  if (media.type === "MOVIE")
    return {
      full: false,
      previewSeconds: ACCESS_RULES.freeMovieSeconds,
      freeEpisodes: null,
    };
  if (!episode) throw new AppError("Pilih episode terlebih dahulu.", 400);
  const preceding = await getPrisma().episode.count({
    where: {
      mediaId: media.id,
      OR: [
        { season: { lt: episode.season } },
        { season: episode.season, number: { lt: episode.number } },
      ],
    },
  });
  if (preceding < ACCESS_RULES.freeDramaEpisodes)
    return { full: false, previewSeconds: null, freeEpisodes };
  if (!user) throw new AppError("Masuk dan berlangganan untuk membuka episode ini.", 401);
  throw new AppError(
    `Episode ${ACCESS_RULES.freeDramaEpisodes + 1} dan seterusnya memerlukan langganan aktif.`,
    403,
  );
}

export async function checkMediaAccess(
  media: { id: string; type: "DRAMA" | "MOVIE" | "MUSIC" },
  episode?: { season: number; number: number } | null,
) {
  return resolveMediaAccess(media, episode);
}
