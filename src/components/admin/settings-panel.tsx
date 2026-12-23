"use client";
import { useEffect, useState } from "react";
import { api, json } from "@/lib/api-client";
import { useApp } from "@/components/providers/app-provider";
import { Icon } from "@/components/ui/icon";
import { ContentShortcuts } from "./content-shortcuts";

type Account = {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  role: string;
  mustChangePassword?: boolean;
};
type Settings = { tagline: string; supportEmail: string; announcement: string };
export function SettingsPanel({
  notify,
  force = false,
  onPassword,
}: {
  notify: (message: string, error?: boolean) => void;
  force?: boolean;
  onPassword?: () => void;
}) {
  const { user, setUser } = useApp();
  const [settings, setSettings] = useState<Settings>({
    tagline: "",
    supportEmail: "",
    announcement: "",
  });
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [busy, setBusy] = useState(false);
  const [displayName, setDisplayName] = useState("");
  useEffect(() => {
    if (user) setDisplayName(user.displayName);
  }, [user]);
  useEffect(() => {
    api<{ settings: Settings }>("/api/admin/settings")
      .then((data) => setSettings(data.settings))
      .catch((error) =>
        notify(error instanceof Error ? error.message : "Pengaturan tidak tersedia.", true),
      );
  }, [notify]);
  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/api/admin/settings", json("PATCH", settings));
      notify("Pengaturan disimpan.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Pengaturan gagal disimpan.", true);
    } finally {
      setBusy(false);
    }
  }
  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api<{ user: Account }>(
        "/api/admin/settings",
        json("PATCH", { displayName }),
      );
      setUser(data.user);
      notify("Informasi admin diperbarui.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Informasi tidak dapat disimpan.", true);
    } finally {
      setBusy(false);
    }
  }
  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api<{ user: Account }>("/api/admin/password", json("POST", passwords));
      setUser(data.user);
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      notify("Password berhasil diubah. Sesi lain dicabut.");
      onPassword?.();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Password gagal diubah.", true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="admin-settings">
      <section className="admin-card">
        <div className="admin-card-heading">
          <div>
            <h2>{force ? "Ganti password sebelum melanjutkan" : "Keamanan akun"}</h2>
            <p>
              {force
                ? "Password setup hanya berlaku untuk login pertama. Buat password baru minimal 12 karakter."
                : "Gunakan password unik minimal 12 karakter. Sesi lain dicabut setelah perubahan."}
            </p>
          </div>
          <Icon name="shield" size={26} />
        </div>
        <form className="admin-form" onSubmit={changePassword}>
          <label>
            Password saat ini
            <input
              type="password"
              autoComplete="current-password"
              value={passwords.currentPassword}
              onChange={(event) =>
                setPasswords({ ...passwords, currentPassword: event.target.value })
              }
              required
              maxLength={128}
            />
          </label>
          <label>
            Password baru
            <input
              type="password"
              autoComplete="new-password"
              value={passwords.newPassword}
              onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })}
              minLength={12}
              maxLength={128}
              required
            />
          </label>
          <label>
            Konfirmasi password baru
            <input
              type="password"
              autoComplete="new-password"
              value={passwords.confirmPassword}
              onChange={(event) =>
                setPasswords({ ...passwords, confirmPassword: event.target.value })
              }
              minLength={12}
              maxLength={128}
              required
            />
          </label>
          <button className="button button-primary" disabled={busy}>
            <Icon name="lock" size={18} />
            Ganti password
          </button>
        </form>
      </section>
      {!force && (
        <>
          <section className="admin-card">
            <h2>Informasi admin</h2>
            <div className="admin-detail-grid">
              <div>
                <small>Username</small>
                <strong>@{user?.username}</strong>
              </div>
              <div>
                <small>Email</small>
                <strong>{user?.email}</strong>
              </div>
              <div>
                <small>Nama</small>
                <strong>{user?.displayName}</strong>
              </div>
              <div>
                <small>Peran</small>
                <strong>ADMIN</strong>
              </div>
            </div>
            <form className="admin-form" onSubmit={saveProfile}>
              <label>
                Nama tampilan
                <input
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  minLength={2}
                  maxLength={60}
                  required
                />
              </label>
              <button className="button button-secondary" disabled={busy}>
                Simpan informasi admin
              </button>
            </form>
          </section>
          <section className="admin-card">
            <div className="admin-card-heading">
              <div>
                <h2>Pengaturan aplikasi</h2>
                <p>
                  Hanya pengaturan aman. Kredensial server tidak ditampilkan atau dapat diubah dari
                  sini.
                </p>
              </div>
              <Icon name="settings" size={25} />
            </div>
            <form className="admin-form" onSubmit={saveSettings}>
              <label>
                Tagline
                <input
                  value={settings.tagline}
                  onChange={(event) => setSettings({ ...settings, tagline: event.target.value })}
                  maxLength={160}
                />
              </label>
              <label>
                Email dukungan
                <input
                  type="email"
                  value={settings.supportEmail}
                  onChange={(event) =>
                    setSettings({ ...settings, supportEmail: event.target.value })
                  }
                  maxLength={254}
                />
              </label>
              <label>
                Pengumuman
                <textarea
                  value={settings.announcement}
                  onChange={(event) =>
                    setSettings({ ...settings, announcement: event.target.value })
                  }
                  maxLength={500}
                  rows={3}
                />
              </label>
              <button className="button button-primary" disabled={busy}>
                <Icon name="save" size={18} />
                Simpan pengaturan
              </button>
            </form>
          </section>
          <section className="admin-card admin-content-card">
            <div className="admin-card-heading">
              <div>
                <h2>Manajemen konten</h2>
                <p>
                  Atur atau tambahkan Drama China, film, dan musik langsung dari pengaturan admin.
                </p>
              </div>
              <Icon name="clapperboard" size={25} />
            </div>
            <ContentShortcuts />
          </section>
        </>
      )}
    </div>
  );
}
