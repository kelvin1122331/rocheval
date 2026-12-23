"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/components/providers/app-provider";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { sessionFetch } from "@/lib/auth/client-session";
import { ContentShortcuts } from "@/components/admin/content-shortcuts";

export function ProfileContent() {
  const { user, setUser } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const notify = useToast();
  if (!user)
    return (
      <div className="page-content">
        <div className="page-heading">
          <span className="eyebrow">
            <Icon name="user" size={17} />
            AKUN
          </span>
          <h1>Profil akun.</h1>
          <p>Semua tentangmu, di satu tempat.</p>
        </div>
        <div className="empty-state">
          <div className="empty-icon">
            <Icon name="user" size={34} />
          </div>
          <h2>Masuk untuk mengelola profil.</h2>
          <p>Daftar atau masuk untuk menyimpan identitasmu dengan aman.</p>
          <Link href="/masuk?next=/profil" className="button button-primary">
            Masuk <Icon name="arrowRight" size={17} />
          </Link>
        </div>
      </div>
    );
  async function logout() {
    setLoading(true);
    try {
      const response = await sessionFetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      setUser(null);
      router.push("/");
      router.refresh();
      notify("Berhasil keluar dari akun.");
    } catch {
      setError("Tidak dapat keluar. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setLoading(true);
    setError("");
    try {
      const response = await sessionFetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: data.get("displayName") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setUser(result.user);
      notify("Profil berhasil diperbarui.");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="page-content">
      <div className="page-heading">
        <span className="eyebrow">
          <Icon name="user" size={17} />
          AKUN
        </span>
        <h1>Profil akun.</h1>
        <p>Semua tentangmu, di satu tempat.</p>
      </div>
      <div className="profile-card">
        <div className="profile-header">
          <span className="avatar avatar-large">{user.displayName.slice(0, 1).toUpperCase()}</span>
          <div>
            <h2>{user.displayName}</h2>
            <p>
              @{user.username} · {user.role === "ADMIN" ? "Admin" : "Pengguna"}
            </p>
          </div>
        </div>
        <form onSubmit={save}>
          <label>
            Nama tampilan
            <input
              name="displayName"
              defaultValue={user.displayName}
              minLength={2}
              maxLength={60}
              required
            />
          </label>
          <label>
            Email
            <input value={user.email} disabled />
          </label>
          <label>
            Username
            <input value={user.username} disabled />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button button-primary" disabled={loading}>
            Simpan perubahan
          </button>
        </form>
        <button className="text-button logout-button" onClick={logout} disabled={loading}>
          <Icon name="logout" size={18} />
          Keluar dari akun
        </button>
      </div>
      {user.role === "ADMIN" && (
        <section className="profile-card profile-admin-card">
          <div className="profile-admin-heading">
            <div>
              <h2>Pengaturan admin</h2>
              <p>Khusus akun admin: kelola dan tambahkan konten dari satu tempat.</p>
            </div>
            <Icon name="shield" size={25} />
          </div>
          {user.mustChangePassword ? (
            <>
              <p className="muted">
                Ganti password admin terlebih dahulu untuk membuka manajemen konten.
              </p>
              <Link href="/admin?force=1" className="button button-primary">
                Ganti password admin <Icon name="arrowRight" size={17} />
              </Link>
            </>
          ) : (
            <>
              <Link href="/admin?tab=settings" className="text-button">
                Buka pengaturan admin <Icon name="arrowRight" size={16} />
              </Link>
              <ContentShortcuts />
            </>
          )}
        </section>
      )}
    </div>
  );
}
