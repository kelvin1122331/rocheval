import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getPrisma } from "@/lib/db";
import { forgotPasswordSchema } from "@/lib/validations/auth";
import { hashToken } from "@/lib/auth/session";
import { sendResetEmail } from "@/lib/auth/email";
import { assertSameOrigin, rateLimit, requestKey } from "@/lib/auth/security";
import { handleError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    rateLimit(requestKey(request, "reset"), 5);
    const data = forgotPasswordSchema.parse(await request.json());
    const user = await getPrisma().user.findUnique({ where: { email: data.email } });
    if (user) {
      const token = randomBytes(32).toString("hex");
      await getPrisma().passwordReset.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        },
      });
      if (!(await sendResetEmail(user.email, token)))
        console.warn("[NOVA STREAM] SMTP belum dikonfigurasi; email reset tidak dikirim.");
    }
    return NextResponse.json({
      message: "Jika email terdaftar, tautan reset akan dikirim. Periksa kotak masuk dan spam.",
    });
  } catch (error) {
    return handleError(error);
  }
}
