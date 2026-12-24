import { describe, expect, it } from "vitest";
import { catalog, getMedia } from "@/data/catalog";
import { localStorage } from "@/lib/media/storage";
import { formatPrice } from "@/config/plans";
import { siteConfig } from "@/config/site";
import { toMediaItem } from "@/lib/catalog";
import type { Media } from "@prisma/client";

describe("katalog contoh", () => {
  it("memiliki ID dan slug unik", () => {
    expect(new Set(catalog.map((item) => item.id)).size).toBe(catalog.length);
    expect(new Set(catalog.map((item) => item.slug)).size).toBe(catalog.length);
  });
  it("mencakup tiga kategori", () => {
    expect(new Set(catalog.map((item) => item.type))).toEqual(new Set(["DRAMA", "MOVIE", "MUSIC"]));
  });
  it("menemukan judul melalui slug", () => {
    expect(getMedia("di-balik-gerbang-waktu")?.id).toBe("time");
  });
  it("memakai KoiStream untuk identitas demo tanpa menimpa artis yang diedit admin", () => {
    const source: Media = {
      id: "dusk",
      slug: "after-the-dusk",
      title: "After the Dusk",
      type: "MUSIC",
      status: "PUBLISHED",
      year: 2025,
      rating: null,
      ageRating: null,
      genres: [],
      cast: [],
      rightsConfirmed: true,
      posterUrl: null,
      backdropUrl: null,
      duration: null,
      premium: false,
      description: "Komposisi dari NOVA Collective.",
      artist: "NOVA Collective",
      album: null,
      episodeTotal: null,
      releaseDate: null,
      popularity: 0,
      trending: 0,
      featured: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    expect(siteConfig.name).toBe("KoiStream");
    expect(toMediaItem(source).artist).toBe("KoiStream");
    expect(toMediaItem(source).description).toBe("Komposisi dari KoiStream.");
    expect(toMediaItem({ ...source, artist: "Artis baru" }).artist).toBe("Artis baru");
  });
});

describe("penyimpanan media dan harga", () => {
  it("menolak traversal path", () => {
    expect(() => localStorage.publicUrl("../secret")).toThrow();
    expect(() => localStorage.publicUrl("/secret")).toThrow();
  });
  it("menghasilkan URL media lokal", () => {
    expect(localStorage.publicUrl("sample/video.mp4")).toBe("/media/sample/video.mp4");
  });
  it("memformat harga IDR", () => {
    expect(formatPrice(49000)).toContain("49.000");
  });
});
