"use client";

import { useState } from "react";
import { type Category } from "@/data/catalog";
import { Hero } from "@/components/media/hero";
import { CategoryTabs } from "@/components/media/category-tabs";
import { Section } from "@/components/media/section";
import { ContinueCard } from "@/components/media/continue-card";
import { MediaCard } from "@/components/media/media-card";
import { Icon } from "@/components/ui/icon";
import { siteConfig } from "@/config/site";
import { useApp } from "@/components/providers/app-provider";

export function HomeContent() {
  const [category, setCategory] = useState<Category | "ALL">("ALL");
  const { items, historyEntries, catalogError } = useApp();
  const dramas = items.filter((item) => item.type === "DRAMA" && item.id !== "time");
  const movies = items.filter((item) => item.type === "MOVIE");
  const music = items.filter((item) => item.type === "MUSIC");
  const newest = [...items]
    .sort((a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? "") || b.year - a.year)
    .slice(0, 5);
  const popular = [...items].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)).slice(0, 5);
  const trending = [...items].sort((a, b) => (b.trending ?? 0) - (a.trending ?? 0)).slice(0, 5);
  const recent = historyEntries.filter((entry) => !entry.completed).slice(0, 3);
  const suggestions = items.filter((item) => ["palace", "desert", "dusk"].includes(item.id));
  return (
    <>
      <Hero />
      <CategoryTabs onChange={setCategory} />
      {catalogError && (
        <p className="form-error home-error" role="alert">
          {catalogError}
        </p>
      )}
      {category === "ALL" && (
        <Section
          title={recent.length ? "Lanjutkan menikmati" : "Mulai cerita pertamamu"}
          href={recent.length ? "/riwayat" : "/jelajahi"}
          className="continue-section"
        >
          <div className="continue-grid">
            {recent.length
              ? recent.map((entry) => (
                  <ContinueCard
                    key={entry.id}
                    id={entry.mediaId}
                    episode={
                      entry.episode
                        ? `Musim ${entry.episode.season} · Episode ${entry.episode.number}`
                        : entry.media.type === "MUSIC"
                          ? "Musik"
                          : "Film"
                    }
                    remaining={
                      entry.position
                        ? `Posisi ${Math.floor(entry.position / 60)}:${String(entry.position % 60).padStart(2, "0")}`
                        : "Mulai dari awal"
                    }
                    progress={Math.min(
                      100,
                      (entry.position / (entry.media.type === "MUSIC" ? 18 : 12)) * 100,
                    )}
                    href={`/judul/${entry.media.slug}?play=1${entry.episodeId ? `&episode=${entry.episodeId}` : ""}`}
                  />
                ))
              : suggestions.map((item) => (
                  <ContinueCard
                    key={item.id}
                    id={item.id}
                    episode={
                      item.type === "MUSIC"
                        ? "Musik"
                        : item.type === "MOVIE"
                          ? "Film"
                          : "Drama China"
                    }
                    remaining={item.premium ? "Premium" : "Tersedia gratis"}
                    progress={0}
                    href={`/judul/${item.slug}`}
                  />
                ))}
          </div>
        </Section>
      )}
      {(category === "ALL" || category === "DRAMA") && (
        <Section
          title="Drama China pilihan"
          subtitle="Cerita yang tinggal di hati, setelah layar padam."
          href="/drama-china"
        >
          <div className="poster-grid">
            {dramas.map((item, index) => (
              <MediaCard key={item.id} item={item} index={index} />
            ))}
          </div>
        </Section>
      )}
      {(category === "ALL" || category === "MOVIE") && (
        <Section
          title="Film untuk malam ini"
          subtitle="Dari dunia lain, untuk sudut nyamanmu."
          href="/film"
        >
          <div className="movie-grid">
            {movies.map((item, index) => (
              <MediaCard key={item.id} item={item} variant="landscape" index={index} />
            ))}
          </div>
        </Section>
      )}
      {(category === "ALL" || category === "MUSIC") && (
        <Section
          title="Musik untuk setiap suasana"
          subtitle="Temukan soundtrack untuk harimu."
          href="/musik"
        >
          <div className="album-grid">
            {music.map((item, index) => (
              <MediaCard key={item.id} item={item} variant="album" index={index} />
            ))}
          </div>
        </Section>
      )}
      {category === "ALL" && (
        <>
          {[
            [
              "Terbaru minggu ini",
              "Cerita dan lagu yang baru hadir.",
              "/jelajahi?sort=terbaru",
              newest,
            ],
            [
              "Paling populer",
              "Pilihan yang paling banyak dinikmati.",
              "/jelajahi?sort=populer",
              popular,
            ],
            [
              "Sedang trending",
              "Temukan apa yang sedang dibicarakan.",
              "/jelajahi?sort=trending",
              trending,
            ],
          ].map(([title, subtitle, href, list]) => (
            <Section
              key={title as string}
              title={title as string}
              subtitle={subtitle as string}
              href={href as string}
            >
              <div className="poster-grid">
                {(list as typeof items).map((item, index) => (
                  <MediaCard key={item.id} item={item} index={index} />
                ))}
              </div>
            </Section>
          ))}
        </>
      )}
      <div className="home-banner">
        <div className="banner-icon">
          <Icon name="headphones" size={29} />
        </div>
        <div>
          <h3>Satu tempat. Tak terbatas cerita.</h3>
          <p>Drama, film, dan musik — semuanya ada di {siteConfig.name}.</p>
        </div>
        <span className="banner-tag">
          DIBUAT UNTUK KAMU <Icon name="sparkles" size={15} />
        </span>
      </div>
    </>
  );
}
