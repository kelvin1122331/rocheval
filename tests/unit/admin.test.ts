import { describe, expect, it } from "vitest";
import { usernameSchema } from "@/lib/validations/auth";
import { grantInput, mediaInput, passwordChangeInput } from "@/lib/admin/validation";
import { assetSource, imageUrl, slugify } from "@/lib/admin/media";

const base = {
  title: "Judul Baru",
  description: "Deskripsi konten yang cukup panjang.",
  genres: ["Romansa"],
  year: 2026,
  status: "DRAFT",
  premium: false,
  rightsConfirmed: true,
};
describe("validasi admin", () => {
  it("melindungi username admin dan menerima username pengguna biasa", () => {
    expect(usernameSchema.safeParse("admin00").success).toBe(false);
    expect(usernameSchema.safeParse("Admin_User").success).toBe(false);
    expect(usernameSchema.safeParse("pengguna_12").success).toBe(true);
  });
  it("memvalidasi hak dan metadata konten", () => {
    expect(mediaInput.safeParse(base).success).toBe(true);
    expect(mediaInput.safeParse({ ...base, genres: [] }).success).toBe(false);
    expect(mediaInput.safeParse({ ...base, rightsConfirmed: "true" }).success).toBe(false);
  });
  it("memvalidasi password admin dan konfirmasi", () => {
    expect(
      passwordChangeInput.safeParse({
        currentPassword: "lama",
        newPassword: "baru-aman-2026",
        confirmPassword: "baru-aman-2026",
      }).success,
    ).toBe(true);
    expect(
      passwordChangeInput.safeParse({
        currentPassword: "lama",
        newPassword: "pendek",
        confirmPassword: "pendek",
      }).success,
    ).toBe(false);
    expect(
      passwordChangeInput.safeParse({
        currentPassword: "lama",
        newPassword: "baru-aman-2026",
        confirmPassword: "tidak-sama",
      }).success,
    ).toBe(false);
  });
  it("memvalidasi tanggal custom", () => {
    expect(
      grantInput.safeParse({
        username: "pengguna",
        custom: true,
        startsAt: "2026-01-01T00:00:00.000Z",
        endsAt: "2026-01-02T00:00:00.000Z",
      }).success,
    ).toBe(true);
    expect(
      grantInput.safeParse({ username: "pengguna", custom: true, startsAt: "salah" }).success,
    ).toBe(false);
  });
  it("membatasi sumber dan gambar internal", () => {
    expect(slugify("Drama & Film!")).toBe("drama-film");
    expect(imageUrl("/images/drama-moon.jpg")).toBe("/images/drama-moon.jpg");
    expect(() => imageUrl("javascript:alert(1)")).toThrow();
    expect(() => assetSource("http://example.com/video.mp4", "video")).toThrow();
    expect(assetSource("/api/uploads/video/2026-12/file.mp4", "video")).toEqual({
      provider: "local",
      objectKey: "uploads/video/2026-12/file.mp4",
    });
  });
});
