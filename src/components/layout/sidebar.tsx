"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/config/site";
import { Logo } from "@/components/ui/logo";
import { Icon, type IconName } from "@/components/ui/icon";
import { useApp } from "@/components/providers/app-provider";

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { user } = useApp();
  const nav = (items: readonly { label: string; href: string; icon: string }[]) =>
    items.map((item) => (
      <Link
        key={item.href}
        href={item.href}
        className={`nav-link ${pathname === item.href ? "active" : ""}`}
        onClick={onClose}
        aria-current={pathname === item.href ? "page" : undefined}
      >
        <Icon name={item.icon as IconName} size={19} />
        <span>{item.label}</span>
        {pathname === item.href && <span className="nav-active-dot" />}
      </Link>
    ));
  return (
    <>
      <button
        className={`sidebar-backdrop ${open ? "visible" : ""}`}
        onClick={onClose}
        aria-label="Tutup navigasi"
      />
      <aside id="primary-sidebar" className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <Logo />
          <button
            className="icon-button sidebar-close"
            onClick={onClose}
            aria-label="Tutup navigasi"
          >
            <Icon name="x" />
          </button>
        </div>
        <nav aria-label="Navigasi utama">
          <div className="nav-group">
            <p className="nav-caption">MENU UTAMA</p>
            {nav(siteConfig.navigation)}
          </div>
          <div className="nav-group">
            <p className="nav-caption">KOLEKSI SAYA</p>
            {nav(siteConfig.collectionNavigation)}
          </div>
          <div className="nav-group">
            <p className="nav-caption">AKUN</p>
            {nav(siteConfig.accountNavigation)}
            {user?.role === "ADMIN" &&
              nav([{ label: "Panel Admin", href: "/admin", icon: "shield" }])}
          </div>
        </nav>
        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon">
              <Icon name="crown" size={21} />
            </div>
            <strong>Lebih banyak yang bisa kamu nikmati.</strong>
            <p>
              Buka semua episode dan film tanpa batas.
              <br />
              Temukan paket Premium.
            </p>
            <Link href="/langganan" onClick={onClose} className="upgrade-button">
              Jelajahi Premium <Icon name="arrowRight" size={15} />
            </Link>
          </div>
          <Link href={user ? "/profil" : "/masuk"} className="sidebar-account" onClick={onClose}>
            <span className="avatar avatar-sidebar">
              {user ? user.displayName.slice(0, 1).toUpperCase() : <Icon name="user" size={18} />}
            </span>
            <span>
              <strong>{user?.displayName ?? "Akun Tamu"}</strong>
              <small>{user ? `@${user.username}` : "Masuk untuk melanjutkan"}</small>
            </span>
            <Icon name="chevronRight" size={17} />
          </Link>
        </div>
      </aside>
    </>
  );
}
