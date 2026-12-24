import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { apiRequireUser } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { findMedia, toMediaItem } from "@/lib/catalog";
import { AppError, handleError } from "@/lib/errors";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const user = await apiRequireUser();
    const history = await getPrisma().watchHistory.findMany({
      where: { userId: user.id, media: { status: "PUBLISHED" } },
      include: { media: true, episode: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    return NextResponse.json({
      history: history.map((item) => ({
        id: item.id,
        mediaId: item.mediaId,
        episodeId: item.episodeId,
        key: item.key,
        position: item.position,
        completed: item.completed,
        updatedAt: item.updatedAt,
        media: toMediaItem(item.media),
        episode: item.episode
          ? {
              id: item.episode.id,
              season: item.episode.season,
              number: item.episode.number,
              title: item.episode.title,
            }
          : null,
      })),
    });
  } catch (error) {
    return handleError(error);
  }
}
const historySchema = z.object({
  mediaId: z.string().min(1),
  episodeId: z.string().min(1).optional().nullable(),
  position: z.number().int().min(0).max(604800),
  completed: z.boolean().optional(),
});
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await apiRequireUser();
    const data = historySchema.parse(await request.json());
    const media = await findMedia(data.mediaId);
    if (media.type === "DRAMA" && !data.episodeId)
      throw new AppError("Pilih episode terlebih dahulu.");
    let episode: { season: number; number: number } | null = null;
    if (data.episodeId) {
      episode = await getPrisma().episode.findFirst({
        where: { id: data.episodeId, mediaId: media.id },
        select: { season: true, number: true },
      });
      if (!episode) throw new AppError("Episode tidak ditemukan.", 404);
    }
    const { checkMediaAccess } = await import("@/lib/media/access");
    const access = await checkMediaAccess(media, episode);
    const position =
      access.previewSeconds && data.position > access.previewSeconds
        ? access.previewSeconds
        : data.position;
    const limited = Boolean(access.previewSeconds && position >= access.previewSeconds);
    const completed = Boolean(data.completed) && !limited;
    const key = data.episodeId ?? "main";
    const item = await getPrisma().watchHistory.upsert({
      where: { userId_mediaId_key: { userId: user.id, mediaId: media.id, key } },
      update: {
        position,
        completed,
        episodeId: data.episodeId ?? null,
      },
      create: {
        userId: user.id,
        mediaId: media.id,
        key,
        episodeId: data.episodeId ?? null,
        position,
        completed,
      },
    });
    return NextResponse.json({ history: item });
  } catch (error) {
    return handleError(error);
  }
}
export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await apiRequireUser();
    await getPrisma().watchHistory.deleteMany({ where: { userId: user.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
