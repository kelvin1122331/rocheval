import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { handleError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    await apiRequireAdmin();
    const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
    const status = request.nextUrl.searchParams.get("status");
    const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") ?? 1) || 1);
    const where = {
      ...(status && ["VISIBLE", "HIDDEN", "DELETED"].includes(status)
        ? { status: status as "VISIBLE" | "HIDDEN" | "DELETED" }
        : { status: { not: "DELETED" as const } }),
      ...(q
        ? {
            OR: [
              { body: { contains: q, mode: "insensitive" as const } },
              { user: { username: { contains: q, mode: "insensitive" as const } } },
              { media: { title: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };
    const [comments, total] = await Promise.all([
      getPrisma().comment.findMany({
        where,
        include: { user: { select: { username: true } }, media: { select: { title: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * 25,
        take: 25,
      }),
      getPrisma().comment.count({ where }),
    ]);
    return NextResponse.json({ comments, total, page, pages: Math.ceil(total / 25) });
  } catch (error) {
    return handleError(error);
  }
}
