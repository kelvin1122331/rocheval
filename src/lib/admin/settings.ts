import { getPrisma } from "@/lib/db";

export const settingKeys = ["tagline", "supportEmail", "announcement"] as const;
export async function getPublicSettings() {
  const rows = await getPrisma().appSetting.findMany({ where: { key: { in: [...settingKeys] } } });
  return Object.fromEntries(
    settingKeys.map((key) => [key, rows.find((row) => row.key === key)?.value ?? ""]),
  ) as Record<(typeof settingKeys)[number], string>;
}
