import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { audit, requestIp } from "@/lib/admin/audit";
import { episodeInput } from "@/lib/admin/validation";
import { assetData, assetDuration, assetSource, imageUrl, sourceMime } from "@/lib/admin/media";
import { AppError, handleError } from "@/lib/errors";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: NextRequest, { params }: Context) {
  try {
    await apiRequireAdmin();
    const { id } = await params;
    const episodes = await getPrisma().episode.findMany({
      where: { mediaId: id },
      orderBy: [{ season: "asc" }, { number: "asc" }],
      include: { assets: true },
    });
    return NextResponse.json({ episodes });
  } catch (error) {
    return handleError(error);
  }
}
export async function POST(request: NextRequest, { params }: Context) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const { id } = await params;
    const data = episodeInput.parse(await request.json());
    const db = getPrisma();
    const media = await db.media.findUnique({ where: { id } });
    if (!media || media.type !== "DRAMA") throw new AppError("Drama tidak ditemukan.", 404);
    if (!data.rightsConfirmed)
      throw new AppError("Konfirmasi kepemilikan atau lisensi episode terlebih dahulu.");
    const source = assetSource(data.source, "video");
    const duration = await assetDuration(source, data.duration);
    const episode = await db.$transaction(async (tx) => {
      const episode = await tx.episode.create({
        data: {
          mediaId: id,
          season: data.season,
          number: data.number,
          title: data.title,
          description: data.description ?? null,
          duration: data.duration ?? null,
          thumbnailUrl: imageUrl(data.thumbnailUrl),
        },
      });
      if (source)
        await tx.mediaAsset.create({
          data: await assetData(
            id,
            source,
            sourceMime(data.source, data.mimeType, "video"),
            episode.id,
            duration,
          ),
        });
      await tx.media.update({
        where: { id },
        data: { episodeTotal: await tx.episode.count({ where: { mediaId: id } }) },
      });
      await audit(
        actor,
        "EPISODE_CREATE",
        "EPISODE",
        episode.id,
        { mediaId: id, season: data.season, number: data.number, title: data.title },
        requestIp(request),
        tx,
      );
      return episode;
    });
    return NextResponse.json({ episode }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
