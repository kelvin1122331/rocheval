"use client";

import { useState } from "react";
import Image from "next/image";

import { heroSlides, getMedia } from "@/data/catalog";
import { Icon } from "@/components/ui/icon";
import { useApp } from "@/components/providers/app-provider";
import { siteConfig } from "@/config/site";

export function Hero() {
  const [slide, setSlide] = useState(0);
  const { setSelected, favorites, toggleFavorite, playTrack, authReady, items } = useApp();
  const item =
    items.find((entry) => entry.id === heroSlides[slide]) ?? getMedia(heroSlides[slide])!;
  return (
    <section className={`hero hero-${item.id}`} aria-label="Pilihan unggulan">
      <Image
        key={item.id}
        src={item.backdrop ?? item.poster}
        alt={
          item.id === "time"
            ? "Pasangan dalam busana tradisional di istana China saat senja"
            : item.title
        }
        fill
        priority
        sizes="(max-width: 800px) 100vw, 85vw"
        className="hero-image"
      />
      <div className="hero-gradient" />
      <div className="hero-content">
        <div className="hero-eyebrow">
          <Icon name="sparkles" size={15} />
          <span>
            {item.id === "time"
              ? "PILIHAN EDITOR"
              : item.type === "MOVIE"
                ? "FILM PILIHAN"
                : "MUSIK PILIHAN"}
          </span>
        </div>
        <div className="hero-title">
          <h1>
            {item.id === "time" ? (
              <>
                Di Balik
                <br />
                Gerbang Waktu<span>.</span>
              </>
            ) : (
              item.title
            )}
          </h1>
        </div>
        <div className="hero-meta">
          <span className="hero-rating">
            <Icon name="star" size={14} fill="currentColor" />
            {item.rating.toFixed(1)}
          </span>
          <span>{item.year}</span>
          <i />
          <span>{item.episodes ? `${item.episodes} Episode` : item.duration}</span>
          <i />
          <span>
            {item.type === "DRAMA" ? "Drama China" : item.type === "MOVIE" ? "Film" : "Musik"}
          </span>
          <span className="age-rating">{item.ageRating}</span>
        </div>
        <p className="hero-description">{item.description}</p>
        <div className="hero-actions">
          <button
            className="button button-primary"
            onClick={() => (item.type === "MUSIC" ? playTrack(item) : setSelected(item))}
          >
            <Icon
              name={item.type === "MUSIC" ? "headphones" : "play"}
              size={18}
              fill={item.type === "MUSIC" ? "none" : "currentColor"}
            />
            {item.type === "MUSIC" ? "Dengarkan musik" : "Tonton sekarang"}
          </button>
          <button className="button button-secondary" onClick={() => setSelected(item)}>
            <Icon name="info" size={19} />
            Lihat detail
          </button>
          <button
            className={`hero-favorite ${favorites.includes(item.id) ? "saved" : ""}`}
            aria-label={favorites.includes(item.id) ? "Hapus dari favorit" : "Simpan ke favorit"}
            disabled={!authReady}
            onClick={() => void toggleFavorite(item.id)}
          >
            <Icon name={favorites.includes(item.id) ? "check" : "plus"} size={23} />
          </button>
        </div>
      </div>
      <div className="hero-original">
        <span>{siteConfig.shortName.slice(0, 1)}</span> {siteConfig.shortName}{" "}
        {item.type === "MUSIC" ? "SOUNDS" : "ORIGINAL"}
      </div>
      <div className="hero-pagination">
        <span className="slide-number">
          0{slide + 1}
          <small> / 0{heroSlides.length}</small>
        </span>
        <div className="slide-dots">
          {heroSlides.map((id, index) => (
            <button
              key={id}
              className={slide === index ? "active" : ""}
              onClick={() => setSlide(index)}
              aria-label={`Tampilkan unggulan ${index + 1}`}
              aria-pressed={slide === index}
            />
          ))}
        </div>
        <button
          className="hero-arrow"
          onClick={() => setSlide((slide + heroSlides.length - 1) % heroSlides.length)}
          aria-label="Unggulan sebelumnya"
        >
          <Icon name="chevronLeft" size={19} />
        </button>
        <button
          className="hero-arrow"
          onClick={() => setSlide((slide + 1) % heroSlides.length)}
          aria-label="Unggulan berikutnya"
        >
          <Icon name="chevronRight" size={19} />
        </button>
      </div>
    </section>
  );
}
