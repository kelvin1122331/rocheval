"use client";
import { useCallback, useEffect, useState } from "react";
import { api, json } from "@/lib/api-client";
import { Icon } from "@/components/ui/icon";
import { Badge, date, Empty, Pager, Search } from "./admin-shared";

type Comment = {
  id: string;
  body: string;
  status: string;
  createdAt: string;
  user: { username: string };
  media: { title: string };
};
export function CommentsPanel({ notify }: { notify: (message: string, error?: boolean) => void }) {
  const [items, setItems] = useState<Comment[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ comments: Comment[]; pages: number }>(
        `/api/admin/comments?q=${encodeURIComponent(query)}&status=${status}&page=${page}`,
      );
      setItems(data.comments);
      setPages(data.pages);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Komentar tidak tersedia.", true);
    } finally {
      setLoading(false);
    }
  }, [query, status, page, notify]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 200);
    return () => clearTimeout(timer);
  }, [load]);
  async function moderate(item: Comment, next: string) {
    if (next === "DELETED" && !window.confirm("Hapus komentar ini?")) return;
    try {
      await api(`/api/admin/comments/${item.id}`, json("PATCH", { status: next }));
      notify(
        next === "DELETED"
          ? "Komentar dihapus."
          : next === "HIDDEN"
            ? "Komentar disembunyikan."
            : "Komentar ditampilkan.",
      );
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Moderasi gagal.", true);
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
          placeholder="Cari isi, penulis, atau judul"
        />
        <select
          aria-label="Filter status komentar"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua (kecuali terhapus)</option>
          <option value="VISIBLE">Tampil</option>
          <option value="HIDDEN">Disembunyikan</option>
          <option value="DELETED">Dihapus</option>
        </select>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Komentar</th>
              <th>Penulis / judul</th>
              <th>Waktu</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td className="admin-comment-body">{item.body}</td>
                <td>
                  <strong>@{item.user.username}</strong>
                  <small>{item.media.title}</small>
                </td>
                <td>{date(item.createdAt)}</td>
                <td>
                  <Badge value={item.status} />
                </td>
                <td>
                  <div className="admin-row-actions">
                    {item.status !== "DELETED" && (
                      <>
                        <button
                          className="button button-secondary"
                          onClick={() =>
                            void moderate(item, item.status === "VISIBLE" ? "HIDDEN" : "VISIBLE")
                          }
                        >
                          {item.status === "VISIBLE" ? "Sembunyikan" : "Tampilkan"}
                        </button>
                        <button
                          className="button button-danger"
                          aria-label="Hapus komentar"
                          onClick={() => void moderate(item, "DELETED")}
                        >
                          <Icon name="trash" size={17} />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !items.length && <Empty text="Tidak ada komentar yang cocok." />}
        {loading && <p className="muted admin-loading">Memuat komentar…</p>}
      </div>
      <Pager page={page} pages={pages} onChange={setPage} />
    </>
  );
}
