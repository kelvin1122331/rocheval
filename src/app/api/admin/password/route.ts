import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin, rateLimit, requestKey } from "@/lib/auth/security";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, publicUser } from "@/lib/auth/session";
import { passwordChangeInput } from "@/lib/admin/validation";
import { audit, requestIp } from "@/lib/admin/audit";
import { AppError, handleError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    rateLimit(requestKey(request, "admin-password"), 10);
    const actor = await apiRequireAdmin({ allowForced: true });
    const data = passwordChangeInput.parse(await request.json());
    if (Buffer.byteLength(data.newPassword, "utf8") > 72)
      throw new AppError("Password maksimal 72 byte.");
    if (!(await verifyPassword(data.currentPassword, actor.passwordHash)))
      throw new AppError("Password saat ini salah.", 400);
    if (data.currentPassword === data.newPassword)
      throw new AppError("Password baru harus berbeda.", 400);
    const hash = await hashPassword(data.newPassword);
    const user = await getPrisma().$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: actor.id },
        data: { passwordHash: hash, mustChangePassword: false, passwordChangedAt: new Date() },
      });
      await tx.session.deleteMany({ where: { userId: actor.id } });
      await audit(
        actor,
        "ADMIN_PASSWORD_CHANGE",
        "USER",
        actor.id,
        { forced: actor.mustChangePassword },
        requestIp(request),
        tx,
      );
      return updated;
    });
    const previewToken = await createSession(user.id);
    return NextResponse.json(
      {
        user: publicUser(user),
        message: "Password berhasil diubah. Sesi lain telah dicabut.",
        ...(previewToken ? { previewToken } : {}),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleError(error);
  }
}
