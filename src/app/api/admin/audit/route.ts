import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { handleError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    await apiRequireAdmin();
    const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
    const action = request.nextUrl.searchParams.get("action") ?? "";
    const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") ?? 1) || 1);
    const where = {
      ...(q
        ? {
            OR: [
              { actorUsername: { contains: q, mode: "insensitive" as const } },
              { targetId: { contains: q, mode: "insensitive" as const } },
              { action: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(action ? { action } : {}),
    };
    const [logs, total] = await Promise.all([
      getPrisma().auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * 25,
        take: 25,
      }),
      getPrisma().auditLog.count({ where }),
    ]);
    return NextResponse.json({ logs, total, page, pages: Math.ceil(total / 25) });
  } catch (error) {
    return handleError(error);
  }
}
