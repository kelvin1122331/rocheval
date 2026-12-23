import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { calculateWindow } from "@/lib/subscriptions";
import { plans } from "@/config/plans";
import { verifyPaymentSignature } from "@/lib/payments";
import { commentSchema } from "@/lib/comments";

const now = new Date("2026-12-22T00:00:00.000Z");
const day = 86_400_000;
describe("langganan", () => {
  it("harga dan durasi paket sesuai spesifikasi", () => {
    expect(plans.map((plan) => [plan.name, plan.price, plan.durationDays])).toEqual([
      ["3 Hari", 6000, 3],
      ["1 Minggu", 32000, 7],
      ["1 Bulan", 80000, 30],
      ["1 Tahun", 1800000, 365],
      ["Permanen", 5000000, null],
    ]);
  });
  it("mulai sekarang jika tidak ada langganan aktif", () => {
    const window = calculateWindow(plans[0], now);
    expect(window.startsAt).toEqual(now);
    expect(window.endsAt).toEqual(new Date(now.getTime() + 3 * day));
  });
  it("menumpuk setelah tanggal akhir terjauh", () => {
    const end = new Date(now.getTime() + 7 * day);
    const window = calculateWindow(plans[1], now, [new Date(now.getTime() - day), end]);
    expect(window.startsAt).toEqual(end);
    expect(window.endsAt).toEqual(new Date(end.getTime() + 7 * day));
  });
  it("permanen tidak memiliki tanggal akhir", () => {
    expect(calculateWindow(plans[4], now, [new Date(now.getTime() + day)])).toEqual({
      startsAt: now,
      endsAt: null,
    });
  });
  it("menolak durasi tidak valid", () => {
    expect(() => calculateWindow({ durationDays: 0, lifetime: false }, now)).toThrow();
  });
});
describe("pembayaran dan komentar", () => {
  it("verifikasi tanda tangan HMAC dan menolak perubahan payload", () => {
    const body = '{"reference":"abc"}';
    const signature = createHmac("sha256", "test-secret").update(body).digest("hex");
    expect(verifyPaymentSignature(body, signature, "test-secret")).toBe(true);
    expect(verifyPaymentSignature(`${body} `, signature, "test-secret")).toBe(false);
    expect(verifyPaymentSignature(body, "invalid", "test-secret")).toBe(false);
  });
  it("komentar wajib tidak kosong dan dibatasi 1000 karakter", () => {
    expect(commentSchema.safeParse({ body: "   " }).success).toBe(false);
    expect(commentSchema.safeParse({ body: "x".repeat(1001) }).success).toBe(false);
    expect(commentSchema.parse({ body: "  bagus  " }).body).toBe("bagus");
  });
});
