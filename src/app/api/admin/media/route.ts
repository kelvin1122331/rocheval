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

export async function GET(request: NextRequest) {
  try {
    await apiRequireAdmin();
    const type = request.nextUrl.searchParams.get("type");
    const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
    if (type && !["DRAMA", "MOVIE", "MUSIC"].includes(type))
      throw new AppError("Kategori tidak valid.");
    const where = {
      ...(type ? { type: type as "DRAMA" | "MOVIE" | "MUSIC" } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { artist: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const media = await getPrisma().media.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      take: 200,
      include: {
        _count: { select: { episodes: true } },
        assets: {
          where: { episodeId: null },
          select: { objectKey: true, provider: true, mimeType: true, duration: true, isDemo: true },
        },
      },
    });
    return NextResponse.json({ media });
  } catch (error) {
    return handleError(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const body = await request.json();
    const data = mediaInput.parse(body);
    if (!["DRAMA", "MOVIE", "MUSIC"].includes(body.type))
      throw new AppError("Kategori tidak valid.");
    if (!data.rightsConfirmed)
      throw new AppError("Konfirmasi kepemilikan atau lisensi konten terlebih dahulu.");
    const type = body.type as "DRAMA" | "MOVIE" | "MUSIC";
    if (type === "MUSIC" && !data.artist) throw new AppError("Artis wajib diisi untuk musik.");
    if (data.status === "PUBLISHED" && !data.posterUrl)
      throw new AppError("Tambahkan poster atau cover sebelum publikasi.");
    const source = assetSource(data.source, type === "MUSIC" ? "audio" : "video");
    if (type !== "DRAMA" && !source && data.status === "PUBLISHED")
      throw new AppError("Tambahkan sumber media sebelum publikasi.");
    const duration =
      type === "DRAMA" ? (data.duration ?? null) : await assetDuration(source, data.duration);
    if (type !== "DRAMA" && data.status === "PUBLISHED" && !duration)
      throw new AppError("Isi durasi video atau audio sebelum publikasi.", 400);
    const slug = await uniqueSlug(data.title);
    const db = getPrisma();
    const result = await db.$transaction(async (tx) => {
      const media = await tx.media.create({
        data: {
          slug,
          title: data.title,
          description: data.description,
          type,
          status: data.status,
          year: data.year,
          genres: data.genres,
          cast: data.cast ?? [],
          rightsConfirmed: data.rightsConfirmed,
          posterUrl: imageUrl(data.posterUrl),
          premium: data.premium,
          duration,
          artist: type === "MUSIC" ? (data.artist ?? null) : null,
          album: type === "MUSIC" ? (data.album ?? null) : null,
          releaseDate: new Date(),
        },
      });
      if (type !== "DRAMA" && source)
        await tx.mediaAsset.create({
          data: await assetData(
            media.id,
            source,
            sourceMime(data.source, data.mimeType, type === "MUSIC" ? "audio" : "video"),
            null,
            duration,
          ),
        });
      await audit(
        actor,
        "CONTENT_CREATE",
        type,
        media.id,
        { title: media.title, status: media.status },
        requestIp(request),
        tx,
      );
      return media;
    });
    return NextResponse.json({ media: result }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
