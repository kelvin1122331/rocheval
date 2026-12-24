"use client";
import { useCallback, useEffect, useState } from "react";
import { api, json } from "@/lib/api-client";
import { Modal } from "@/components/ui/modal";
import { Icon } from "@/components/ui/icon";
import { useApp } from "@/components/providers/app-provider";
import { Badge, date, Empty, Pager, Search } from "./admin-shared";

type Subscription = {
  id: string;
  plan: { name: string };
  status: string;
  startsAt: string;
  endsAt: string | null;
};
type User = {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: string;
  createdAt: string;
  blockedAt: string | null;
  blockedReason: string | null;
  subscriptions: Subscription[];
};
export function UsersPanel({ notify }: { notify: (message: string, error?: boolean) => void }) {
  const { user: currentUser } = useApp();
  const [items, setItems] = useState<User[]>([]);
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<User | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ users: User[]; pages: number }>(
        `/api/admin/users?q=${encodeURIComponent(query)}&state=${state}&page=${page}`,
      );
      setItems(data.users);
      setPages(data.pages);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Pengguna tidak tersedia.", true);
    } finally {
      setLoading(false);
    }
  }, [query, state, page, notify]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 200);
    return () => clearTimeout(timer);
  }, [load]);
  async function open(user: User) {
    try {
      const data = await api<{ user: User }>(`/api/admin/users/${user.id}`);
      setDetail(data.user);
      setReason("");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Detail tidak tersedia.", true);
    }
  }
  async function block(user: User) {
    setBusy(true);
    try {
      await api(`/api/admin/users/${user.id}`, json("PATCH", { blocked: !user.blockedAt, reason }));
      notify(user.blockedAt ? "Akun dibuka kembali." : "Akun diblokir dan semua sesi dicabut.");
      setDetail(null);
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Status tidak dapat diubah.", true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="admin-toolbar">
        <Search
          value={query}
          onChange={(value) => {
            setQuery(value);
            setPage(1);
          }}
          placeholder="Cari username, email, atau nama"
        />
        <select
          aria-label="Filter status pengguna"
          value={state}
          onChange={(event) => {
            setState(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua status</option>
          <option value="active">Aktif</option>
          <option value="blocked">Diblokir</option>
        </select>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Pengguna</th>
              <th>Registrasi</th>
              <th>Langganan</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {items.map((user) => (
              <tr key={user.id}>
                <td>
                  <strong>{user.displayName}</strong>
                  <small>
                    @{user.username} · {user.email}
                  </small>
                </td>
                <td>{date(user.createdAt)}</td>
                <td>{user.subscriptions[0]?.plan.name ?? "Tidak aktif"}</td>
                <td>
                  <Badge value={user.blockedAt ? "Diblokir" : user.role} />
                </td>
                <td>
                  <button className="button button-secondary" onClick={() => void open(user)}>
                    <Icon name="eye" size={16} />
                    Detail
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !items.length && <Empty text="Tidak ada pengguna yang cocok." />}
        {loading && <p className="muted admin-loading">Memuat pengguna…</p>}
      </div>
      <Pager page={page} pages={pages} onChange={setPage} />
      {detail && (
        <Modal title="Detail pengguna" onClose={() => setDetail(null)}>
          <div className="admin-modal">
            <span className="eyebrow">MANAJEMEN PENGGUNA</span>
            <h2>{detail.displayName}</h2>
            <p className="muted">
              @{detail.username} · {detail.email}
            </p>
            <div className="admin-detail-grid">
              <div>
                <small>Terdaftar</small>
                <strong>{date(detail.createdAt)}</strong>
              </div>
              <div>
                <small>Status</small>
                <strong>{detail.blockedAt ? "Diblokir" : "Aktif"}</strong>
              </div>
            </div>
            {detail.blockedReason && <p className="form-error">Alasan: {detail.blockedReason}</p>}
            <h3>Riwayat langganan</h3>
            {detail.subscriptions.length ? (
              detail.subscriptions.map((item) => (
                <p key={item.id}>
                  {item.plan.name} · <Badge value={item.status} /> · {date(item.startsAt)} –{" "}
                  {item.endsAt ? date(item.endsAt) : "Permanen"}
                </p>
              ))
            ) : (
              <p className="muted">Belum ada riwayat langganan.</p>
            )}
            {detail.id !== currentUser?.id && (
              <>
                <label>
                  Alasan (opsional)
                  <input
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    maxLength={500}
                  />
                </label>
                <button
                  className={`button ${detail.blockedAt ? "button-primary" : "button-danger"}`}
                  disabled={busy}
                  onClick={() => void block(detail)}
                >
                  <Icon name={detail.blockedAt ? "check" : "ban"} size={18} />
                  {detail.blockedAt ? "Buka blokir" : "Blokir akun"}
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
