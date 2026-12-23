"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api-client";
import { Icon } from "@/components/ui/icon";
import { useApp } from "@/components/providers/app-provider";

type Source = { url: string; mimeType: string; duration: number; demo: boolean; position: number };
export function VideoPlayer({
  mediaId,
  episodeId,
  premium,
  poster,
}: {
  mediaId: string;
  episodeId?: string;
  premium: boolean;
  poster?: string;
}) {
  const { user, recordHistory } = useApp();
  const ref = useRef<HTMLVideoElement>(null);
  const last = useRef(0);
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setSource(null);
    last.current = 0;
    const query = episodeId ? `?episode=${encodeURIComponent(episodeId)}` : "";
    api<Source>(`/api/media/${mediaId}/play${query}`)
      .then((data) => {
        if (active) setSource(data);
      })
      .catch((issue) => {
        if (active) setError(issue instanceof Error ? issue.message : "Media tidak tersedia.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const stop = () => ref.current?.pause();
    window.addEventListener("nova:pause-video", stop);
    return () => {
      active = false;
      window.removeEventListener("nova:pause-video", stop);
    };
  }, [mediaId, episodeId, user?.id, reload]);
  useEffect(() => {
    const element = ref.current;
    return () => {
      if (element && Number.isFinite(element.currentTime) && element.currentTime > 0)
        void recordHistory(mediaId, episodeId, Math.floor(element.currentTime));
    };
  }, [source, mediaId, episodeId, recordHistory]);
  const save = (completed = false) => {
    const element = ref.current;
    if (!element || !Number.isFinite(element.currentTime)) return;
    const position = Math.floor(element.currentTime);
    if (completed || Math.abs(position - last.current) >= 3) {
      last.current = position;
      void recordHistory(mediaId, episodeId, position, completed);
    }
  };
  if (loading)
    return (
      <div className="player-placeholder">
        <Icon name="loader" className="spin" size={28} />
        <p>Menyiapkan pemutar…</p>
      </div>
    );
  if (error)
    return (
      <div className="player-placeholder">
        <Icon name={premium ? "crown" : "info"} size={28} />
        <p>{error}</p>
        {premium && (
          <Link
            className="button button-primary"
            href={user ? "/langganan" : `/masuk?next=${encodeURIComponent(`/judul/${mediaId}`)}`}
          >
            {user ? "Lihat paket premium" : "Masuk untuk menonton"}
          </Link>
        )}
        <button className="text-button" onClick={() => setReload((value) => value + 1)}>
          Coba lagi
        </button>
      </div>
    );
  if (!source) return null;
  return (
    <div className="video-player">
      <video
        ref={ref}
        controls
        playsInline
        preload="metadata"
        poster={poster}
        src={source.url}
        aria-label="Pemutar video"
        onLoadedMetadata={(event) => {
          if (source.position > 0 && source.position < event.currentTarget.duration)
            event.currentTarget.currentTime = source.position;
        }}
        onPlay={() => {
          window.dispatchEvent(new Event("nova:pause-audio"));
          save();
        }}
        onPause={() => save()}
        onEnded={() => save(true)}
        onTimeUpdate={() => save()}
        onError={() => setError("Video tidak dapat diputar. Coba lagi.")}
      />
      <div className="player-caption">
        <Icon name="info" size={15} />
        <span>
          {source.demo
            ? "DEMO ORISINAL · klip 12 detik, bukan episode/film penuh."
            : "Konten video"}
        </span>
      </div>
    </div>
  );
}
