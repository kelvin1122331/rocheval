import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createHmac } from "node:crypto";
import { env } from "@/config/env";
import { getPrisma } from "@/lib/db";
import { apiRequireUser } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/auth/security";
import { getPlan, subscriptionSummary } from "@/lib/subscriptions";
import { AppError, handleError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await apiRequireUser();
    const { planSlug } = z.object({ planSlug: z.string().min(1) }).parse(await request.json());
    const plan = await getPlan(planSlug);
    if ((await subscriptionSummary(user.id)).lifetime)
      throw new AppError("Akun sudah memiliki langganan permanen.", 409);
    if (env.PAYMENT_MODE === "demo") {
      const transaction = await getPrisma().paymentTransaction.create({
        data: {
          userId: user.id,
          planId: plan.id,
          amount: plan.price,
          currency: plan.currency,
          status: "DEMO",
          provider: "demo",
          demo: true,
        },
      });
      return NextResponse.json(
        {
          transaction,
          demo: true,
          message: "Mode DEMO: tidak ada uang ditagihkan dan akses premium tidak diaktifkan.",
        },
        { status: 201 },
      );
    }
    if (
      env.PAYMENT_MODE !== "gateway" ||
      !env.PAYMENT_CHECKOUT_URL ||
      !env.PAYMENT_API_KEY ||
      !env.PAYMENT_WEBHOOK_SECRET
    )
      throw new AppError(
        "Gateway pembayaran belum dikonfigurasi; tidak ada transaksi yang dibuat.",
        503,
      );
    const transaction = await getPrisma().paymentTransaction.create({
      data: {
        userId: user.id,
        planId: plan.id,
        amount: plan.price,
        currency: plan.currency,
        provider: env.PAYMENT_PROVIDER,
        status: "PENDING",
        demo: false,
      },
    });
    const body = JSON.stringify({
      reference: transaction.id,
      amount: plan.price,
      currency: plan.currency,
      plan: plan.slug,
    });
    const signature = createHmac("sha256", env.PAYMENT_API_KEY).update(body).digest("hex");
    const response = await fetch(env.PAYMENT_CHECKOUT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.PAYMENT_API_KEY}`,
        "X-Nova-Signature": signature,
      },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      await getPrisma().paymentTransaction.update({
        where: { id: transaction.id },
        data: { status: "FAILED" },
      });
      throw new AppError("Gateway tidak dapat membuat checkout.", 502);
    }
    const data = await response.json();
    if (typeof data.url !== "string" || !/^https:\/\//.test(data.url)) {
      await getPrisma().paymentTransaction.update({
        where: { id: transaction.id },
        data: { status: "FAILED" },
      });
      throw new AppError("Respons checkout tidak valid.", 502);
    }
    const checkout = await getPrisma().paymentTransaction.update({
      where: { id: transaction.id },
      data: {
        checkoutUrl: data.url,
        providerReference: typeof data.reference === "string" ? data.reference : null,
      },
    });
    return NextResponse.json(
      { transaction: checkout, demo: false, checkoutUrl: checkout.checkoutUrl },
      { status: 201 },
    );
  } catch (error) {
    return handleError(error);
  }
}
