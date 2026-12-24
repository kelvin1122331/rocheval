import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { audit, requestIp } from "@/lib/admin/audit";
import { AppError, handleError } from "@/lib/errors";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const { id } = await params;
    const data = z
      .object({
        status: z.enum(["VISIBLE", "HIDDEN", "DELETED"]),
        reason: z.string().trim().max(500).optional(),
      })
      .parse(await request.json());
    const db = getPrisma();
    const existing = await db.comment.findUnique({ where: { id }, include: { user: true } });
    if (!existing) throw new AppError("Komentar tidak ditemukan.", 404);
    const comment = await db.$transaction(async (tx) => {
      const comment = await tx.comment.update({
        where: { id },
        data: { status: data.status, moderatedBy: actor.id, moderatedAt: new Date() },
      });
      await audit(
        actor,
        data.status === "DELETED"
          ? "COMMENT_DELETE"
          : data.status === "HIDDEN"
            ? "COMMENT_HIDE"
            : "COMMENT_RESTORE",
        "COMMENT",
        id,
        { author: existing.user.username, mediaId: existing.mediaId, reason: data.reason ?? null },
        requestIp(request),
        tx,
      );
      return comment;
    });
    return NextResponse.json({ comment });
  } catch (error) {
    return handleError(error);
  }
}
