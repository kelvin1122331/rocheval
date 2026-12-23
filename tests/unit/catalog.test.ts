import { describe, expect, it } from "vitest";
import { catalog, getMedia } from "@/data/catalog";
import { localStorage } from "@/lib/media/storage";
import { formatPrice } from "@/config/plans";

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
