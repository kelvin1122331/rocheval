"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { categoryLabels, type Category } from "@/data/catalog";
import { useApp } from "@/components/providers/app-provider";
import { MediaCard } from "@/components/media/media-card";
import { Icon } from "@/components/ui/icon";

export function CatalogContent({ category }: { category?: Category }) {
  const search = useSearchParams();
  const searchQuery = search.get("q") ?? "";
  const { items, catalogLoading, catalogError } = useApp();
  const [query, setQuery] = useState(searchQuery);
  const [genre, setGenre] = useState("Semua");
  const [sort, setSort] = useState(search.get("sort") ?? "rekomendasi");
  useEffect(() => setQuery(searchQuery), [searchQuery]);
  useEffect(() => setSort(search.get("sort") ?? "rekomendasi"), [search]);
  const source = useMemo(
    () => items.filter((item) => !category || item.type === category),
    [items, category],
  );
  const genres = ["Semua", ...new Set(source.flatMap((item) => item.genres))];
  const results = useMemo(() => {
    const filtered = source.filter(
      (item) =>
        (!query ||
          `${item.title} ${item.artist ?? ""} ${item.album ?? ""} ${item.genres.join(" ")}`
            .toLowerCase()
            .includes(query.toLowerCase())) &&
        (genre === "Semua" || item.genres.includes(genre)),
    );
    return sort === "rating"
      ? filtered.sort((a, b) => b.rating - a.rating)
      : sort === "terbaru"
        ? filtered.sort(
            (a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? "") || b.year - a.year,
          )
        : sort === "populer"
          ? filtered.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
          : sort === "trending"
            ? filtered.sort((a, b) => (b.trending ?? 0) - (a.trending ?? 0))
            : filtered;
  }, [source, query, genre, sort]);
  const titles = {
    DRAMA: ["Drama China", "Dari istana hingga kota modern. Temukan kisah yang menginspirasi."],
    MOVIE: ["Film", "Cerita besar untuk malam yang berarti."],
    MUSIC: ["Musik", "Temukan soundtrack untuk setiap suasana hatimu."],
  };
  return (
    <div className="page-content">
      <div className="page-heading">
        <span className="eyebrow">
          <Icon
            name={
              category === "MUSIC"
                ? "music"
                : category === "MOVIE"
                  ? "film"
                  : category === "DRAMA"
                    ? "clapperboard"
                    : "compass"
            }
            size={17}
          />
          {category ? categoryLabels[category] : "JELAJAHI"}
        </span>
        <h1>{category ? titles[category][0] : "Jelajahi dunia cerita."}</h1>
        <p>
          {category
            ? titles[category][1]
            : "Drama China, film, dan musik pilihan — semuanya di satu tempat."}
        </p>
      </div>
      <div className="catalog-toolbar">
        <div className="catalog-search">
          <Icon name="search" size={19} />
          <input
            aria-label="Cari katalog"
            placeholder={
              category === "MUSIC"
                ? "Cari judul, artis, album, atau genre..."
                : "Cari judul, artis, atau genre..."
            }
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <label className="sort-select">
          <Icon name="filters" size={17} />
          <select
            aria-label="Urutkan katalog"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="rekomendasi">Rekomendasi</option>
            <option value="rating">Rating tertinggi</option>
            <option value="terbaru">Terbaru</option>
            <option value="populer">Populer</option>
            <option value="trending">Trending</option>
          </select>
        </label>
      </div>
      <div className="genre-filters" role="group" aria-label="Filter genre">
        {genres.map((item) => (
          <button
            key={item}
            className={genre === item ? "active" : ""}
            onClick={() => setGenre(item)}
            aria-pressed={genre === item}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="catalog-count">
        {results.length} judul ditemukan <span>· Katalog demo orisinal</span>
      </div>
      {catalogLoading && <p className="muted">Memuat katalog…</p>}
      {catalogError && (
        <p className="form-error" role="alert">
          {catalogError}
        </p>
      )}
      {results.length ? (
        <div className="catalog-grid">
          {results.map((item, index) => (
            <MediaCard
              key={item.id}
              item={item}
              index={index}
              variant={item.type === "MUSIC" ? "album" : "poster"}
              showDetails
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <div className="empty-icon">
            <Icon name="search" size={33} />
          </div>
          <h2>Belum menemukan ceritamu?</h2>
          <p>Coba kata kunci atau genre lain.</p>
          <button
            className="button button-secondary"
            onClick={() => {
              setQuery("");
              setGenre("Semua");
            }}
          >
            Reset pencarian
          </button>
        </div>
      )}
    </div>
  );
}
