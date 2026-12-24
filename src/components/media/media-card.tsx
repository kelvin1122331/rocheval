"use client";

import Image from "next/image";
import Link from "next/link";
import { type MediaItem, categoryLabels } from "@/data/catalog";
import { Icon } from "@/components/ui/icon";
import { useApp } from "@/components/providers/app-provider";
import { accessNote, accessShortLabel } from "@/config/access";

export function MediaCard({
  item,
  variant = "poster",
  index = 0,
  showDetails = false,
}: {
  item: MediaItem;
  variant?: "poster" | "landscape" | "album";
  index?: number;
  showDetails?: boolean;
}) {
  const { favorites, toggleFavorite, authReady } = useApp();
  const saved = favorites.includes(item.id);
  return (
    <article
      className={`media-card media-card-${variant} ${item.type === "MUSIC" ? "media-card-music" : ""}`}
      style={{ animationDelay: `${index * 45}ms` }}
    >
      <div className="media-image">
        <Link
          className="media-open"
          href={`/judul/${item.slug}`}
          aria-label={`Lihat ${item.title}`}
        >
          <Image
            src={item.poster}
            alt={item.title}
            fill
            sizes={
              variant === "poster"
                ? "(max-width: 600px) 42vw, (max-width: 1100px) 26vw, 220px"
                : "(max-width: 600px) 75vw, 420px"
            }
            className={item.id === "time" ? "poster-time" : ""}
          />
          <span className="media-shade" />
          <span className="media-play">
            <Icon name={item.type === "MUSIC" ? "music" : "play"} size={23} />
          </span>
          {variant === "poster" && item.badge && (
            <span className={`media-badge ${item.badge === "BARU" ? "badge-new" : ""}`}>
              {item.badge}
            </span>
          )}
          <span
            className={`access-mark access-${item.type.toLowerCase()}`}
            title={accessNote(item.type)}
          >
            <Icon
              name={item.type === "MUSIC" ? "check" : item.type === "MOVIE" ? "clock" : "lock"}
              size={11}
            />
            {accessShortLabel(item.type)}
          </span>
          {variant === "landscape" && <span className="landscape-title">{item.title}</span>}
        </Link>
        <button
          className={`favorite-button ${saved ? "is-favorite" : ""}`}
          aria-label={
            saved ? `Hapus ${item.title} dari favorit` : `Simpan ${item.title} ke favorit`
          }
          disabled={!authReady}
          onClick={() => void toggleFavorite(item.id)}
        >
          <Icon name={saved ? "heart" : "plus"} size={18} fill={saved ? "currentColor" : "none"} />
        </button>
      </div>
      <Link className="media-title" href={`/judul/${item.slug}`}>
        {item.title}
      </Link>
      <div className="media-meta">
        <span>
          {item.type === "MUSIC" ? (item.artist ?? item.subtitle) : categoryLabels[item.type]}
        </span>
        <span className="meta-dot">·</span>
        <span>{item.year}</span>
        {item.type === "MUSIC" && (
          <>
            <span className="meta-dot">·</span>
            <span>{item.album ?? "Album demo"}</span>
          </>
        )}
        {item.type !== "MUSIC" && (
          <>
            <span className="meta-spacer" />
            <Icon name="star" size={12} fill="currentColor" />
            <strong>{item.rating.toFixed(1)}</strong>
          </>
        )}
      </div>
      {showDetails && item.type !== "MUSIC" && (
        <div className="card-details">
          <span>
            {item.genres.join(" · ")}
            {item.type === "MOVIE" && item.duration ? ` · ${item.duration}` : ""}
          </span>
          <p>{item.description}</p>
        </div>
      )}
    </article>
  );
}
