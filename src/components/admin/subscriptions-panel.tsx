"use client";
import { useCallback, useEffect, useState } from "react";
import { api, json } from "@/lib/api-client";
import { Icon } from "@/components/ui/icon";
import { Badge, date, Empty, Pager, Search } from "./admin-shared";

type Plan = { slug: string; name: string; price: number };
type Subscription = {
  id: string;
  status: string;
  source: string;
  startsAt: string;
  endsAt: string | null;
  user: { username: string; email: string; displayName: string };
  plan: { name: string };
  grantedByUsername: string | null;
  revokedByUsername: string | null;
  custom: boolean;
};
export function SubscriptionsPanel({
  notify,
}: {
  notify: (message: string, error?: boolean) => void;
}) {
  const [items, setItems] = useState<Subscription[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [plan, setPlan] = useState("3-hari");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<Subscription | null>(null);
  const [days, setDays] = useState(7);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ subscriptions: Subscription[]; plans: Plan[]; pages: number }>(
        `/api/admin/subscriptions?q=${encodeURIComponent(query)}&page=${page}`,
      );
      setItems(data.subscriptions);
      setPlans(data.plans);
      setPrices(Object.fromEntries(data.plans.map((item) => [item.slug, item.price])));
      setPages(data.pages);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Langganan tidak tersedia.", true);
    } finally {
      setLoading(false);
    }
  }, [query, page, notify]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 200);
    return () => clearTimeout(timer);
  }, [load]);
  async function grant(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api(
        "/api/admin/subscriptions",
        json("POST", {
          username,
          planSlug: plan === "custom" ? undefined : plan,
          custom: plan === "custom",
          ...(plan === "custom"
            ? { startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() }
            : {}),
          note,
        }),
      );
      notify("Langganan berhasil diberikan.");
      setNote("");
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Langganan gagal diberikan.", true);
    } finally {
      setBusy(false);
    }
  }
  async function savePrices(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api<{ plans: Plan[] }>(
        "/api/admin/plans",
        json("PATCH", {
          prices: plans.map((item) => ({ slug: item.slug, price: prices[item.slug] })),
        }),
      );
      setPlans(data.plans);
      notify("Harga paket diperbarui.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Harga tidak dapat disimpan.", true);
    } finally {
      setBusy(false);
    }
  }
  async function modify(item: Subscription, type: "extend" | "revoke") {
    if (
      type === "revoke" &&
      !window.confirm(`Cabut semua akses langganan aktif @${item.user.username}?`)
    )
      return;
    setBusy(true);
    try {
      await api(
        `/api/admin/subscriptions/${item.id}`,
        json("PATCH", { action: type, ...(type === "extend" ? { days } : {}), note }),
      );
      notify(type === "extend" ? "Langganan diperpanjang." : "Langganan dicabut.");
      setAction(null);
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Perubahan gagal.", true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="admin-card">
        <div className="admin-card-heading">
          <div>
            <h2>Berikan atau perpanjang akses</h2>
            <p>Paket baru menumpuk setelah akhir aktif/terjadwal; permanen tanpa kedaluwarsa.</p>
          </div>
          <Icon name="crown" size={25} />
        </div>
        <form className="admin-form" onSubmit={grant}>
          <div className="admin-grid">
            <label>
              Username
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="nama_pengguna"
                required
                minLength={3}
                maxLength={24}
              />
            </label>
            <label>
              Paket
              <select value={plan} onChange={(event) => setPlan(event.target.value)}>
                {plans.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name}
                  </option>
                ))}
                <option value="custom">Custom (tanggal mulai dan selesai)</option>
              </select>
            </label>
          </div>
          {plan === "custom" && (
            <div className="admin-grid">
              <label>
                Tanggal mulai
                <input
                  type="datetime-local"
                  value={start}
                  onChange={(event) => setStart(event.target.value)}
                  required
                />
              </label>
              <label>
                Tanggal selesai
                <input
                  type="datetime-local"
                  value={end}
                  onChange={(event) => setEnd(event.target.value)}
                  required
                />
              </label>
            </div>
          )}
          <label>
            Catatan (opsional)
            <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} />
          </label>
          <button className="button button-primary" disabled={busy}>
            <Icon name="plus" size={18} />
            Berikan akses
          </button>
        </form>
      </section>
      <section className="admin-card">
        <div className="admin-card-heading">
          <div>
            <h2>Harga paket</h2>
            <p>Perubahan langsung tampil di halaman langganan; transaksi lama tidak berubah.</p>
          </div>
          <Icon name="settings" size={23} />
        </div>
        <form className="admin-form" onSubmit={savePrices}>
          <div className="admin-grid">
            {plans.map((item) => (
              <label key={item.slug}>
                {item.name} (Rp)
                <input
                  type="number"
                  min={0}
                  max={1000000000}
                  value={prices[item.slug] ?? item.price}
                  onChange={(event) =>
                    setPrices((current) => ({
                      ...current,
                      [item.slug]: Number(event.target.value),
                    }))
                  }
                  required
                />
              </label>
            ))}
          </div>
          <button className="button button-secondary" disabled={busy}>
            Simpan harga paket
          </button>
        </form>
      </section>
      <div className="admin-toolbar">
        <Search
          value={query}
          onChange={(value) => {
            setQuery(value);
            setPage(1);
          }}
          placeholder="Cari username atau email langganan"
        />
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Pengguna</th>
              <th>Paket / sumber</th>
              <th>Mulai / selesai</th>
              <th>Status</th>
              <th>Admin</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>@{item.user.username}</strong>
                  <small>{item.user.email}</small>
                </td>
                <td>
                  {item.custom ? "Custom" : item.plan.name}
                  <small>{item.source}</small>
                </td>
                <td>
                  {date(item.startsAt)}
                  <small>{item.endsAt ? date(item.endsAt) : "Permanen"}</small>
                </td>
                <td>
                  <Badge value={item.status} />
                </td>
                <td>
                  {item.grantedByUsername ?? "—"}
                  {item.revokedByUsername && <small>Dicabut: {item.revokedByUsername}</small>}
                </td>
                <td>
                  <div className="admin-row-actions">
                    {item.status === "ACTIVE" && (
                      <>
                        <button
                          className="button button-secondary"
                          onClick={() => {
                            setAction(item);
                            setDays(7);
                          }}
                          disabled={!item.endsAt}
                        >
                          Perpanjang
                        </button>
                        <button
                          className="button button-danger"
                          onClick={() => void modify(item, "revoke")}
                          disabled={busy}
                        >
                          Cabut
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !items.length && <Empty text="Belum ada riwayat langganan." />}
        {loading && <p className="muted admin-loading">Memuat langganan…</p>}
      </div>
      <Pager page={page} pages={pages} onChange={setPage} />
      {action && (
        <section className="admin-card">
          <h2>Perpanjang @{action.user.username}</h2>
          <form
            className="admin-form"
            onSubmit={(event) => {
              event.preventDefault();
              void modify(action, "extend");
            }}
          >
            <label>
              Jumlah hari
              <input
                type="number"
                min={1}
                max={3650}
                value={days}
                onChange={(event) => setDays(Number(event.target.value))}
                required
              />
            </label>
            <div className="admin-row-actions">
              <button className="button button-primary" disabled={busy}>
                Simpan perpanjangan
              </button>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setAction(null)}
              >
                Batal
              </button>
            </div>
          </form>
        </section>
      )}
    </>
  );
}
