"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import { Icon } from "@/components/ui/icon";
import { sessionHeaders } from "@/lib/auth/client-session";
import {
  formatBytes,
  uploadAccept,
  uploadExtensions,
  uploadHints,
  uploadLimits,
} from "@/config/uploads";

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
export type UploadResult = {
  url: string;
  mimeType: string;
  originalName: string;
  size?: number;
  duration?: number | null;
};
export function Upload({
  kind,
  onChange,
  onError,
  label,
  value,
}: {
  kind: "images" | "video" | "audio";
  onChange: (value: UploadResult) => void;
  onError: (message: string) => void;
  label: string;
  value?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sent, setSent] = useState(0);
  const [total, setTotal] = useState(0);
  const [name, setName] = useState("");
  const [size, setSize] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<XMLHttpRequest | null>(null);

  function cancel(event: React.MouseEvent) {
    event.stopPropagation();
    requestRef.current?.abort();
    requestRef.current = null;
    setLoading(false);
    setProgress(0);
    setSent(0);
  }

  function validate(file: File) {
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const allowedTypes = uploadAccept[kind].split(",");
    if (!allowedTypes.includes(file.type) && !uploadExtensions[kind].includes(extension)) {
      const list = uploadExtensions[kind].map((item) => `.${item}`).join(", ");
      return `Format ${extension ? `.${extension}` : "file"} tidak didukung. Gunakan ${list}.`;
    }
    const limit = uploadLimits[kind] * 1024 * 1024;
    if (file.size > limit)
      return `Ukuran file ${formatBytes(file.size)} melebihi batas ${
        uploadLimits[kind] >= 1024 ? "1 GB" : `${uploadLimits[kind]} MB`
      }.`;
    return "";
  }

  function upload(file?: File) {
    if (!file) return;
    const problem = validate(file);
    if (problem) {
      onError(problem);
      return;
    }
    setLoading(true);
    setProgress(0);
    setSent(0);
    setTotal(file.size);
    onError("");
    const request = new XMLHttpRequest();
    requestRef.current = request;
    request.open(
      "POST",
      `/api/admin/upload?kind=${kind}&name=${encodeURIComponent(file.name)}&type=${encodeURIComponent(file.type)}`,
    );
    sessionHeaders("/api/admin/upload").forEach((header, key) =>
      request.setRequestHeader(key, header),
    );
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      setSent(event.loaded);
      setTotal(event.total);
      setProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      setLoading(false);
      requestRef.current = null;
      try {
        const data = JSON.parse(request.responseText || "{}") as UploadResult & { error?: string };
        if (request.status >= 400 || !data.url) throw new Error(data.error ?? "Upload gagal.");
        setName(data.originalName ?? file.name);
        setSize(data.size ?? file.size);
        setProgress(100);
        onChange(data);
      } catch (error) {
        setProgress(0);
        onError(error instanceof Error ? error.message : "Upload gagal.");
      }
    };
    request.onerror = () => {
      setLoading(false);
      requestRef.current = null;
      setProgress(0);
      setSent(0);
      onError("Upload gagal. Periksa koneksi lalu coba lagi.");
    };
    request.onabort = () => {
      setLoading(false);
      setProgress(0);
      setSent(0);
    };
    request.send(file);
  }

  return (
    <div
      className={`admin-upload ${loading ? "is-loading" : ""} ${name ? "is-done" : ""}`}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept={uploadAccept[kind]}
        disabled={loading}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          upload(file);
        }}
      />
      {kind === "images" && value ? (
        <Image
          src={value}
          alt=""
          width={40}
          height={40}
          unoptimized
          className="admin-upload-thumb"
        />
      ) : (
        <Icon
          name={loading ? "loader" : name ? "checkCircle" : "upload"}
          size={21}
          className={loading ? "spin" : undefined}
        />
      )}
      <span className="admin-upload-text">
        <strong>
          {loading ? `Mengunggah… ${progress}%` : name ? "File siap digunakan" : label}
        </strong>
        <small>
          {loading
            ? `${formatBytes(sent)} dari ${formatBytes(total)}`
            : name
              ? `${name} · ${formatBytes(size)}`
              : uploadHints[kind]}
        </small>
        {loading && (
          <span className="admin-upload-progress" aria-hidden="true">
            <span style={{ width: `${progress}%` }} />
          </span>
        )}
      </span>
      {loading ? (
        <button type="button" className="button button-secondary" onClick={cancel}>
          Batal
        </button>
      ) : (
        <button type="button" className="button button-secondary">
          {name ? "Ganti file" : "Pilih file"}
        </button>
      )}
    </div>
  );
}
