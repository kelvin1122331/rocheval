import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { audit, requestIp } from "@/lib/admin/audit";
import { AppError, handleError } from "@/lib/errors";

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const data = z
      .object({
        prices: z
          .array(
            z.object({
              slug: z.string().min(1).max(80),
              price: z.number().int().min(0).max(1000000000),
            }),
          )
          .min(1)
          .max(20),
      })
      .parse(await request.json());
    const db = getPrisma();
    const plans = await db.plan.findMany({
      where: { slug: { in: data.prices.map((item) => item.slug) } },
    });
    if (
      plans.length !== data.prices.length ||
      new Set(data.prices.map((item) => item.slug)).size !== data.prices.length
    )
      throw new AppError("Paket tidak ditemukan atau duplikat.", 400);
    await db.$transaction(async (tx) => {
      for (const item of data.prices) {
        const previous = plans.find((plan) => plan.slug === item.slug)!;
        if (previous.price === item.price) continue;
        await tx.plan.update({ where: { slug: item.slug }, data: { price: item.price } });
        await audit(
          actor,
          "PLAN_PRICE_UPDATE",
          "PLAN",
          item.slug,
          { previous: previous.price, price: item.price },
          requestIp(request),
          tx,
        );
      }
    });
    return NextResponse.json({
      plans: await db.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    });
  } catch (error) {
    return handleError(error);
  }
}
