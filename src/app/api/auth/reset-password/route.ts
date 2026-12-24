import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { resetPasswordSchema } from "@/lib/validations/auth";
import { hashPassword } from "@/lib/auth/password";
import { hashToken } from "@/lib/auth/session";
import { assertSameOrigin, rateLimit, requestKey } from "@/lib/auth/security";
import { AppError, handleError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    rateLimit(requestKey(request, "reset-confirm"), 10);
    const data = resetPasswordSchema.parse(await request.json());
    const db = getPrisma();
    const reset = await db.passwordReset.findUnique({
      where: { tokenHash: hashToken(data.token), expiresAt: { gt: new Date() }, usedAt: null },
    });
    if (!reset) throw new AppError("Tautan reset tidak valid atau sudah kedaluwarsa.", 400);
    const user = await db.user.findUnique({ where: { id: reset.userId } });
    if (user?.blockedAt)
      throw new AppError("Akun Anda diblokir. Hubungi admin untuk bantuan.", 403);
    if (user?.role === "ADMIN" && data.password.length < 12)
      throw new AppError("Password admin minimal 12 karakter.", 400);
    await db.$transaction(async (tx) => {
      const claimed = await tx.passwordReset.updateMany({
        where: { id: reset.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (claimed.count !== 1) throw new AppError("Tautan reset sudah digunakan.", 400);
      await tx.user.update({
        where: { id: reset.userId },
        data: {
          passwordHash: await hashPassword(data.password),
          mustChangePassword: user?.role === "ADMIN" ? user.mustChangePassword : false,
          passwordChangedAt: new Date(),
        },
      });
      await tx.session.deleteMany({ where: { userId: reset.userId } });
    });
    return NextResponse.json({ message: "Password berhasil diperbarui. Silakan masuk kembali." });
  } catch (error) {
    return handleError(error);
  }
}
