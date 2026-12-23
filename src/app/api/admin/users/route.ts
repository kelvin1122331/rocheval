import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { handleError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    await apiRequireAdmin();
    const query = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
    const state = request.nextUrl.searchParams.get("state");
    const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") ?? 1) || 1);
    const take = 25;
    const where = {
      ...(query
        ? {
            OR: [
              { username: { contains: query, mode: "insensitive" as const } },
              { email: { contains: query, mode: "insensitive" as const } },
              { displayName: { contains: query, mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(state === "blocked"
        ? { blockedAt: { not: null } }
        : state === "active"
          ? { blockedAt: null }
          : {}),
    };
    const [users, total] = await Promise.all([
      getPrisma().user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * take,
        take,
        select: {
          id: true,
          username: true,
          email: true,
          displayName: true,
          role: true,
          createdAt: true,
          blockedAt: true,
          blockedReason: true,
          subscriptions: {
            where: {
              status: "ACTIVE",
              startsAt: { lte: new Date() },
              OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
            },
            include: { plan: true },
            orderBy: { startsAt: "desc" },
            take: 1,
          },
        },
      }),
      getPrisma().user.count({ where }),
    ]);
    return NextResponse.json({ users, total, page, pages: Math.ceil(total / take) });
  } catch (error) {
    return handleError(error);
  }
}
