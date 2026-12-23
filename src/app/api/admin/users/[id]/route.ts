import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { audit, requestIp } from "@/lib/admin/audit";
import { AppError, handleError } from "@/lib/errors";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await apiRequireAdmin();
    const { id } = await params;
    const user = await getPrisma().user.findFirst({
      where: { OR: [{ id }, { username: { equals: id, mode: "insensitive" } }] },
      select: {
        id: true,
        username: true,
        email: true,
        displayName: true,
        role: true,
        createdAt: true,
        blockedAt: true,
        blockedReason: true,
        subscriptions: { include: { plan: true }, orderBy: { createdAt: "desc" } },
      },
    });
    if (!user) throw new AppError("Pengguna tidak ditemukan.", 404);
    return NextResponse.json({ user });
  } catch (error) {
    return handleError(error);
  }
}
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const { id } = await params;
    const data = z
      .object({ blocked: z.boolean(), reason: z.string().trim().max(500).optional() })
      .parse(await request.json());
    const db = getPrisma();
    const user = await db.user.findFirst({
      where: { OR: [{ id }, { username: { equals: id, mode: "insensitive" } }] },
    });
    if (!user) throw new AppError("Pengguna tidak ditemukan.", 404);
    if (user.id === actor.id) throw new AppError("Tidak dapat memblokir akun sendiri.", 400);
    if (Boolean(user.blockedAt) === data.blocked)
      throw new AppError(data.blocked ? "Akun sudah diblokir." : "Akun sudah aktif.", 409);
    const updated = await db.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: user.id },
        data: {
          blockedAt: data.blocked ? new Date() : null,
          blockedReason: data.blocked ? (data.reason ?? null) : null,
        },
      });
      if (data.blocked) {
        await tx.session.updateMany({
          where: { userId: user.id },
          data: { expiresAt: new Date(Date.now() - 1000) },
        });
        await tx.passwordReset.deleteMany({ where: { userId: user.id } });
      }
      await audit(
        actor,
        data.blocked ? "USER_BLOCK" : "USER_UNBLOCK",
        "USER",
        user.id,
        { username: user.username, reason: data.reason ?? null },
        requestIp(request),
        tx,
      );
      return updated;
    });
    return NextResponse.json({
      user: {
        id: updated.id,
        username: updated.username,
        blockedAt: updated.blockedAt,
        blockedReason: updated.blockedReason,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
