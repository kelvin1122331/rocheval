"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { date, Empty, Pager, Search } from "./admin-shared";

type Log = {
  id: string;
  actorUsername: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
};
export const actionNames: Record<string, string> = {
  ADMIN_LOGIN: "Login admin",
  ADMIN_LOGOUT: "Logout admin",
  ADMIN_PROFILE_UPDATE: "Ubah informasi admin",
  PLAN_PRICE_UPDATE: "Ubah harga paket",
  ADMIN_PASSWORD_CHANGE: "Ganti password admin",
  USER_BLOCK: "Blokir akun",
  USER_UNBLOCK: "Buka blokir",
  SUBSCRIPTION_GRANT: "Pemberian langganan",
  SUBSCRIPTION_CUSTOM: "Langganan custom",
  SUBSCRIPTION_EXTEND: "Perpanjangan",
  SUBSCRIPTION_REVOKE: "Pencabutan langganan",
  CONTENT_CREATE: "Tambah konten",
  CONTENT_UPDATE: "Edit konten",
  CONTENT_DELETE: "Hapus konten",
  EPISODE_CREATE: "Tambah episode",
  EPISODE_UPDATE: "Edit episode",
  EPISODE_DELETE: "Hapus episode",
  COMMENT_HIDE: "Sembunyikan komentar",
  COMMENT_RESTORE: "Tampilkan komentar",
  COMMENT_DELETE: "Hapus komentar",
  MEDIA_UPLOAD: "Upload media",
  SETTINGS_UPDATE: "Ubah pengaturan",
};
export function AuditPanel({ notify }: { notify: (message: string, error?: boolean) => void }) {
  const [items, setItems] = useState<Log[]>([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ logs: Log[]; pages: number }>(
        `/api/admin/audit?q=${encodeURIComponent(query)}&page=${page}`,
      );
      setItems(data.logs);
      setPages(data.pages);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Riwayat tidak tersedia.", true);
    } finally {
      setLoading(false);
    }
  }, [query, page, notify]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 200);
    return () => clearTimeout(timer);
  }, [load]);
  return (
    <>
      <div className="admin-toolbar">
        <Search
          value={query}
          onChange={(value) => {
            setQuery(value);
            setPage(1);
          }}
          placeholder="Cari admin, aksi, atau ID"
        />
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Admin</th>
              <th>Aksi</th>
              <th>Target / detail</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{date(item.createdAt)}</td>
                <td>@{item.actorUsername}</td>
                <td>
                  <strong>{actionNames[item.action] ?? item.action}</strong>
                </td>
                <td>
                  {item.targetType} · {item.targetId ?? "—"}
                  <small>
                    {item.details
                      ? Object.entries(item.details)
                          .filter(([, value]) => value !== null)
                          .map(
                            ([key, value]) =>
                              `${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`,
                          )
                          .join(" · ")
                      : "—"}
                  </small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !items.length && <Empty text="Belum ada aktivitas yang cocok." />}
        {loading && <p className="muted admin-loading">Memuat riwayat…</p>}
      </div>
      <Pager page={page} pages={pages} onChange={setPage} />
    </>
  );
}
