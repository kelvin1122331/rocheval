import { getPrisma } from "@/lib/db";
import { blockedSession, getCurrentUser } from "@/lib/auth/session";
import { hasActiveSubscription } from "@/lib/subscriptions";
import { AppError } from "@/lib/errors";
import { findMedia } from "@/lib/catalog";

export async function getAsset(id: string, episodeId?: string | null) {
  const media = await findMedia(id);
  if (media.type === "DRAMA" && !episodeId)
    throw new AppError("Pilih episode terlebih dahulu.", 400);
  if (episodeId) {
    const episode = await getPrisma().episode.findFirst({
      where: { id: episodeId, mediaId: media.id },
    });
    if (!episode) throw new AppError("Episode tidak ditemukan.", 404);
  }
  const asset = await getPrisma().mediaAsset.findFirst({
    where: { mediaId: media.id, episodeId: episodeId ?? null },
  });
  if (!asset) throw new AppError("Media belum tersedia.", 404);
  return { media, asset };
}

export async function checkMediaAccess(media: { id: string; premium: boolean }) {
  const user = await getCurrentUser();
  if (await blockedSession())
    throw new AppError("Akun Anda diblokir. Hubungi admin untuk bantuan.", 403);
  if (!media.premium) return { allowed: true, reason: null };
  if (!user) throw new AppError("Masuk dan berlangganan untuk mengakses konten premium.", 401);
  if (!(await hasActiveSubscription(user.id)))
    throw new AppError("Konten ini memerlukan langganan premium aktif.", 403);
  return { allowed: true, reason: null };
}
