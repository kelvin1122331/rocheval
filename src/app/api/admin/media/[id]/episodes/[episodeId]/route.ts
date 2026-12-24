import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { audit, requestIp } from "@/lib/admin/audit";
import { episodeInput } from "@/lib/admin/validation";
import { assetData, assetDuration, assetSource, imageUrl, sourceMime } from "@/lib/admin/media";
import { AppError, handleError } from "@/lib/errors";

type Context = { params: Promise<{ id: string; episodeId: string }> };
export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const { id, episodeId } = await params;
    const data = episodeInput.parse(await request.json());
    const db = getPrisma();
    const existing = await db.episode.findFirst({ where: { id: episodeId, mediaId: id } });
    if (!existing) throw new AppError("Episode tidak ditemukan.", 404);
    if (!data.rightsConfirmed)
      throw new AppError("Konfirmasi kepemilikan atau lisensi episode terlebih dahulu.");
    const source = assetSource(data.source, "video");
    const duration = await assetDuration(source, data.duration);
    const episode = await db.$transaction(async (tx) => {
      const episode = await tx.episode.update({
        where: { id: episodeId },
        data: {
          season: data.season,
          number: data.number,
          title: data.title,
          description: data.description ?? null,
          duration: data.duration ?? null,
          thumbnailUrl: imageUrl(data.thumbnailUrl),
        },
      });
      if (source) {
        const old = await tx.mediaAsset.findFirst({ where: { mediaId: id, episodeId } });
        const next = await assetData(
          id,
          source,
          sourceMime(data.source, data.mimeType, "video"),
          episodeId,
          duration,
        );
        if (old) await tx.mediaAsset.update({ where: { id: old.id }, data: next });
        else await tx.mediaAsset.create({ data: next });
      }
      await audit(
        actor,
        "EPISODE_UPDATE",
        "EPISODE",
        episodeId,
        { mediaId: id, season: data.season, number: data.number, title: data.title },
        requestIp(request),
        tx,
      );
      return episode;
    });
    return NextResponse.json({ episode });
  } catch (error) {
    return handleError(error);
  }
}
export async function DELETE(request: NextRequest, { params }: Context) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const { id, episodeId } = await params;
    const db = getPrisma();
    const existing = await db.episode.findFirst({ where: { id: episodeId, mediaId: id } });
    if (!existing) throw new AppError("Episode tidak ditemukan.", 404);
    await db.$transaction(async (tx) => {
      await tx.episode.delete({ where: { id: episodeId } });
      await tx.media.update({
        where: { id },
        data: { episodeTotal: await tx.episode.count({ where: { mediaId: id } }) },
      });
      await audit(
        actor,
        "EPISODE_DELETE",
        "EPISODE",
        episodeId,
        { mediaId: id, title: existing.title },
        requestIp(request),
        tx,
      );
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
