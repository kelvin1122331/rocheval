"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, json } from "@/lib/api-client";
import { useApp } from "@/components/providers/app-provider";
import { Icon, type IconName } from "@/components/ui/icon";
import { Logo } from "@/components/ui/logo";
import { UsersPanel } from "./users-panel";
import { SubscriptionsPanel } from "./subscriptions-panel";
import { MediaPanel } from "./media-panel";
import { CommentsPanel } from "./comments-panel";
import { AuditPanel, actionNames } from "./audit-panel";
import { SettingsPanel } from "./settings-panel";
import { date, Empty } from "./admin-shared";
import { siteConfig } from "@/config/site";

type Tab =
  | "dashboard"
  | "users"
  | "subscriptions"
  | "drama"
  | "film"
  | "music"
  | "comments"
  | "audit"
  | "settings";
const tabs: { id: Tab; label: string; icon: IconName }[] = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard" },
  { id: "users", label: "Manajemen Pengguna", icon: "users" },
  { id: "subscriptions", label: "Manajemen Langganan", icon: "crown" },
  { id: "drama", label: "Manajemen Drama China", icon: "clapperboard" },
  { id: "film", label: "Manajemen Film", icon: "film" },
  { id: "music", label: "Manajemen Musik", icon: "music" },
  { id: "comments", label: "Manajemen Komentar", icon: "comment" },
  { id: "audit", label: "Riwayat Aktivitas", icon: "history" },
  { id: "settings", label: "Pengaturan", icon: "settings" },
];
type Stats = {
  users: number;
  blocked: number;
  subscribers: number;
  drama: number;
  film: number;
  music: number;
  comments: number;
};
type Log = { id: string; actorUsername: string; action: string; createdAt: string };
const stats = [
  { key: "users", label: "Total pengguna", icon: "users", tab: "users" },
  { key: "subscribers", label: "Langganan aktif", icon: "crown", tab: "subscriptions" },
  { key: "blocked", label: "Akun diblokir", icon: "ban", tab: "users" },
  { key: "drama", label: "Drama China", icon: "clapperboard", tab: "drama" },
  { key: "film", label: "Film", icon: "film", tab: "film" },
  { key: "music", label: "Musik", icon: "music", tab: "music" },
] as const;
export function AdminDashboard({ initialForce }: { initialForce: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const { user, setUser } = useApp();
  const [force, setForce] = useState(initialForce);
  const [sidebar, setSidebar] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [overview, setOverview] = useState<{ stats: Stats; audit: Log[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const tab = (tabs.find((item) => item.id === params.get("tab"))?.id ?? "dashboard") as Tab;
  const notify = useCallback((text: string, failed = false) => {
    if (failed) {
      setError(text);
      setMessage("");
    } else {
      setMessage(text);
      setError("");
    }
  }, []);
  const navigate = (next: Tab) => {
    if (force && next !== "settings") return;
    setSidebar(false);
    setError("");
    setMessage("");
    router.replace(next === "dashboard" ? "/admin" : `/admin?tab=${next}`, { scroll: false });
  };
  useEffect(() => {
    if (force) return;
    let active = true;
    setLoading(true);
    api<{ stats: Stats; audit: Log[] }>("/api/admin/status")
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((issue) => {
        if (active) setError(issue instanceof Error ? issue.message : "Dashboard tidak tersedia.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [force, tab]);
  async function logout() {
    try {
      await api("/api/auth/logout", json("POST"));
      setUser(null);
      router.replace("/masuk");
      router.refresh();
    } catch (issue) {
      notify(issue instanceof Error ? issue.message : "Logout gagal.", true);
    }
  }
  return (
    <div className="admin-shell">
      <button
        className={`admin-backdrop ${sidebar ? "visible" : ""}`}
        aria-label="Tutup navigasi admin"
        onClick={() => setSidebar(false)}
      />
      <aside className={`admin-sidebar ${sidebar ? "open" : ""}`}>
        <div className="admin-sidebar-brand">
          <Logo />
          <button
            className="icon-button admin-sidebar-close"
            aria-label="Tutup navigasi admin"
            onClick={() => setSidebar(false)}
          >
            <Icon name="x" />
          </button>
        </div>
        <p className="admin-nav-caption">ADMINISTRATION</p>
        <nav aria-label="Navigasi admin">
          {tabs.map((item) => (
            <button
              key={item.id}
              className={`admin-nav-link ${tab === item.id && !force ? "active" : ""}`}
              disabled={force && item.id !== "settings"}
              onClick={() => navigate(item.id)}
              aria-current={tab === item.id && !force ? "page" : undefined}
            >
              <Icon name={item.icon} size={19} />
              <span>{item.label}</span>
              {tab === item.id && !force && <span className="nav-active-dot" />}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <Link href="/" className="admin-nav-link">
            <Icon name="arrowLeft" size={19} />
            <span>Kembali ke situs</span>
          </Link>
          <button className="admin-nav-link admin-logout" onClick={() => void logout()}>
            <Icon name="logout" size={19} />
            <span>Logout</span>
          </button>
          <div className="admin-profile">
            <span className="avatar">A</span>
            <span>
              <strong>{user?.displayName ?? "Admin"}</strong>
              <small>@{user?.username ?? "—"}</small>
            </span>
            <Icon name="shield" size={18} />
          </div>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <button
              className="icon-button admin-menu"
              aria-label="Buka navigasi admin"
              onClick={() => setSidebar(true)}
            >
              <Icon name="menu" size={23} />
            </button>
            <span>
              Panel administrasi <span className="breadcrumb-dot">.</span>
            </span>
          </div>
          <Link href="/" className="text-button">
            Lihat situs <Icon name="arrowRight" size={16} />
          </Link>
        </header>
        <main id="main-content" className="admin-content">
          <div className="admin-page-heading">
            <div>
              <span className="eyebrow">{siteConfig.name} · ADMIN</span>
              <h1>
                {force
                  ? "Keamanan akun"
                  : (tabs.find((item) => item.id === tab)?.label ?? "Dashboard")}
                <span>.</span>
              </h1>
              <p>
                {force
                  ? "Selesaikan perubahan password untuk membuka panel administrasi."
                  : tab === "dashboard"
                    ? `Selamat datang, ${user?.displayName ?? "Admin"}. Kelola platform dari satu tempat.`
                    : "Kelola data, akses, dan aktivitas platform secara terpusat."}
              </p>
            </div>
            {!force && (
              <button
                className="button button-secondary"
                onClick={() => {
                  setOverview(null);
                  setLoading(true);
                  api<{ stats: Stats; audit: Log[] }>("/api/admin/status")
                    .then(setOverview)
                    .catch((issue) =>
                      notify(
                        issue instanceof Error ? issue.message : "Dashboard tidak tersedia.",
                        true,
                      ),
                    )
                    .finally(() => setLoading(false));
                }}
              >
                <Icon name="refresh" size={17} />
                Segarkan
              </button>
            )}
          </div>
          {message && (
            <p className="success-message admin-alert" role="status">
              <Icon name="checkCircle" size={19} />
              {message}
            </p>
          )}
          {error && (
            <p className="form-error admin-alert" role="alert">
              <Icon name="info" size={19} />
              {error}
            </p>
          )}
          {force ? (
            <SettingsPanel
              notify={notify}
              force
              onPassword={() => {
                setForce(false);
                router.replace("/admin");
              }}
            />
          ) : (
            <>
              {tab === "dashboard" && (
                <>
                  <div className="admin-stats">
                    {stats.map((item) => (
                      <button
                        key={item.key}
                        className="admin-stat"
                        onClick={() => navigate(item.tab)}
                      >
                        <span className="admin-stat-icon">
                          <Icon name={item.icon} size={22} />
                        </span>
                        <span>
                          <small>{item.label}</small>
                          <strong>{loading ? "—" : (overview?.stats[item.key] ?? 0)}</strong>
                        </span>
                        <Icon name="chevronRight" size={18} />
                      </button>
                    ))}
                  </div>
                  <section className="admin-card">
                    <div className="admin-card-heading">
                      <div>
                        <h2>Aktivitas terbaru</h2>
                        <p>Semua perubahan penting tercatat bersama admin dan waktu.</p>
                      </div>
                      <button className="text-button" onClick={() => navigate("audit")}>
                        Lihat semua <Icon name="arrowRight" size={16} />
                      </button>
                    </div>
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Waktu</th>
                            <th>Admin</th>
                            <th>Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {overview?.audit.map((item) => (
                            <tr key={item.id}>
                              <td>{date(item.createdAt)}</td>
                              <td>@{item.actorUsername}</td>
                              <td>{actionNames[item.action] ?? item.action}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!loading && !overview?.audit.length && <Empty text="Belum ada aktivitas." />}
                      {loading && <p className="muted admin-loading">Memuat aktivitas…</p>}
                    </div>
                  </section>
                </>
              )}
              {tab === "users" && <UsersPanel notify={notify} />}{" "}
              {tab === "subscriptions" && <SubscriptionsPanel notify={notify} />}{" "}
              {tab === "drama" && <MediaPanel key="drama" type="DRAMA" notify={notify} />}{" "}
              {tab === "film" && <MediaPanel key="film" type="MOVIE" notify={notify} />}{" "}
              {tab === "music" && <MediaPanel key="music" type="MUSIC" notify={notify} />}{" "}
              {tab === "comments" && <CommentsPanel notify={notify} />}{" "}
              {tab === "audit" && <AuditPanel notify={notify} />}{" "}
              {tab === "settings" && <SettingsPanel notify={notify} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
