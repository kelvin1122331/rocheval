import { describe, expect, it } from "vitest";
import { probeFileDuration } from "@/lib/media/duration";

describe("durasi media", () => {
  it("membaca durasi MP4 tanpa alat eksternal", async () => {
    await expect(probeFileDuration("media/demo/film.mp4", "video/mp4")).resolves.toBe(75);
    await expect(probeFileDuration("media/demo/drama.mp4", "video/mp4")).resolves.toBe(12);
  });

  it("memperkirakan durasi MP3 dari bitrate frame pertama", async () => {
    const value = await probeFileDuration("media/demo/dusk.mp3", "audio/mpeg");
    expect(value).not.toBeNull();
    expect(value!).toBeGreaterThan(15);
    expect(value!).toBeLessThan(22);
  });

  it("mengembalikan null untuk tipe yang tidak didukung", async () => {
    await expect(probeFileDuration("media/demo/film.mp4", "video/webm")).resolves.toBeNull();
  });
});
