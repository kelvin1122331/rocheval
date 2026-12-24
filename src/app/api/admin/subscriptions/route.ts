import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { getPlan, calculateWindow } from "@/lib/subscriptions";
import { grantInput } from "@/lib/admin/validation";
import { audit, requestIp } from "@/lib/admin/audit";
import { AppError, handleError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    await apiRequireAdmin();
    const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
    const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") ?? 1) || 1);
    const where = q
      ? {
          user: {
            OR: [
              { username: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
            ],
          },
        }
      : {};
    const [subscriptions, total, plans] = await Promise.all([
      getPrisma().subscription.findMany({
        where,
        include: {
          user: { select: { username: true, email: true, displayName: true } },
          plan: true,
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * 25,
        take: 25,
      }),
      getPrisma().subscription.count({ where }),
      getPrisma().plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    ]);
    return NextResponse.json({ subscriptions, total, page, pages: Math.ceil(total / 25), plans });
  } catch (error) {
    return handleError(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const data = grantInput.parse(await request.json());
    const db = getPrisma();
    const user = await db.user.findFirst({
      where: { username: { equals: data.username, mode: "insensitive" } },
    });
    if (!user) throw new AppError("Pengguna tidak ditemukan.", 404);
    const plan = await getPlan(data.custom ? "1-bulan" : (data.planSlug ?? ""));
    if (data.custom && (!data.startsAt || !data.endsAt))
      throw new AppError("Tanggal mulai dan selesai wajib diisi untuk paket custom.");
    const start = data.custom ? new Date(data.startsAt!) : undefined;
    const end = data.custom ? new Date(data.endsAt!) : undefined;
    if (
      data.custom &&
      (Number.isNaN(start?.getTime()) ||
        Number.isNaN(end?.getTime()) ||
        !start ||
        !end ||
        end <= start)
    )
      throw new AppError("Tanggal selesai harus setelah tanggal mulai.");
    const subscription = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
      const existing = await tx.subscription.findMany({
        where: {
          userId: user.id,
          status: "ACTIVE",
          OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
        },
      });
      if (existing.some((item) => !item.endsAt))
        throw new AppError("Akun sudah memiliki langganan permanen.", 409);
      const window = data.custom
        ? { startsAt: start!, endsAt: end! }
        : calculateWindow(
            plan,
            new Date(),
            existing.map((item) => item.endsAt),
          );
      const subscription = await tx.subscription.create({
        data: {
          userId: user.id,
          planId: plan.id,
          source: "ADMIN",
          status: "ACTIVE",
          custom: Boolean(data.custom),
          label: data.custom ? "Custom" : plan.name,
          grantedById: actor.id,
          grantedByUsername: actor.username,
          note: data.note ?? null,
          ...window,
        },
      });
      await audit(
        actor,
        data.custom ? "SUBSCRIPTION_CUSTOM" : "SUBSCRIPTION_GRANT",
        "SUBSCRIPTION",
        subscription.id,
        {
          username: user.username,
          plan: data.custom ? "Custom" : plan.slug,
          startsAt: window.startsAt.toISOString(),
          endsAt: window.endsAt?.toISOString() ?? null,
          note: data.note ?? null,
        },
        requestIp(request),
        tx,
      );
      return subscription;
    });
    return NextResponse.json({ subscription }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
