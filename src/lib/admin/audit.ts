import type { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";

export type AuditActor = { id: string; username: string };
export async function audit(
  actor: AuditActor,
  action: string,
  targetType: string,
  targetId?: string | null,
  details?: Prisma.InputJsonValue,
  ip?: string | null,
  tx?: Prisma.TransactionClient,
) {
  return (tx ?? getPrisma()).auditLog.create({
    data: {
      actorId: actor.id,
      actorUsername: actor.username,
      action,
      targetType,
      targetId,
      details,
      ip: ip?.slice(0, 128),
    },
  });
}
export function requestIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}
