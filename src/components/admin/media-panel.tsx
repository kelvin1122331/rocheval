"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { api, json } from "@/lib/api-client";
import { Modal } from "@/components/ui/modal";
import { Icon } from "@/components/ui/icon";
import { Badge, Empty, Search, Upload } from "./admin-shared";
import { accessRuleLabel, accessShortLabel } from "@/config/access";

type Asset = { objectKey: string; mimeType: string; duration: number | null; isDemo: boolean };
type Episode = {
  id: string;
  season: number;
  number: number;
  title: string;
  description: string | null;
  duration: number | null;
  thumbnailUrl: string | null;
  assets?: Asset[];
};
type Media = {
  id: string;
  title: string;
  description: string;
  type: string;
  status: string;
  year: number;
  genres: string[];
  cast: string[];
  posterUrl: string | null;
  premium: boolean;
  duration: number | null;
  artist: string | null;
  album: string | null;
  rightsConfirmed: boolean;
  episodes?: Episode[];
  assets?: Asset[];
  _count?: { episodes: number };
};
type Form = {
  title: string;
  description: string;
  genres: string;
  cast: string;
  year: number;
  status: string;
  premium: boolean;
  posterUrl: string;
  artist: string;
  album: string;
  duration: number | null;
  source: string;
  mimeType: string;
  rightsConfirmed: boolean;
};
type EpisodeForm = {
  season: number;
  number: number;
  title: string;
  description: string;
  duration: number | null;
  thumbnailUrl: string;
  source: string;
  mimeType: string;
  rightsConfirmed: boolean;
};
const sourceUrl = (asset?: Asset) =>
  asset
    ? asset.objectKey.startsWith("uploads/")
      ? `/api/uploads/${asset.objectKey.slice(8)}`
      : asset.objectKey
    : "";
