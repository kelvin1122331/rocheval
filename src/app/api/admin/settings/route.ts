import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { publicUser } from "@/lib/auth/session";
import { settingsInput } from "@/lib/admin/validation";
import { getPublicSettings, settingKeys } from "@/lib/admin/settings";
import { audit, requestIp } from "@/lib/admin/audit";
import { handleError } from "@/lib/errors";

export async function GET() {
  try {
    const user = await apiRequireAdmin({ allowForced: true });
    return NextResponse.json({ user: publicUser(user), settings: await getPublicSettings() });
  } catch (error) {
    return handleError(error);
  }
}
export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    const data = settingsInput.parse(await request.json());
    await getPrisma().$transaction(async (tx) => {
      for (const key of settingKeys)
        if (data[key] !== undefined)
          await tx.appSetting.upsert({
            where: { key },
            update: { value: data[key] },
            create: { key, value: data[key] },
          });
      if (data.displayName && data.displayName !== actor.displayName) {
        await tx.user.update({ where: { id: actor.id }, data: { displayName: data.displayName } });
        await audit(
          actor,
          "ADMIN_PROFILE_UPDATE",
          "USER",
          actor.id,
          { displayName: data.displayName },
          requestIp(request),
          tx,
        );
      }
      const safe = Object.fromEntries(
        Object.entries(data).filter(([key]) => key !== "displayName"),
      );
      if (Object.keys(safe).length)
        await audit(actor, "SETTINGS_UPDATE", "SETTINGS", "app", safe, requestIp(request), tx);
    });
    const updated = data.displayName
      ? await getPrisma().user.findUnique({ where: { id: actor.id } })
      : null;
    return NextResponse.json({
      settings: await getPublicSettings(),
      ...(updated ? { user: publicUser(updated) } : {}),
    });
  } catch (error) {
    return handleError(error);
  }
}
