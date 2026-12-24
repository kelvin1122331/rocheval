"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useApp } from "@/components/providers/app-provider";
import { Icon } from "@/components/ui/icon";
import { api } from "@/lib/api-client";

type Source = { url: string; position: number; duration: number; demo: boolean };
export function GlobalPlayer() {
  const { track, items, playTrack, closePlayer, recordHistory, user } = useApp();
  const audio = useRef<HTMLAudioElement>(null);
  const last = useRef(0);
  const started = useRef(false);
  const [source, setSource] = useState<Source | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.75);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const queue = items.filter((item) => item.type === "MUSIC");
  const change = useCallback(
    (direction: number) => {
      if (!track || !queue.length) return;
      if (audio.current && Number.isFinite(audio.current.currentTime))
        void recordHistory(track.id, undefined, Math.floor(audio.current.currentTime));
      const index = queue.findIndex((item) => item.id === track.id);
      playTrack(queue[(index + direction + queue.length) % queue.length]);
    },
    [track, queue, playTrack, recordHistory],
  );
  const save = useCallback(
    (completed = false) => {
      const element = audio.current;
      if (!element || !track || !Number.isFinite(element.currentTime)) return;
      const p = Math.floor(element.currentTime);
      if (completed || Math.abs(p - last.current) >= 3) {
        last.current = p;
        void recordHistory(track.id, undefined, p, completed);
      }
    },
    [track, recordHistory],
  );
  useEffect(() => {
    if (!track) return;
    let active = true;
    started.current = false;
    setSource(null);
    setError("");
    setLoading(true);
    setPosition(0);
    setDuration(0);
    last.current = 0;
    api<Source>(`/api/media/${track.id}/play`)
      .then((data) => {
        if (active) setSource(data);
      })
      .catch((issue) => {
        if (active) setError(issue instanceof Error ? issue.message : "Musik tidak tersedia.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [track, user?.id]);
  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume, source]);
  useEffect(() => {
    const stop = () => audio.current?.pause();
    window.addEventListener("nova:pause-audio", stop);
    return () => window.removeEventListener("nova:pause-audio", stop);
  }, []);
  useEffect(
    () => () => {
      if (audio.current && track) {
        const p = Math.floor(audio.current.currentTime);
        if (p) void recordHistory(track.id, undefined, p);
      }
    },
    [track, recordHistory],
  );
  if (!track) return null;
  const time = (value: number) =>
    `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
  async function toggle() {
    if (!audio.current) return;
    if (audio.current.paused) {
      try {
        window.dispatchEvent(new Event("nova:pause-video"));
        await audio.current.play();
      } catch {
        setError("Pemutaran tidak tersedia. Coba lagi.");
      }
    } else audio.current.pause();
  }
  return (
    <aside className="global-player" aria-label="Pemutar musik global">
      <div className="global-song">
        <Image src={track.poster} width={48} height={48} alt={track.title} />
        <div>
          <strong>{track.title}</strong>
          <small>
            {track.artist ?? track.subtitle} {track.album ? `· ${track.album}` : ""}
          </small>
          {loading && <small>Menyiapkan musik…</small>}
          {error && (
            <small className="form-error" role="alert">
              {error}
            </small>
          )}
        </div>
      </div>
      <div className="global-controls">
        <div className="global-buttons">
          <button className="icon-button" aria-label="Lagu sebelumnya" onClick={() => change(-1)}>
            <Icon name="previous" size={20} />
          </button>
          <button
            className="player-toggle"
            aria-label={playing ? "Jeda musik" : "Putar musik"}
            onClick={toggle}
            disabled={!source || loading}
          >
            <Icon name={playing ? "pause" : "play"} size={21} fill="currentColor" />
          </button>
          <button className="icon-button" aria-label="Lagu berikutnya" onClick={() => change(1)}>
            <Icon name="next" size={20} />
          </button>
        </div>
        <div className="global-progress">
          <span>{time(position)}</span>
          <input
            type="range"
            aria-label="Posisi musik"
            min="0"
            max={duration || 1}
            step="0.1"
            value={position}
            onChange={(event) => {
              if (audio.current) {
                audio.current.currentTime = Number(event.target.value);
                setPosition(Number(event.target.value));
              }
            }}
          />
          <span>{time(duration)}</span>
        </div>
      </div>
      <div className="global-volume">
        <Icon name="volume" size={20} />
        <input
          type="range"
          aria-label="Volume musik"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={(event) => setVolume(Number(event.target.value))}
        />
        <button
          className="icon-button"
          aria-label="Tutup pemutar musik"
          onClick={() => {
            save();
            closePlayer();
          }}
        >
          <Icon name="x" size={19} />
        </button>
      </div>
      <audio
        ref={audio}
        src={source?.url}
        preload="metadata"
        onLoadedMetadata={(event) => {
          setDuration(event.currentTarget.duration || 0);
          if (source && source.position > 0 && source.position < event.currentTarget.duration)
            event.currentTarget.currentTime = source.position;
        }}
        onCanPlay={() => {
          if (audio.current && !started.current) {
            started.current = true;
            audio.current
              .play()
              .then(() => {})
              .catch(() => {});
          }
        }}
        onPlay={() => {
          setPlaying(true);
          window.dispatchEvent(new Event("nova:pause-video"));
          save();
        }}
        onPause={() => {
          setPlaying(false);
          save();
        }}
        onTimeUpdate={() => {
          if (audio.current) setPosition(audio.current.currentTime);
          save();
        }}
        onEnded={() => {
          save(true);
          change(1);
        }}
        onError={() => {
          if (source) setError("Musik tidak dapat diputar.");
        }}
      />
    </aside>
  );
}
