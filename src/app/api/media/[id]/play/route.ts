import { NextRequest, NextResponse } from "next/server";
import { getAsset, checkMediaAccess } from "@/lib/media/access";
import { getPrisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { handleError } from "@/lib/errors";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const episode = request.nextUrl.searchParams.get("episode");
    const { media, asset, episode: selected } = await getAsset(id, episode);
    const access = await checkMediaAccess(media, selected);
    await getPrisma().media.update({
      where: { id: media.id },
      data: { popularity: { increment: 1 }, trending: { increment: 1 } },
    });
    const user = await getCurrentUser();
    const history = user
      ? await getPrisma().watchHistory.findUnique({
          where: {
            userId_mediaId_key: { userId: user.id, mediaId: media.id, key: episode ?? "main" },
          },
        })
      : null;
    const url = `/api/media/${encodeURIComponent(media.id)}/stream${episode ? `?episode=${encodeURIComponent(episode)}` : ""}`;
    return NextResponse.json(
      {
        url,
        mimeType: asset.mimeType,
        duration: asset.duration,
        demo: asset.isDemo,
        position: history && !history.completed ? history.position : 0,
        access: {
          full: access.full,
          previewSeconds: access.previewSeconds,
          freeEpisodes: access.freeEpisodes,
        },
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return handleError(error);
  }
}