const blank = (): Form => ({
  title: "",
  description: "",
  genres: "",
  cast: "",
  year: new Date().getFullYear(),
  status: "DRAFT",
  premium: false,
  posterUrl: "",
  artist: "",
  album: "",
  duration: null,
  source: "",
  mimeType: "",
  rightsConfirmed: false,
});
const blankEpisode = (season = 1, number = 1): EpisodeForm => ({
  season,
  number,
  title: `Episode ${number}`,
  description: "",
  duration: null,
  thumbnailUrl: "",
  source: "",
  mimeType: "",
  rightsConfirmed: false,
});
export function MediaPanel({
  type,
  notify,
}: {
  type: "DRAMA" | "MOVIE" | "MUSIC";
  notify: (message: string, error?: boolean) => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const action = params.get("action");
  const handledAction = useRef(false);
  const [items, setItems] = useState<Media[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Media | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [episode, setEpisode] = useState<Episode | null>(null);
  const [episodeForm, setEpisodeForm] = useState<EpisodeForm>(blankEpisode);
  const [episodeOpen, setEpisodeOpen] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ media: Media[] }>(
        `/api/admin/media?type=${type}&q=${encodeURIComponent(query)}`,
      );
      setItems(data.media);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Konten tidak tersedia.", true);
    } finally {
      setLoading(false);
    }
  }, [type, query, notify]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 200);
    return () => clearTimeout(timer);
  }, [load]);
  const create = useCallback(() => {
    setEditing(null);
    setForm(blank());
    setEpisodes([]);
    setEpisodeOpen(false);
    setOpen(true);
  }, []);
  useEffect(() => {
    if (action !== "add") {
      handledAction.current = false;
      return;
    }
    if (handledAction.current) return;
    handledAction.current = true;
    create();
    const tab = type === "DRAMA" ? "drama" : type === "MOVIE" ? "film" : "music";
    router.replace(`/admin?tab=${tab}`, { scroll: false });
  }, [action, create, router, type]);
  async function edit(item: Media) {
    try {
      const data = await api<{ media: Media }>(`/api/admin/media/${item.id}`);
      const value = data.media;
      setEditing(value);
      setEpisodes(value.episodes ?? []);
      setEpisodeOpen(false);
      const asset = value.assets?.[0];
      setForm({
        title: value.title,
        description: value.description,
        genres: value.genres.join(", "),
        cast: value.cast.join(", "),
        year: value.year,
        status: value.status,
        premium: value.premium,
        posterUrl: value.posterUrl ?? "",
        artist: value.artist ?? "",
        album: value.album ?? "",
        duration: value.duration,
        source: sourceUrl(asset),
        mimeType: asset?.mimeType ?? "",
        rightsConfirmed: value.rightsConfirmed,
      });
      setOpen(true);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Detail konten tidak tersedia.", true);
    }
  }
  function patch<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  function patchEpisode<K extends keyof EpisodeForm>(key: K, value: EpisodeForm[K]) {
    setEpisodeForm((current) => ({ ...current, [key]: value }));
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = {
        ...form,
        type,
        genres: form.genres
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        cast: form.cast
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        duration: form.duration || null,
        source: form.source || null,
        mimeType: form.mimeType || null,
        posterUrl: form.posterUrl || null,
      };
      const result = await api<{ media: Media }>(
        editing ? `/api/admin/media/${editing.id}` : "/api/admin/media",
        json(editing ? "PATCH" : "POST", data),
      );
      notify(editing ? "Konten diperbarui." : "Konten ditambahkan.");
      window.dispatchEvent(new Event("nova:catalog-updated"));
      await load();
      if (type === "DRAMA") {
        await edit(result.media);
        requestAnimationFrame(() =>
          document
            .querySelector(".admin-episodes")
            ?.scrollIntoView({ behavior: "smooth", block: "center" }),
        );
      } else setOpen(false);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Konten tidak dapat disimpan.", true);
    } finally {
      setBusy(false);
    }
  }
  async function remove(item: Media) {
    if (!window.confirm(`Hapus ${item.title}?`)) return;
    try {
      await api(`/api/admin/media/${item.id}`, json("DELETE"));
      notify("Konten dihapus.");
      window.dispatchEvent(new Event("nova:catalog-updated"));
      if (editing?.id === item.id) setOpen(false);
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Konten tidak dapat dihapus.", true);
    }
  }
  function newEpisode() {
    setEpisode(null);
    const last = episodes[episodes.length - 1];
    setEpisodeForm(blankEpisode(last?.season ?? 1, (last?.number ?? 0) + 1));
    setEpisodeOpen(true);
    requestAnimationFrame(() =>
      document
        .querySelector(".admin-episodes form")
        ?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  }
  function editEpisode(item: Episode) {
    setEpisode(item);
    const asset = item.assets?.[0];
    setEpisodeForm({
      season: item.season,
      number: item.number,
      title: item.title,
      description: item.description ?? "",
      duration: item.duration,
      thumbnailUrl: item.thumbnailUrl ?? "",
      source: sourceUrl(asset),
      mimeType: asset?.mimeType ?? "",
      rightsConfirmed: Boolean(asset?.isDemo || editing?.rightsConfirmed),
    });
    setEpisodeOpen(true);
  }
  async function saveEpisode(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      const data = {
        ...episodeForm,
        duration: episodeForm.duration || null,
        thumbnailUrl: episodeForm.thumbnailUrl || null,
        source: episodeForm.source || null,
        mimeType: episodeForm.mimeType || null,
      };
      await api(
        episode
          ? `/api/admin/media/${editing.id}/episodes/${episode.id}`
          : `/api/admin/media/${editing.id}/episodes`,
        json(episode ? "PATCH" : "POST", data),
      );
      notify(episode ? "Episode diperbarui." : "Episode ditambahkan.");
      window.dispatchEvent(new Event("nova:catalog-updated"));
      const result = await api<{ media: Media }>(`/api/admin/media/${editing.id}`);
      setEpisodes(result.media.episodes ?? []);
      setEpisodeOpen(false);
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Episode tidak dapat disimpan.", true);
    } finally {
      setBusy(false);
    }
  }
  async function deleteEpisode(item: Episode) {
    if (!editing || !window.confirm(`Hapus ${item.title}?`)) return;
    try {
      await api(`/api/admin/media/${editing.id}/episodes/${item.id}`, json("DELETE"));
      setEpisodes((current) => current.filter((entry) => entry.id !== item.id));
      setEpisodeOpen(false);
      notify("Episode dihapus.");
      window.dispatchEvent(new Event("nova:catalog-updated"));
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Episode tidak dapat dihapus.", true);
    }
  }
  return (
    <>
      <div className="admin-toolbar">
        <Search
          value={query}
          onChange={setQuery}
          placeholder={type === "MUSIC" ? "Cari judul atau artis" : "Cari judul"}
        />
        <button className="button button-primary" onClick={create}>
          <Icon name="plus" size={18} />
          Tambah {type === "DRAMA" ? "drama" : type === "MOVIE" ? "film" : "musik"}
        </button>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Judul</th>
              <th>Tahun / genre</th>
              <th>Akses</th>
              <th>Publikasi</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="admin-media-title">
                    {item.posterUrl && (
                      <Image
                        src={item.posterUrl}
                        alt={item.title}
                        width={38}
                        height={52}
                        unoptimized
                      />
                    )}
                    <div>
                      <strong>{item.title}</strong>
                      <small>
                        {item.artist ??
                          (type === "DRAMA"
                            ? `${item._count?.episodes ?? 0} episode`
                            : (item.album ?? "—"))}
                      </small>
                    </div>
                  </div>
                </td>
                <td>
                  {item.year}
                  <small>{item.genres.join(", ")}</small>
                </td>
                <td>
                  <Badge value={accessShortLabel(item.type as "DRAMA" | "MOVIE" | "MUSIC")} />
                </td>
                <td>
                  <Badge value={item.status} />
                </td>
                <td>
                  <div className="admin-row-actions">
                    <button className="button button-secondary" onClick={() => void edit(item)}>
                      <Icon name="edit" size={16} />
                      Edit
                    </button>
                    <button
                      className="button button-danger"
                      onClick={() => void remove(item)}
                      aria-label={`Hapus ${item.title}`}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !items.length && <Empty text="Belum ada konten dalam kategori ini." />}
        {loading && <p className="muted admin-loading">Memuat konten…</p>}
      </div>
      {open && (
        <Modal
          title={editing ? "Edit konten" : "Tambah konten"}
          wide
          onClose={() => setOpen(false)}
        >
          <div className="admin-modal">
            <span className="eyebrow">MANAJEMEN KONTEN</span>
            <h2>
              {editing
                ? `Edit ${editing.title}`
                : `Tambah ${type === "DRAMA" ? "drama China" : type === "MOVIE" ? "film" : "musik"}`}
            </h2>
            <form className="admin-form" onSubmit={save}>
              <div className="admin-grid">
                <label>
                  Judul
                  <input
                    value={form.title}
                    onChange={(event) => patch("title", event.target.value)}
                    minLength={2}
                    maxLength={160}
                    required
                  />
                </label>
                <label>
                  Tahun
                  <input
                    type="number"
                    min={1900}
                    max={2100}
                    value={form.year}
                    onChange={(event) => patch("year", Number(event.target.value))}
                    required
                  />
                </label>
              </div>
              <label>
                Deskripsi
                <textarea
                  value={form.description}
                  onChange={(event) => patch("description", event.target.value)}
                  minLength={10}
                  maxLength={5000}
                  rows={3}
                  required
                />
              </label>
              <div className="admin-grid">
                <label>
                  Genre (pisahkan koma)
                  <input
                    value={form.genres}
                    onChange={(event) => patch("genres", event.target.value)}
                    placeholder="Romansa, Fantasi"
                    required
                  />
                </label>
                <label>
                  Publikasi
                  <select
                    value={form.status}
                    onChange={(event) => patch("status", event.target.value)}
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="PUBLISHED">Publik</option>
                    <option value="ARCHIVED">Arsip</option>
                  </select>
                </label>
              </div>
              <div className="admin-grid">
                <label>
                  Akses
                  <textarea value={accessRuleLabel(type)} readOnly rows={2} />
                </label>
                {type !== "DRAMA" && (
                  <label>
                    Durasi (detik)
                    <input
                      type="number"
                      min={1}
                      max={604800}
                      value={form.duration ?? ""}
                      onChange={(event) => patch("duration", Number(event.target.value) || null)}
                    />
                  </label>
                )}
              </div>
              {type !== "MUSIC" && (
                <label>
                  Pemeran (pisahkan koma)
                  <input
                    value={form.cast}
                    onChange={(event) => patch("cast", event.target.value)}
                    placeholder="Nama pemeran"
                  />
                </label>
              )}
              {type === "MUSIC" && (
                <div className="admin-grid">
                  <label>
                    Artis
                    <input
                      value={form.artist}
                      onChange={(event) => patch("artist", event.target.value)}
                      maxLength={120}
                      required
                    />
                  </label>
                  <label>
                    Album
                    <input
                      value={form.album}
                      onChange={(event) => patch("album", event.target.value)}
                      maxLength={160}
                    />
                  </label>
                </div>
              )}
              <label>
                {type === "MUSIC" ? "Cover" : "Poster"} (URL internal)
                <input
                  value={form.posterUrl}
                  onChange={(event) => patch("posterUrl", event.target.value)}
                  placeholder="/api/uploads/images/... atau /images/..."
                />
              </label>
              <Upload
                kind="images"
                label={type === "MUSIC" ? "Unggah cover" : "Unggah poster"}
                value={form.posterUrl}
                onChange={(result) => patch("posterUrl", result.url)}
                onError={(message) => message && notify(message, true)}
              />
              {type === "DRAMA" && (
                <p className="admin-hint">
                  <Icon name="info" size={15} />
                  Video drama diunggah per episode setelah drama disimpan, lewat bagian &ldquo;Musim
                  dan episode&rdquo; di bawah.
                </p>
              )}
              {type !== "DRAMA" && (
                <>
                  <label>
                    Sumber {type === "MUSIC" ? "audio" : "video"}
                    <input
                      value={form.source}
                      onChange={(event) => patch("source", event.target.value)}
                      placeholder="URL HTTPS terizinkan atau unggah file"
                    />
                  </label>
                  <Upload
                    kind={type === "MUSIC" ? "audio" : "video"}
                    label={type === "MUSIC" ? "Unggah audio" : "Unggah video"}
                    value={form.source}
                    onChange={(result) => {
                      patch("source", result.url);
                      patch("mimeType", result.mimeType);
                      if (result.duration) patch("duration", result.duration);
                    }}
                    onError={(message) => message && notify(message, true)}
                  />
                </>
              )}
              <label className="admin-check">
                <input
                  type="checkbox"
                  checked={form.rightsConfirmed}
                  onChange={(event) => patch("rightsConfirmed", event.target.checked)}
                  required
                />
                Saya memiliki hak atau lisensi untuk konten ini.
              </label>
              <button className="button button-primary" disabled={busy}>
                <Icon name="save" size={18} />
                {busy ? "Menyimpan…" : "Simpan konten"}
              </button>
            </form>
            {type === "DRAMA" && editing && (
              <section className="admin-episodes">
                <div className="admin-card-heading">
                  <div>
                    <h3>Musim dan episode</h3>
                    <p>Urutan mengikuti musim lalu nomor episode.</p>
                  </div>
                  <button className="button button-secondary" onClick={newEpisode}>
                    <Icon name="plus" size={17} />
                    Tambah episode
                  </button>
                </div>
                {episodes.map((item) => (
                  <div className="admin-episode-row" key={item.id}>
                    <div>
                      <strong>
                        S{item.season} E{item.number} · {item.title}
                      </strong>
                      <small>
                        {item.duration ? `${item.duration} detik` : "Durasi belum diisi"}
                      </small>
                    </div>
                    <div className="admin-row-actions">
                      <button className="button button-secondary" onClick={() => editEpisode(item)}>
                        Edit
                      </button>
                      <button
                        className="button button-danger"
                        onClick={() => void deleteEpisode(item)}
                        aria-label={`Hapus episode ${item.number}`}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </div>
                ))}
                {!episodes.length && <Empty text="Belum ada episode." />}
                {episodeOpen && (
                  <form className="admin-form" onSubmit={saveEpisode}>
                    <h3>{episode ? "Edit episode" : "Episode baru"}</h3>
                    <div className="admin-grid">
                      <label>
                        Musim
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={episodeForm.season}
                          onChange={(event) => patchEpisode("season", Number(event.target.value))}
                          required
                        />
                      </label>
                      <label>
                        Nomor episode
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          value={episodeForm.number}
                          onChange={(event) => patchEpisode("number", Number(event.target.value))}
                          required
                        />
                      </label>
                    </div>
                    <label>
                      Judul episode
                      <input
                        value={episodeForm.title}
                        onChange={(event) => patchEpisode("title", event.target.value)}
                        required
                        maxLength={160}
                      />
                    </label>
                    <label>
                      Deskripsi episode
                      <textarea
                        value={episodeForm.description}
                        onChange={(event) => patchEpisode("description", event.target.value)}
                        maxLength={2000}
                      />
                    </label>
                    <label>
                      Durasi (detik)
                      <input
                        type="number"
                        min={1}
                        max={604800}
                        value={episodeForm.duration ?? ""}
                        onChange={(event) =>
                          patchEpisode("duration", Number(event.target.value) || null)
                        }
                      />
                    </label>
                    <label>
                      Thumbnail (URL internal)
                      <input
                        value={episodeForm.thumbnailUrl}
                        onChange={(event) => patchEpisode("thumbnailUrl", event.target.value)}
                      />
                    </label>
                    <Upload
                      kind="images"
                      label="Unggah thumbnail episode"
                      value={episodeForm.thumbnailUrl}
                      onChange={(result) => patchEpisode("thumbnailUrl", result.url)}
                      onError={(message) => message && notify(message, true)}
                    />
                    <label>
                      Sumber video
                      <input
                        value={episodeForm.source}
                        onChange={(event) => patchEpisode("source", event.target.value)}
                        placeholder="URL HTTPS terizinkan atau unggah file"
                      />
                    </label>
                    <Upload
                      kind="video"
                      label="Unggah video episode"
                      value={episodeForm.source}
                      onChange={(result) => {
                        patchEpisode("source", result.url);
                        patchEpisode("mimeType", result.mimeType);
                        if (result.duration) patchEpisode("duration", result.duration);
                      }}
                      onError={(message) => message && notify(message, true)}
                    />
                    <label className="admin-check">
                      <input
                        type="checkbox"
                        checked={episodeForm.rightsConfirmed}
                        onChange={(event) => patchEpisode("rightsConfirmed", event.target.checked)}
                        required
                      />
                      Saya memiliki hak atau lisensi episode ini.
                    </label>
                    <button className="button button-primary" disabled={busy}>
                      Simpan episode
                    </button>
                  </form>
                )}
              </section>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
