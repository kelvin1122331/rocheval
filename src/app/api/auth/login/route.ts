import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { loginSchema } from "@/lib/validations/auth";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, publicUser } from "@/lib/auth/session";
import { assertSameOrigin, rateLimit, requestKey } from "@/lib/auth/security";
import { AppError, handleError } from "@/lib/errors";
import { audit, requestIp } from "@/lib/admin/audit";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    rateLimit(requestKey(request, "login"), 10);
    const data = loginSchema.parse(await request.json());
    const user = await getPrisma().user.findFirst({
      where: {
        OR: [
          { username: { equals: data.identifier, mode: "insensitive" } },
          { email: data.identifier.toLowerCase() },
        ],
      },
    });
    if (!user || !(await verifyPassword(data.password, user.passwordHash)))
      throw new AppError("Email, username, atau password salah.", 401);
    if (user.blockedAt) throw new AppError("Akun Anda diblokir. Hubungi admin untuk bantuan.", 403);
    if (user.role === "ADMIN")
      await audit(user, "ADMIN_LOGIN", "USER", user.id, { method: "password" }, requestIp(request));
    const previewToken = await createSession(user.id);
    return NextResponse.json(
      { user: publicUser(user), ...(previewToken ? { previewToken } : {}) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleError(error);
  }
}
