"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api-client";
import { Icon } from "@/components/ui/icon";
import { useApp } from "@/components/providers/app-provider";

type Source = {
  url: string;
  mimeType: string;
  duration: number;
  demo: boolean;
  position: number;
  access: { full: boolean; previewSeconds: number | null; freeEpisodes: number | null };
};
export function VideoPlayer({
  mediaId,
  slug,
  episodeId,
  locked = false,
  poster,
}: {
  mediaId: string;
  slug: string;
  episodeId?: string;
  locked?: boolean;
  poster?: string;
}) {
  const { user, recordHistory } = useApp();
  const ref = useRef<HTMLVideoElement>(null);
  const last = useRef(0);
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [previewEnded, setPreviewEnded] = useState(false);
  const previewSeconds = source?.access.previewSeconds ?? null;
  const nextPath = `/judul/${slug}?play=1${episodeId ? `&episode=${encodeURIComponent(episodeId)}` : ""}`;
  const subscriptionHref = user ? "/langganan" : `/masuk?next=${encodeURIComponent(nextPath)}`;
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setSource(null);
    setPreviewEnded(false);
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
    const position = previewSeconds
      ? Math.min(Math.floor(element.currentTime), previewSeconds)
      : Math.floor(element.currentTime);
    if (completed || Math.abs(position - last.current) >= 3) {
      last.current = position;
      void recordHistory(mediaId, episodeId, position, completed);
    }
  };
  const enforcePreview = (element: HTMLVideoElement) => {
    if (!previewSeconds || previewEnded) return;
    if (element.currentTime >= previewSeconds - 0.2) {
      element.pause();
      setPreviewEnded(true);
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
        <Icon name={locked ? "lock" : "info"} size={28} />
        <p>{error}</p>
        {locked && (
          <Link className="button button-primary" href={subscriptionHref}>
            {user ? "Lihat paket langganan" : "Masuk untuk melanjutkan"}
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
      <div className="video-stage">
        <video
          ref={ref}
          controls
          playsInline
          preload="metadata"
          poster={poster}
          src={source.url}
          aria-label="Pemutar video"
          onLoadedMetadata={(event) => {
            const element = event.currentTarget;
            const canResume =
              source.position > 0 &&
              source.position < element.duration &&
              (!previewSeconds || source.position < previewSeconds);
            if (canResume) element.currentTime = source.position;
          }}
          onPlay={() => {
            window.dispatchEvent(new Event("nova:pause-audio"));
            save();
          }}
          onPause={() => save()}
          onEnded={() => save(true)}
          onTimeUpdate={(event) => {
            enforcePreview(event.currentTarget);
            save();
          }}
          onSeeking={(event) => {
            if (
              previewSeconds &&
              !previewEnded &&
              event.currentTarget.currentTime >= previewSeconds
            ) {
              event.currentTarget.pause();
              setPreviewEnded(true);
            }
          }}
          onError={() => {
            if (previewSeconds && ref.current && ref.current.currentTime >= previewSeconds - 1) {
              setPreviewEnded(true);
              return;
            }
            setError("Video tidak dapat diputar. Coba lagi.");
          }}
        />
        {previewSeconds && !previewEnded && (
          <span className="preview-badge">
            <Icon name="clock" size={13} />
            {`Pratinjau gratis · ${Math.floor(previewSeconds / 60)}:${String(previewSeconds % 60).padStart(2, "0")}`}
          </span>
        )}
        {previewSeconds && previewEnded && (
          <div className="preview-gate" role="dialog" aria-label="Pratinjau selesai">
            <div className="preview-gate-panel">
              <span className="preview-gate-icon">
                <Icon name="lock" size={26} />
              </span>
              <span className="eyebrow">PRATINJAU SELESAI</span>
              <h3>Waktu pratinjau kamu sudah habis.</h3>
              <p>Berlangganan untuk menonton film ini sampai selesai, tanpa batas waktu.</p>
              <div className="preview-gate-actions">
                <Link className="button button-primary" href={subscriptionHref}>
                  {user ? "Berlangganan sekarang" : "Masuk untuk melanjutkan"}
                  <Icon name="arrowRight" size={17} />
                </Link>
                <button
                  className="button button-secondary"
                  onClick={() => {
                    setPreviewEnded(false);
                    if (ref.current) {
                      ref.current.currentTime = 0;
                      void ref.current.play();
                    }
                  }}
                >
                  <Icon name="play" size={16} />
                  Putar ulang pratinjau
                </button>
              </div>
              <small>Semua film dan episode terbuka dengan langganan aktif.</small>
            </div>
          </div>
        )}
      </div>
      <div className="player-caption">
        <Icon name="info" size={15} />
        <span>
          {source.demo
            ? `DEMO ORISINAL · klip ${source.duration ?? 12} detik, bukan episode/film penuh.`
            : "Konten video"}
        </span>
      </div>
    </div>
  );
}
