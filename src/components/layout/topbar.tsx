"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Logo } from "@/components/ui/logo";
import { useApp } from "@/components/providers/app-provider";
import { categoryLabels } from "@/data/catalog";
import { siteConfig } from "@/config/site";

const pageNames: Record<string, string> = {
  "/": "Beranda",
  "/jelajahi": "Jelajahi",
  "/drama-china": "Drama China",
  "/film": "Film",
  "/musik": "Musik",
  "/favorit": "Favorit",
  "/riwayat": "Riwayat",
  "/langganan": "Langganan",
  "/profil": "Profil akun",
  "/masuk": "Masuk",
  "/daftar": "Daftar",
};

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, setSelected, items } = useApp();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const results = items
    .filter((item) =>
      `${item.title} ${item.artist ?? ""} ${item.album ?? ""} ${item.genres.join(" ")}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .slice(0, 5);
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setSearchOpen(false);
        setNotifications(false);
      }
    };
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", shortcut);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", shortcut);
    };
  }, []);
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          className="icon-button mobile-menu"
          aria-label="Buka navigasi"
          aria-controls="primary-sidebar"
          onClick={onMenu}
        >
          <Icon name="menu" size={23} />
        </button>
        <div className="desktop-breadcrumb">
          <span>
            {pageNames[pathname] ?? siteConfig.name}
            <span className="breadcrumb-dot">.</span>
          </span>
        </div>
        <div className="mobile-logo">
          <Logo />
        </div>
      </div>
      <div className="topbar-actions" ref={ref}>
        <div className="search-box">
          <Icon name="search" size={19} />
          <input
            ref={searchRef}
            aria-label="Cari judul, film, atau musik"
            placeholder="Cari judul, film, atau musik..."
            value={query}
            onFocus={() => setSearchOpen(true)}
            onChange={(event) => {
              setQuery(event.target.value);
              setSearchOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && query.trim()) {
                setSearchOpen(false);
                router.push(`/jelajahi?q=${encodeURIComponent(query)}`);
              }
              if (event.key === "Escape") setSearchOpen(false);
            }}
          />
          <kbd>⌘ K</kbd>
          {searchOpen && query.trim() && (
            <div className="search-results">
              <div className="dropdown-heading">HASIL PENCARIAN</div>
              {results.length ? (
                results.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSelected(item);
                      setSearchOpen(false);
                    }}
                  >
                    <Icon
                      name={
                        item.type === "MUSIC"
                          ? "music"
                          : item.type === "MOVIE"
                            ? "film"
                            : "clapperboard"
                      }
                      size={19}
                    />
                    <span>
                      <strong>{item.title}</strong>
                      <small>
                        {categoryLabels[item.type]} · {item.year}
                      </small>
                    </span>
                    <Icon name="chevronRight" size={16} />
                  </button>
                ))
              ) : (
                <p className="dropdown-empty">Tidak ada judul yang cocok.</p>
              )}
              <button
                className="search-all"
                onClick={() => {
                  setSearchOpen(false);
                  router.push(`/jelajahi?q=${encodeURIComponent(query)}`);
                }}
              >
                Lihat semua hasil <Icon name="arrowRight" size={15} />
              </button>
            </div>
          )}
        </div>
        <div className="notification-wrap">
          <button
            className={`icon-button notification-button ${notifications ? "selected" : ""}`}
            aria-label="Notifikasi"
            onClick={() => {
              setNotifications(!notifications);
              setSearchOpen(false);
            }}
          >
            <Icon name="bell" size={21} />
            <span className="notification-dot" />
          </button>
          {notifications && (
            <div className="notification-dropdown">
              <div className="dropdown-heading">NOTIFIKASI</div>
              <strong>Selamat datang di {siteConfig.name}!</strong>
              <p>
                Jelajahi cerita baru dan temukan favoritmu. Katalog dan media demo orisinal
                tersedia.
              </p>
              <span className="notification-time">Hari ini</span>
            </div>
          )}
        </div>
        <span className="topbar-divider" />
        <Link href={user ? "/profil" : "/masuk"} className="topbar-account">
          <span className="avatar">
            {user ? user.displayName.slice(0, 1).toUpperCase() : <Icon name="user" size={18} />}
          </span>
          <span>{user ? user.displayName.split(" ")[0] : "Masuk"}</span>
          <Icon name="chevronDown" size={15} />
        </Link>
      </div>
      <span className="sr-only">{pageNames[pathname] ?? siteConfig.name}</span>
    </header>
  );
}
