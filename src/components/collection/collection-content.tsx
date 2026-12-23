"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useApp } from "@/components/providers/app-provider";
import { MediaCard } from "@/components/media/media-card";
import { Icon } from "@/components/ui/icon";

export function CollectionContent({ type }: { type: "favorites" | "history" }) {
  const {
    favorites,
    historyEntries,
    history,
    clearHistory,
    items,
    user,
    authReady,
    collectionsLoading,
    refreshCollections,
  } = useApp();
  const isFavorite = type === "favorites";
  useEffect(() => {
    if (user) void refreshCollections();
  }, [user?.id, refreshCollections]); // eslint-disable-line react-hooks/exhaustive-deps
  const favoriteItems = items.filter((item) => favorites.includes(item.id));
  const historyItems = history
    .map((id) => items.find((item) => item.id === id))
    .filter((item) => Boolean(item));
  const displayed = isFavorite ? favoriteItems : historyItems;
  return (
    <div className="page-content">
      <div className="page-heading">
        <span className="eyebrow">
          <Icon name={isFavorite ? "heart" : "history"} size={17} />
          KOLEKSI SAYA
        </span>
        <h1>{isFavorite ? "Cerita favoritmu." : "Riwayatmu."}</h1>
        <p>
          {isFavorite
            ? "Simpan cerita yang kamu suka dan kembali kapan saja."
            : "Lanjutkan video dan musik dari posisi terakhir."}
        </p>
      </div>
      {!authReady || collectionsLoading ? (
        <div className="empty-state">
          <Icon name="loader" size={32} className="spin" />
          <p>Memuat koleksi…</p>
        </div>
      ) : !user ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Icon name={isFavorite ? "heart" : "history"} size={34} />
          </div>
          <h2>Masuk untuk melihat koleksimu.</h2>
          <p>Favorit dan riwayat tersimpan di akunmu, bukan di perangkat.</p>
          <Link
            href={`/masuk?next=${isFavorite ? "/favorit" : "/riwayat"}`}
            className="button button-primary"
          >
            Masuk <Icon name="arrowRight" size={17} />
          </Link>
        </div>
      ) : displayed.length ? (
        <>
          <div className="collection-heading">
            <span>{displayed.length} judul tersimpan di akunmu</span>
            {!isFavorite && (
              <button className="text-button" onClick={() => void clearHistory()}>
                Hapus riwayat
              </button>
            )}
          </div>
          <div className="catalog-grid">
            {displayed.map(
              (item) =>
                item && (
                  <div key={item.id}>
                    <MediaCard item={item} />
                    {!isFavorite &&
                      historyEntries
                        .filter((entry) => entry.mediaId === item.id)
                        .map((entry) => (
                          <Link
                            key={entry.key}
                            href={`/judul/${item.slug}?play=1${entry.episodeId ? `&episode=${entry.episodeId}` : ""}`}
                            className="history-position"
                          >
                            {entry.episode
                              ? `S${entry.episode.season} E${entry.episode.number}`
                              : item.type === "MUSIC"
                                ? "Musik"
                                : "Film"}{" "}
                            ·{" "}
                            {entry.completed
                              ? "Selesai"
                              : `Posisi ${Math.floor(entry.position / 60)}:${String(entry.position % 60).padStart(2, "0")}`}
                          </Link>
                        ))}
                  </div>
                ),
            )}
          </div>
        </>
      ) : (
        <div className="empty-state">
          <div className="empty-icon">
            <Icon name={isFavorite ? "heart" : "history"} size={34} />
          </div>
          <h2>{isFavorite ? "Favoritmu masih kosong." : "Belum ada riwayat."}</h2>
          <p>
            {isFavorite
              ? "Ketuk tanda plus pada judul untuk menyimpannya di sini."
              : "Putar video atau musik untuk menyimpan posisi terakhir."}
          </p>
          <Link href="/jelajahi" className="button button-primary">
            Jelajahi cerita <Icon name="arrowRight" size={17} />
          </Link>
        </div>
      )}
    </div>
  );
}
