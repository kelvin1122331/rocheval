import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireUser } from "@/lib/auth/guards";
import { getCurrentUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/auth/security";
import { findMedia } from "@/lib/catalog";
import { handleError } from "@/lib/errors";

export const dynamic = "force-dynamic";
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const media = await findMedia((await params).id);
    const user = await getCurrentUser();
    const [count, liked] = await Promise.all([
      getPrisma().like.count({ where: { mediaId: media.id } }),
      user
        ? getPrisma().like.findUnique({
            where: { userId_mediaId: { userId: user.id, mediaId: media.id } },
          })
        : null,
    ]);
    return NextResponse.json({ count, liked: Boolean(liked) });
  } catch (error) {
    return handleError(error);
  }
}
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await apiRequireUser();
    const media = await findMedia((await params).id);
    const key = { userId: user.id, mediaId: media.id };
    const result = await getPrisma().$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
      const existing = await tx.like.findUnique({ where: { userId_mediaId: key } });
      if (existing) await tx.like.delete({ where: { userId_mediaId: key } });
      else await tx.like.create({ data: key });
      return { liked: !existing, count: await tx.like.count({ where: { mediaId: media.id } }) };
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleError(error);
  }
}
