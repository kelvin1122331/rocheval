"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { categoryLabels, type MediaItem } from "@/data/catalog";
import { api } from "@/lib/api-client";
import { useApp } from "@/components/providers/app-provider";
import { Icon } from "@/components/ui/icon";
import { VideoPlayer } from "./video-player";
import { Interactions } from "./interactions";

type Episode = {
  id: string;
  season: number;
  number: number;
  title: string;
  duration: number | null;
  thumbnailUrl?: string | null;
  description?: string | null;
};
type Detail = {
  item: MediaItem;
  episodes: Episode[];
  access: boolean;
  assets: { episodeId: string | null; duration: number | null; isDemo: boolean }[];
};
export function MediaDetail({
  initial,
  embedded = false,
  autoPlay = false,
  initialEpisode,
}: {
  initial: MediaItem;
  embedded?: boolean;
  autoPlay?: boolean;
  initialEpisode?: string;
}) {
  const { favorites, toggleFavorite, playTrack, user, authReady, historyEntries } = useApp();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState<string | undefined>();
  const [watch, setWatch] = useState(autoPlay);
  const historyRef = useRef(historyEntries);
  historyRef.current = historyEntries;
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api<Detail>(`/api/media/${initial.id}`)
      .then((data) => {
        if (active) {
          setDetail(data);
          const recent = historyRef.current.find(
            (entry) => entry.mediaId === data.item.id && entry.episodeId && !entry.completed,
          );
          const selected =
            data.episodes.find((item) => item.id === (initialEpisode ?? recent?.episodeId)) ??
            data.episodes[0];
          if (selected) {
            setSeason(selected.season);
            setEpisode(selected.id);
          }
        }
      })
      .catch((issue) => {
        if (active) setError(issue instanceof Error ? issue.message : "Detail tidak tersedia.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initial.id, initialEpisode, user?.id]);
  useEffect(() => {
    if (autoPlay && initial.type === "MUSIC") playTrack(initial);
  }, [autoPlay, initial, playTrack]);
  const item = detail?.item ?? initial;
  const saved = favorites.includes(item.id);
  const seasons = [...new Set(detail?.episodes.map((value) => value.season) ?? [])];
  const episodes = detail?.episodes.filter((value) => value.season === season) ?? [];
  const current = detail?.episodes.find((value) => value.id === episode);
  return (
    <>
      <div className="detail-cover">
        <Image
          src={item.backdrop ?? item.poster}
          alt={item.title}
          fill
          sizes="(max-width: 800px) 100vw, 850px"
          priority
        />
        <div className="detail-gradient" />
        <div className="detail-cover-content">
          <span className="eyebrow">
            <Icon name="sparkles" size={15} /> {categoryLabels[item.type]}{" "}
            {item.premium && (
              <span className="detail-premium">
                <Icon name="crown" size={14} /> PREMIUM
              </span>
            )}
          </span>
          <h2>{item.title}</h2>
          <div className="hero-meta">
            <span className="hero-rating">
              <Icon name="star" size={15} fill="currentColor" />
              {item.rating.toFixed(1)}
            </span>
            <span>{item.year}</span>
            <i />
            <span>
              {item.type === "DRAMA"
                ? `${item.episodes ?? 0} Episode`
                : item.type === "MUSIC"
                  ? `${item.duration ?? "0:18"}${detail?.assets.some((asset) => asset.isDemo) ? " · demo" : ""}`
                  : item.duration}
            </span>
            <span className="age-rating">{item.ageRating}</span>
          </div>
        </div>
      </div>
      <div className="detail-body">
        <div className="detail-actions">
          <button
            className="button button-primary"
            onClick={() => (item.type === "MUSIC" ? playTrack(item) : setWatch(true))}
          >
            <Icon
              name={item.type === "MUSIC" ? "headphones" : "play"}
              size={18}
              fill={item.type === "MUSIC" ? "none" : "currentColor"}
            />
            {item.type === "MUSIC"
              ? "Dengarkan musik"
              : watch
                ? "Sedang ditampilkan"
                : "Tonton sekarang"}
          </button>
          <button
            className="button button-secondary"
            disabled={!authReady}
            onClick={() => void toggleFavorite(item.id)}
          >
            <Icon name={saved ? "check" : "plus"} size={19} />
            {saved ? "Tersimpan" : "Favorit"}
          </button>
          {embedded && (
            <Link href={`/judul/${item.slug}`} className="text-button">
              Buka halaman detail <Icon name="arrowRight" size={16} />
            </Link>
          )}
        </div>
        <p className="detail-description">{item.description}</p>
        {item.cast && item.cast.length > 0 && (
          <p className="detail-cast">
            <strong>Pemeran:</strong> {item.cast.join(", ")}
          </p>
        )}
        <div className="genre-tags">
          {item.genres.map((genre) => (
            <span key={genre}>{genre}</span>
          ))}
          {item.artist && <span>{item.artist}</span>}
          {item.album && <span>Album: {item.album}</span>}
        </div>
        {loading && <p className="muted">Memuat detail…</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {watch && item.type !== "MUSIC" && (item.type !== "DRAMA" || episode) && (
          <VideoPlayer
            key={episode ?? item.id}
            mediaId={item.id}
            episodeId={episode}
            premium={Boolean(item.premium)}
            poster={current?.thumbnailUrl ?? item.backdrop ?? item.poster}
          />
        )}
        {item.type === "DRAMA" && seasons.length > 0 && (
          <section className="episode-section">
            <div className="interaction-heading">
              <h3>Episode {current ? `· S${current.season} E${current.number}` : ""}</h3>
              <label className="sort-select">
                <select
                  aria-label="Pilih musim"
                  value={season}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    setSeason(value);
                    setEpisode(detail?.episodes.find((item) => item.season === value)?.id);
                  }}
                >
                  {seasons.map((value) => (
                    <option key={value} value={value}>
                      Musim {value}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="episode-grid">
              {episodes.map((value) => (
                <button
                  key={value.id}
                  className={episode === value.id ? "active" : ""}
                  onClick={() => {
                    setEpisode(value.id);
                    setWatch(true);
                  }}
                >
                  {value.thumbnailUrl ? (
                    <Image
                      src={value.thumbnailUrl}
                      alt={value.title}
                      width={72}
                      height={42}
                      unoptimized
                    />
                  ) : (
                    <Icon name="play" size={16} />
                  )}
                  <span>
                    <strong>Episode {value.number}</strong>
                    <small>{value.title}</small>
                  </span>
                  <small>{value.duration ? `${Math.floor(value.duration / 60)}m` : "—"}</small>
                </button>
              ))}
            </div>
          </section>
        )}
        {(!detail || detail.assets.some((asset) => asset.isDemo)) && (
          <div className="demo-notice">
            <Icon name="info" size={20} />
            <div>
              <strong>Media demo orisinal</strong>
              <p>
                {item.type === "MUSIC"
                  ? "Lagu contoh 18 detik dibuat khusus untuk demo. Bukan rekaman komersial."
                  : item.type === "DRAMA"
                    ? "Klip video 12 detik dipakai bersama oleh episode demo. Judul dan artwork adalah contoh orisinal."
                    : "Klip video 12 detik; durasi film pada katalog adalah metadata fiktif, bukan durasi klip."}
              </p>
            </div>
          </div>
        )}
        <Interactions mediaId={item.id} />
      </div>
    </>
  );
}
