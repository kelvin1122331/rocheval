import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { registerSchema } from "@/lib/validations/auth";
import { hashPassword } from "@/lib/auth/password";
import { createSession, publicUser } from "@/lib/auth/session";
import { assertSameOrigin, rateLimit, requestKey } from "@/lib/auth/security";
import { AppError, handleError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    rateLimit(requestKey(request, "register"), 8);
    const body = await request.json();
    if (body?.role && body.role !== "USER")
      throw new AppError("Pendaftaran hanya untuk pengguna biasa.", 400);
    const data = registerSchema.parse(body);
    const db = getPrisma();
    const existing = await db.user.findFirst({
      where: {
        OR: [{ username: { equals: data.username, mode: "insensitive" } }, { email: data.email }],
      },
    });
    if (existing) throw new AppError("Email atau username sudah digunakan.", 409);
    const user = await db.user.create({
      data: {
        username: data.username.toLowerCase(),
        email: data.email,
        displayName: data.displayName,
        passwordHash: await hashPassword(data.password),
        role: "USER",
      },
    });
    const previewToken = await createSession(user.id);
    return NextResponse.json(
      { user: publicUser(user), ...(previewToken ? { previewToken } : {}) },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleError(error);
  }
}
