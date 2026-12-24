import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { audit, requestIp } from "@/lib/admin/audit";
import { mediaInput } from "@/lib/admin/validation";
import {
  assetData,
  assetDuration,
  assetSource,
  imageUrl,
  sourceMime,
  uniqueSlug,
} from "@/lib/admin/media";
import { AppError, handleError } from "@/lib/errors";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: NextRequest, { params }: Context) {
  try {
    await apiRequireAdmin();
    const { id } = await params;
    const media = await getPrisma().media.findUnique({
      where: { id },
      include: {
        episodes: { orderBy: [{ season: "asc" }, { number: "asc" }], include: { assets: true } },
        assets: { where: { episodeId: null } },
      },
    });
    if (!media) throw new AppError("Konten tidak ditemukan.", 404);
    return NextResponse.json({ media });
  } catch (error) {
    return handleError(error);
  }
}
export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const { id } = await params;
    const data = mediaInput.parse(await request.json());
    const db = getPrisma();
    const existing = await db.media.findUnique({ where: { id } });
    if (!existing) throw new AppError("Konten tidak ditemukan.", 404);
    if (!data.rightsConfirmed)
      throw new AppError("Konfirmasi kepemilikan atau lisensi konten terlebih dahulu.");
    if (existing.type === "MUSIC" && !data.artist)
      throw new AppError("Artis wajib diisi untuk musik.");
    if (data.status === "PUBLISHED" && !data.posterUrl)
      throw new AppError("Tambahkan poster atau cover sebelum publikasi.");
    const source = assetSource(data.source, existing.type === "MUSIC" ? "audio" : "video");
    if (existing.type !== "DRAMA" && !source && data.status === "PUBLISHED")
      throw new AppError("Tambahkan sumber media sebelum publikasi.");
    const duration =
      existing.type === "DRAMA"
        ? (data.duration ?? null)
        : await assetDuration(source, data.duration);
    if (existing.type !== "DRAMA" && data.status === "PUBLISHED" && !duration)
      throw new AppError("Isi durasi video atau audio sebelum publikasi.", 400);
    const slug = data.title === existing.title ? existing.slug : await uniqueSlug(data.title, id);
    const media = await db.$transaction(async (tx) => {
      const media = await tx.media.update({
        where: { id },
        data: {
          slug,
          title: data.title,
          description: data.description,
          status: data.status,
          year: data.year,
          genres: data.genres,
          cast: data.cast ?? [],
          rightsConfirmed: data.rightsConfirmed,
          posterUrl: imageUrl(data.posterUrl),
          premium: data.premium,
          duration,
          artist: existing.type === "MUSIC" ? (data.artist ?? null) : null,
          album: existing.type === "MUSIC" ? (data.album ?? null) : null,
        },
      });
      if (existing.type !== "DRAMA" && source) {
        const old = await tx.mediaAsset.findFirst({ where: { mediaId: id, episodeId: null } });
        const next = await assetData(
          id,
          source,
          sourceMime(data.source, data.mimeType, existing.type === "MUSIC" ? "audio" : "video"),
          null,
          duration,
        );
        if (old) await tx.mediaAsset.update({ where: { id: old.id }, data: next });
        else await tx.mediaAsset.create({ data: next });
      }
      await audit(
        actor,
        "CONTENT_UPDATE",
        existing.type,
        id,
        { title: media.title, status: media.status },
        requestIp(request),
        tx,
      );
      return media;
    });
    return NextResponse.json({ media });
  } catch (error) {
    return handleError(error);
  }
}
export async function DELETE(request: NextRequest, { params }: Context) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const { id } = await params;
    const db = getPrisma();
    const existing = await db.media.findUnique({ where: { id } });
    if (!existing) throw new AppError("Konten tidak ditemukan.", 404);
    await db.$transaction(async (tx) => {
      await tx.media.delete({ where: { id } });
      await audit(
        actor,
        "CONTENT_DELETE",
        existing.type,
        id,
        { title: existing.title },
        requestIp(request),
        tx,
      );
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
