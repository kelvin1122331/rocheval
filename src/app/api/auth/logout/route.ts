import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, revokeSession } from "@/lib/auth/session";
import { audit, requestIp } from "@/lib/admin/audit";
import { assertSameOrigin } from "@/lib/auth/security";
import { handleError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await getCurrentUser();
    if (user?.role === "ADMIN")
      await audit(user, "ADMIN_LOGOUT", "USER", user.id, undefined, requestIp(request));
    await revokeSession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
