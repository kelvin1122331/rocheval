"use client";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { api } from "@/lib/api-client";

export const date = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Jakarta",
      }).format(new Date(value))
    : "—";
export const statusNames: Record<string, string> = {
  ACTIVE: "Aktif",
  CANCELED: "Dicabut",
  EXPIRED: "Kedaluwarsa",
  PAST_DUE: "Tunggakan",
  VISIBLE: "Tampil",
  HIDDEN: "Disembunyikan",
  DELETED: "Dihapus",
  PUBLISHED: "Publik",
  DRAFT: "Draft",
  ARCHIVED: "Arsip",
  ADMIN: "Admin",
  USER: "Pengguna",
};
export function Badge({ value }: { value: string }) {
  return (
    <span
      className={`admin-badge ${["ACTIVE", "VISIBLE", "PUBLISHED", "ADMIN"].includes(value) ? "good" : ["CANCELED", "HIDDEN", "DELETED", "DRAFT"].includes(value) ? "warn" : ""}`}
    >
      {statusNames[value] ?? value}
    </span>
  );
}
export function Search({
  value,
  onChange,
  placeholder = "Cari…",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="admin-search">
      <Icon name="search" size={18} />
      <input
        aria-label={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
export function Pager({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <div className="admin-pager">
      <button
        className="button button-secondary"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Sebelumnya
      </button>
      <span>
        Halaman {page} dari {pages}
      </span>
      <button
        className="button button-secondary"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        Berikutnya
      </button>
    </div>
  );
}
export function Empty({ text }: { text: string }) {
  return (
    <div className="admin-empty">
      <Icon name="info" size={24} />
      <p>{text}</p>
    </div>
  );
}
export function Upload({
  kind,
  onChange,
  onError,
  label,
}: {
  kind: "images" | "video" | "audio";
  onChange: (value: { url: string; mimeType: string; originalName: string }) => void;
  onError: (message: string) => void;
  label: string;
}) {
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  async function upload(file?: File) {
    if (!file) return;
    setLoading(true);
    onError("");
    const data = new FormData();
    data.append("kind", kind);
    data.append("file", file);
    try {
      const result = await api<{ url: string; mimeType: string; originalName: string }>(
        "/api/admin/upload",
        { method: "POST", body: data },
      );
      setName(result.originalName);
      onChange(result);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Upload gagal.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <label className="admin-upload">
      <Icon name={loading ? "loader" : "upload"} size={21} />
      <span>
        <strong>{loading ? "Mengunggah…" : label}</strong>
        <small>
          {name ||
            (kind === "images"
              ? "JPG, PNG, WebP · maksimal 5 MB"
              : kind === "video"
                ? "MP4, WebM, Ogg · maksimal 100 MB"
                : "MP3, Ogg, WAV, M4A, AAC, FLAC · maksimal 30 MB")}
        </small>
      </span>
      <input
        type="file"
        accept={
          kind === "images"
            ? "image/jpeg,image/png,image/webp"
            : kind === "video"
              ? "video/mp4,video/webm,video/ogg"
              : "audio/mpeg,audio/ogg,audio/wav,audio/mp4,audio/aac,audio/flac"
        }
        disabled={loading}
        onChange={(event) => void upload(event.target.files?.[0])}
      />
    </label>
  );
}
