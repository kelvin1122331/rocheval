import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireUser } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { findMedia } from "@/lib/catalog";
import { handleError } from "@/lib/errors";
import { commentSchema } from "@/lib/comments";

export const dynamic = "force-dynamic";
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const media = await findMedia((await params).id);
    const comments = await getPrisma().comment.findMany({
      where: { mediaId: media.id, status: "VISIBLE" },
      include: { user: { select: { id: true, username: true, displayName: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ comments });
  } catch (error) {
    return handleError(error);
  }
}
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await apiRequireUser();
    const media = await findMedia((await params).id);
    const { body } = commentSchema.parse(await request.json());
    const comment = await getPrisma().comment.create({
      data: { userId: user.id, mediaId: media.id, body },
      include: { user: { select: { id: true, username: true, displayName: true } } },
    });
    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
