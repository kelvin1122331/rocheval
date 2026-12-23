"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { plans as configuredPlans, formatPrice } from "@/config/plans";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { siteConfig } from "@/config/site";
import { useApp } from "@/components/providers/app-provider";
import { api, json } from "@/lib/api-client";

type Plan = {
  slug: string;
  name: string;
  price: number;
  currency: string;
  interval: string;
  durationDays: number | null;
  lifetime: boolean;
  features: string[];
  description?: string;
  popular?: boolean;
};
type Subscription = {
  id: string;
  status: string;
  startsAt: string;
  endsAt: string | null;
  source: string;
  plan: { name: string };
};
type Transaction = {
  id: string;
  amount: number;
  status: string;
  demo: boolean;
  createdAt: string;
  checkoutUrl: string | null;
  plan: { name: string };
};
type Summary = {
  active: boolean;
  lifetime: boolean;
  current: Subscription | null;
  scheduled: Subscription[];
  subscriptions: Subscription[];
  transactions: Transaction[];
};
const statuses: Record<string, string> = {
  DEMO: "DEMO — tidak ditagihkan",
  PENDING: "Menunggu pembayaran",
  PAID: "Terverifikasi",
  FAILED: "Gagal",
  EXPIRED: "Kedaluwarsa",
  REFUNDED: "Dikembalikan",
  ACTIVE: "Aktif",
  CANCELED: "Dibatalkan",
  PAST_DUE: "Tunggakan",
};
const date = (value: string) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
export function PlansContent() {
  const { user } = useApp();
  const [plans, setPlans] = useState<Plan[]>(configuredPlans);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [mode, setMode] = useState("demo");
  const [selected, setSelected] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    api<{ plans: Plan[]; paymentMode: string }>("/api/plans")
      .then((data) => {
        setPlans(
          data.plans.map((plan) => ({
            ...configuredPlans.find((item) => item.slug === plan.slug),
            ...plan,
          })),
        );
        setMode(data.paymentMode);
      })
      .catch((issue) => setError(issue instanceof Error ? issue.message : "Paket tidak tersedia."));
  }, []);
  useEffect(() => {
    if (user)
      api<Summary>("/api/subscriptions")
        .then(setSummary)
        .catch((issue) =>
          setError(issue instanceof Error ? issue.message : "Status langganan tidak tersedia."),
        );
    else setSummary(null);
  }, [user]);
  async function checkout() {
    if (!selected) return;
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const data = await api<{ message?: string; checkoutUrl?: string }>(
        "/api/payments",
        json("POST", { planSlug: selected.slug }),
      );
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      setMessage(data.message ?? "Transaksi tercatat.");
      if (user) setSummary(await api<Summary>("/api/subscriptions"));
      setSelected(null);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Transaksi tidak dapat dibuat.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="page-content">
      <div className="page-heading centered">
        <span className="eyebrow">
          <Icon name="crown" size={17} />
          {siteConfig.shortName} PREMIUM
        </span>
        <h1>
          Lebih banyak cerita.
          <br />
          Lebih sedikit batasan<span>.</span>
        </h1>
        <p>Pilih pengalaman yang paling cocok untukmu.</p>
      </div>
      <div className="plans-note">
        <Icon name="info" size={18} />
        <p>
          {mode === "demo" ? (
            <>
              <strong>MODE DEMO:</strong> tidak ada uang ditagihkan dan akses premium tidak
              diaktifkan. Transaksi demo hanya dicatat.
            </>
          ) : (
            <>
              Pembayaran diproses melalui gateway terkonfigurasi. Akses aktif setelah pembayaran
              terverifikasi.
            </>
          )}
        </p>
      </div>
      {summary && (
        <div className="subscription-status">
          <Icon name="shield" size={24} />
          <div>
            <strong>
              {summary.active
                ? `Langganan aktif: ${summary.current?.plan.name ?? "Premium"}`
                : "Belum ada langganan aktif"}
            </strong>
            <p>
              {summary.current
                ? summary.current.endsAt
                  ? `Mulai ${date(summary.current.startsAt)} · Berakhir ${date(summary.current.endsAt)}`
                  : `Mulai ${date(summary.current.startsAt)} · Tanpa kedaluwarsa`
                : "Pilih paket di bawah untuk melihat opsi pembayaran."}
            </p>
            {summary.scheduled.map((item) => (
              <p key={item.id}>
                Terjadwal: {item.plan.name} mulai {date(item.startsAt)}
              </p>
            ))}
          </div>
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="success-message" role="status">
          <Icon name="checkCircle" size={19} />
          {message}
        </p>
      )}
      <div className="plans-grid">
        {plans.map((plan) => (
          <article className={`plan-card ${plan.popular ? "plan-popular" : ""}`} key={plan.slug}>
            {plan.popular && (
              <span className="plan-badge">
                <Icon name="sparkles" size={13} />
                PALING POPULER
              </span>
            )}
            <span className="plan-icon">
              <Icon name="crown" size={25} />
            </span>
            <h2>{plan.name}</h2>
            <p>
              {plan.description ??
                (plan.lifetime
                  ? "Sekali akses, tanpa tanggal kedaluwarsa."
                  : `Akses premium selama ${plan.durationDays} hari.`)}
            </p>
            <div className="plan-price">
              {formatPrice(plan.price)}
              <span>/{plan.lifetime ? "selamanya" : `${plan.durationDays} hari`}</span>
            </div>
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}>
                  <Icon name="check" size={17} />
                  {feature}
                </li>
              ))}
            </ul>
            <button
              className={`button ${plan.popular ? "button-primary" : "button-secondary"}`}
              disabled={Boolean(summary?.lifetime)}
              onClick={() => {
                setError("");
                setSelected(plan);
              }}
            >
              {summary?.lifetime ? "Sudah permanen" : "Pilih paket"}
              <Icon name="arrowRight" size={17} />
            </button>
          </article>
        ))}
      </div>
      {summary && summary.transactions.length > 0 && (
        <section className="transaction-section">
          <h2>Riwayat transaksi</h2>
          <div className="transaction-list">
            {summary.transactions.map((transaction) => (
              <article key={transaction.id}>
                <div>
                  <strong>{transaction.plan.name}</strong>
                  <small>{date(transaction.createdAt)}</small>
                </div>
                <span>{formatPrice(transaction.amount)}</span>
                <span
                  className={`transaction-status ${transaction.status === "PAID" ? "paid" : ""}`}
                >
                  {statuses[transaction.status] ?? transaction.status}
                </span>
                {transaction.checkoutUrl && transaction.status === "PENDING" && (
                  <a
                    href={transaction.checkoutUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-button"
                  >
                    Lanjutkan pembayaran
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
      {selected && (
        <Modal title="Konfirmasi paket" onClose={() => setSelected(null)}>
          <div className="simple-modal">
            <span className="empty-icon">
              <Icon name="crown" size={30} />
            </span>
            <h2>Paket {selected.name}</h2>
            <p>
              <strong>{formatPrice(selected.price)}</strong> ·{" "}
              {selected.lifetime ? "tanpa kedaluwarsa" : `${selected.durationDays} hari`}
            </p>
            <p>
              {mode === "demo"
                ? "Ini adalah simulasi. Tidak ada uang ditagihkan dan tidak ada akses premium yang diaktifkan."
                : "Kamu akan diarahkan ke gateway. Akses aktif setelah pembayaran terverifikasi."}
            </p>
            {!user ? (
              <Link href="/masuk?next=/langganan" className="button button-primary">
                Masuk untuk melanjutkan <Icon name="arrowRight" size={17} />
              </Link>
            ) : (
              <button className="button button-primary" disabled={loading} onClick={checkout}>
                {loading
                  ? "Memproses…"
                  : mode === "demo"
                    ? "Buat transaksi DEMO"
                    : "Lanjut ke pembayaran"}
              </button>
            )}
            <button className="text-button" onClick={() => setSelected(null)}>
              Batal
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
