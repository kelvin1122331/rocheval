import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { subscriptionAction } from "@/lib/admin/validation";
import { audit, requestIp } from "@/lib/admin/audit";
import { AppError, handleError } from "@/lib/errors";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const { id } = await params;
    const data = subscriptionAction.parse(await request.json());
    const db = getPrisma();
    const result = await db.$transaction(async (tx) => {
      const item = await tx.subscription.findUnique({ where: { id }, include: { user: true } });
      if (!item) throw new AppError("Langganan tidak ditemukan.", 404);
      if (item.status !== "ACTIVE") throw new AppError("Langganan sudah tidak aktif.", 409);
      if (data.action === "revoke") {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${item.userId} FOR UPDATE`;
        const active = await tx.subscription.findMany({
          where: { userId: item.userId, status: "ACTIVE", id: { not: id } },
        });
        for (const other of active) {
          await tx.subscription.update({
            where: { id: other.id },
            data: {
              status: "CANCELED",
              revokedAt: new Date(),
              revokedById: actor.id,
              revokedByUsername: actor.username,
              note: data.note ?? other.note,
            },
          });
          await audit(
            actor,
            "SUBSCRIPTION_REVOKE",
            "SUBSCRIPTION",
            other.id,
            { username: item.user.username, note: data.note ?? null },
            requestIp(request),
            tx,
          );
        }
        const result = await tx.subscription.update({
          where: { id },
          data: {
            status: "CANCELED",
            revokedAt: new Date(),
            revokedById: actor.id,
            revokedByUsername: actor.username,
            note: data.note ?? item.note,
          },
        });
        await audit(
          actor,
          "SUBSCRIPTION_REVOKE",
          "SUBSCRIPTION",
          id,
          { username: item.user.username, note: data.note ?? null },
          requestIp(request),
          tx,
        );
        return result;
      }
      if (!item.endsAt) throw new AppError("Langganan permanen tidak dapat diperpanjang.", 409);
      const end = data.endsAt
        ? new Date(data.endsAt)
        : data.days
          ? new Date(item.endsAt.getTime() + data.days * 86400000)
          : null;
      if (!end || Number.isNaN(end.getTime()) || end <= item.endsAt)
        throw new AppError("Tanggal baru harus setelah tanggal akhir saat ini.");
      const result = await tx.subscription.update({
        where: { id },
        data: { endsAt: end, note: data.note ?? item.note },
      });
      await audit(
        actor,
        "SUBSCRIPTION_EXTEND",
        "SUBSCRIPTION",
        id,
        { username: item.user.username, endsAt: end.toISOString(), note: data.note ?? null },
        requestIp(request),
        tx,
      );
      return result;
    });
    return NextResponse.json({ subscription: result });
  } catch (error) {
    return handleError(error);
  }
}
