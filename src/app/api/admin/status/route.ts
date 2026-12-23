import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { handleError } from "@/lib/errors";

export async function GET() {
  try {
    await apiRequireAdmin();
    const now = new Date();
    const [users, blocked, subscribers, drama, film, music, comments, audit] = await Promise.all([
      getPrisma().user.count(),
      getPrisma().user.count({ where: { blockedAt: { not: null } } }),
      getPrisma().subscription.groupBy({
        by: ["userId"],
        where: {
          status: "ACTIVE",
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
        },
      }),
      getPrisma().media.count({ where: { type: "DRAMA" } }),
      getPrisma().media.count({ where: { type: "MOVIE" } }),
      getPrisma().media.count({ where: { type: "MUSIC" } }),
      getPrisma().comment.count({ where: { status: { not: "DELETED" } } }),
      getPrisma().auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 6 }),
    ]);
    return NextResponse.json({
      stats: { users, blocked, subscribers: subscribers.length, drama, film, music, comments },
      audit,
    });
  } catch (error) {
    return handleError(error);
  }
}
