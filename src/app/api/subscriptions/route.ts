import { NextResponse } from "next/server";
import { apiRequireUser } from "@/lib/auth/guards";
import { subscriptionSummary } from "@/lib/subscriptions";
import { handleError } from "@/lib/errors";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const user = await apiRequireUser();
    return NextResponse.json(await subscriptionSummary(user.id));
  } catch (error) {
    return handleError(error);
  }
}
