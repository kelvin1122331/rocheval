import { describe, expect, it } from "vitest";
import { ACCESS_RULES, accessNote, accessShortLabel } from "@/config/access";
import { previewByteLimit } from "@/lib/media/storage";

describe("aturan akses konten", () => {
  it("memberi tiga episode drama dan pratinjau satu menit film secara gratis", () => {
    expect(ACCESS_RULES.freeDramaEpisodes).toBe(3);
    expect(ACCESS_RULES.freeMovieSeconds).toBe(60);
    expect(accessShortLabel("DRAMA")).toBe("3 EP GRATIS");
    expect(accessShortLabel("MOVIE")).toBe("1 MENIT GRATIS");
    expect(accessShortLabel("MUSIC")).toBe("GRATIS");
    expect(accessNote("DRAMA")).toBe("3 episode pertama gratis");
    expect(accessNote("MOVIE")).toBe("Pratinjau 1 menit");
  });

  it("membatasi byte pratinjau film secara proporsional", () => {
    expect(previewByteLimit(1000, 120, 60)).toBe(500);
    expect(previewByteLimit(1000, 30, 60)).toBe(1000);
    expect(previewByteLimit(1000, 120, null)).toBe(1000);
    expect(previewByteLimit(1000, null, 60)).toBe(1000);
  });
});
