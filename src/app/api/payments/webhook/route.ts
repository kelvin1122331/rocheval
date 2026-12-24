import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/config/env";
import { getPrisma } from "@/lib/db";
import { grantSubscription } from "@/lib/subscriptions";
import { verifyPaymentSignature } from "@/lib/payments";
import { AppError, handleError } from "@/lib/errors";

const eventSchema = z.object({
  reference: z.string().min(1),
  status: z.enum(["PAID", "FAILED", "EXPIRED", "REFUNDED"]),
  amount: z.number().int().positive(),
  currency: z.string().min(3),
  providerReference: z.string().min(1).optional(),
});
export async function POST(request: NextRequest) {
  try {
    if (env.PAYMENT_MODE !== "gateway" || !env.PAYMENT_WEBHOOK_SECRET)
      throw new AppError("Gateway tidak aktif.", 503);
    const raw = await request.text();
    const signature = request.headers.get("x-signature") ?? "";
    if (!verifyPaymentSignature(raw, signature, env.PAYMENT_WEBHOOK_SECRET))
      throw new AppError("Tanda tangan pembayaran tidak valid.", 401);
    const data = eventSchema.parse(JSON.parse(raw));
    const result = await getPrisma().$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "PaymentTransaction" WHERE id = ${data.reference} FOR UPDATE`;
      const transaction = await tx.paymentTransaction.findUnique({
        where: { id: data.reference },
        include: { plan: true },
      });
      if (
        !transaction ||
        transaction.demo ||
        transaction.amount !== data.amount ||
        transaction.currency !== data.currency ||
        (transaction.providerReference &&
          data.providerReference &&
          transaction.providerReference !== data.providerReference)
      )
        throw new AppError("Transaksi tidak cocok.", 409);
      if (transaction.status === "PAID") {
        if (data.status === "PAID") return { ok: true, idempotent: true };
        if (data.status === "REFUNDED") {
          await tx.paymentTransaction.update({
            where: { id: transaction.id },
            data: { status: "REFUNDED" },
          });
          await tx.subscription.updateMany({
            where: { transactionId: transaction.id, source: "PAYMENT" },
            data: { status: "CANCELED" },
          });
          return { ok: true };
        }
        throw new AppError("Status transaksi tidak dapat diubah.", 409);
      }
      if (transaction.status !== "PENDING")
        throw new AppError("Status transaksi tidak dapat diubah.", 409);
      if (data.status === "PAID") {
        await tx.paymentTransaction.update({
          where: { id: transaction.id },
          data: {
            status: "PAID",
            paidAt: new Date(),
            providerReference: data.providerReference ?? transaction.providerReference,
          },
        });
        await grantSubscription(transaction.userId, transaction.plan, transaction.id, tx);
      } else
        await tx.paymentTransaction.update({
          where: { id: transaction.id },
          data: { status: data.status },
        });
      return { ok: true };
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleError(error);
  }
}
