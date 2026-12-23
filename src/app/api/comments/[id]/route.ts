import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireUser } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { AppError, handleError } from "@/lib/errors";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const user = await apiRequireUser();
    const { id } = await params;
    const comment = await getPrisma().comment.findUnique({ where: { id } });
    if (!comment) throw new AppError("Komentar tidak ditemukan.", 404);
    if (comment.userId !== user.id)
      throw new AppError("Kamu hanya dapat menghapus komentar sendiri.", 403);
    await getPrisma().comment.update({ where: { id }, data: { status: "DELETED" } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
