import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { apiRequireUser } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { findMedia, toMediaItem } from "@/lib/catalog";
import { handleError } from "@/lib/errors";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const user = await apiRequireUser();
    const favorites = await getPrisma().favorite.findMany({
      where: { userId: user.id },
      include: { media: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({
      favorites: favorites
        .filter((item) => item.media.status === "PUBLISHED")
        .map((item) => toMediaItem(item.media)),
    });
  } catch (error) {
    return handleError(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await apiRequireUser();
    const { mediaId } = z.object({ mediaId: z.string().min(1) }).parse(await request.json());
    const media = await findMedia(mediaId);
    const key = { userId: user.id, mediaId: media.id };
    const result = await getPrisma().$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
      const current = await tx.favorite.findUnique({ where: { userId_mediaId: key } });
      if (current) await tx.favorite.delete({ where: { userId_mediaId: key } });
      else await tx.favorite.create({ data: key });
      return { favorite: !current };
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleError(error);
  }
}
