import type { Plan, Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { plans } from "@/config/plans";

const DAY = 86_400_000;
export function calculateWindow(
  plan: Pick<Plan, "durationDays" | "lifetime">,
  now: Date,
  ends: (Date | null)[] = [],
) {
  if (plan.lifetime) return { startsAt: now, endsAt: null };
  if (!plan.durationDays || plan.durationDays < 1) throw new AppError("Durasi paket tidak valid.");
  const start = ends
    .filter((end): end is Date => Boolean(end))
    .reduce((latest, end) => (end > latest ? end : latest), now);
  return { startsAt: start, endsAt: new Date(start.getTime() + plan.durationDays * DAY) };
}

export async function expireSubscriptions(userId: string) {
  await getPrisma().subscription.updateMany({
    where: { userId, status: "ACTIVE", endsAt: { lte: new Date() } },
    data: { status: "EXPIRED" },
  });
}
export async function activeSubscriptions(userId: string, now = new Date()) {
  return getPrisma().subscription.findMany({
    where: {
      userId,
      status: "ACTIVE",
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    },
    include: { plan: true },
    orderBy: { startsAt: "asc" },
  });
}
export async function hasActiveSubscription(userId: string, now = new Date()) {
  const active = await getPrisma().subscription.findFirst({
    where: {
      userId,
      status: "ACTIVE",
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    },
  });
  return Boolean(active);
}
export async function subscriptionSummary(userId: string) {
  await expireSubscriptions(userId);
  const [subscriptions, transactions] = await Promise.all([
    getPrisma().subscription.findMany({
      where: { userId },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    }),
    getPrisma().paymentTransaction.findMany({
      where: { userId },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const now = new Date();
  const active = subscriptions.filter(
    (item) =>
      item.status === "ACTIVE" && item.startsAt <= now && (!item.endsAt || item.endsAt > now),
  );
  const scheduled = subscriptions.filter((item) => item.status === "ACTIVE" && item.startsAt > now);
  return {
    active: Boolean(active.length),
    lifetime: active.some((item) => !item.endsAt),
    current: active[0] ?? null,
    scheduled,
    subscriptions,
    transactions,
  };
}
export async function grantSubscription(
  userId: string,
  plan: Plan,
  transactionId?: string,
  client?: Prisma.TransactionClient,
) {
  const run = async (tx: Prisma.TransactionClient) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    if (transactionId) {
      const existing = await tx.subscription.findUnique({ where: { transactionId } });
      if (existing) return existing;
      const transaction = await tx.paymentTransaction.findUnique({ where: { id: transactionId } });
      if (
        !transaction ||
        transaction.userId !== userId ||
        transaction.planId !== plan.id ||
        transaction.status !== "PAID" ||
        transaction.demo
      )
        throw new AppError("Pembayaran belum terverifikasi.", 409);
    }
    const all = await tx.subscription.findMany({
      where: { userId, status: "ACTIVE", OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
      orderBy: { startsAt: "desc" },
    });
    const permanent = all.find((item) => !item.endsAt);
    if (permanent) {
      if (transactionId) return permanent;
      throw new AppError("Akun sudah memiliki langganan permanen.", 409);
    }
    const window = calculateWindow(
      plan,
      new Date(),
      all.map((item) => item.endsAt),
    );
    return tx.subscription.create({
      data: {
        userId,
        planId: plan.id,
        transactionId,
        source: transactionId ? "PAYMENT" : "ADMIN",
        status: "ACTIVE",
        ...window,
      },
    });
  };
  return client ? run(client) : getPrisma().$transaction(run);
}
export async function getPlan(slug: string) {
  const plan = await getPrisma().plan.findFirst({ where: { slug, active: true } });
  if (!plan) throw new AppError("Paket langganan tidak ditemukan.", 404);
  return plan;
}
export function publicPlans() {
  return plans.map(({ popular, ...plan }) => ({ ...plan, popular: Boolean(popular) }));
}
export function isPaidStatus(status: string) {
  return status === "PAID";
}
