import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { env } from "@/config/env";
import { handleError } from "@/lib/errors";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const plans = await getPrisma().plan.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ plans, paymentMode: env.PAYMENT_MODE });
  } catch (error) {
    return handleError(error);
  }
}
