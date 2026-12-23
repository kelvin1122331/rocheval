import { NextResponse } from "next/server";
import { findMedia, toMediaItem, episodeItem } from "@/lib/catalog";
import { getPrisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { hasActiveSubscription } from "@/lib/subscriptions";
import { handleError } from "@/lib/errors";

export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const media = await findMedia(id);
    const user = await getCurrentUser();
    const [episodes, likes, liked, favorite, assets] = await Promise.all([
      getPrisma().episode.findMany({
        where: { mediaId: media.id },
        orderBy: [{ season: "asc" }, { number: "asc" }],
      }),
      getPrisma().like.count({ where: { mediaId: media.id } }),
      user
        ? getPrisma().like.findUnique({
            where: { userId_mediaId: { userId: user.id, mediaId: media.id } },
          })
        : null,
      user
        ? getPrisma().favorite.findUnique({
            where: { userId_mediaId: { userId: user.id, mediaId: media.id } },
          })
        : null,
      getPrisma().mediaAsset.findMany({
        where: { mediaId: media.id },
        select: { id: true, episodeId: true, duration: true, isDemo: true, mimeType: true },
      }),
    ]);
    const access = !media.premium || Boolean(user && (await hasActiveSubscription(user.id)));
    return NextResponse.json({
      item: toMediaItem(media),
      episodes: episodes.map(episodeItem),
      likes,
      liked: Boolean(liked),
      favorite: Boolean(favorite),
      access,
      assets,
    });
  } catch (error) {
    return handleError(error);
  }
}
