import { NextRequest, NextResponse } from "next/server";
import { apiRequireUser } from "@/lib/auth/guards";
import { getPrisma } from "@/lib/db";
import { profileSchema } from "@/lib/validations/auth";
import { publicUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/auth/security";
import { handleError } from "@/lib/errors";

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await apiRequireUser();
    const data = profileSchema.parse(await request.json());
    const updated = await getPrisma().user.update({ where: { id: user.id }, data });
    return NextResponse.json({ user: publicUser(updated) });
  } catch (error) {
    return handleError(error);
  }
}
