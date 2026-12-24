import type { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { env } from "@/config/env";
import { safeKey, mediaPath } from "@/lib/media/storage";
import { probeFileDuration } from "@/lib/media/duration";
import { localFileSize } from "@/lib/admin/upload";

export function slugify(title: string) {
  return (
    title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 100) || "judul"
  );
}
export function imageUrl(value?: string | null) {
  if (!value) return null;
  if (value.startsWith("/images/") && /^\/images\/[a-zA-Z0-9_.-]+$/.test(value)) return value;
  const match = /^\/api\/uploads\/([a-zA-Z0-9_./-]+)$/.exec(value);
  if (match && /^images\/\d{4}-\d{2}\/[a-zA-Z0-9-]+\.(jpg|png|webp)$/.test(match[1])) {
    safeKey(`uploads/${match[1]}`);
    return value;
  }
  throw new AppError("Gunakan gambar dari upload atau aset lokal yang valid.");
}
export function assetSource(value: string | null | undefined, kind: "video" | "audio") {
  if (!value) return null;
  const match = /^\/api\/uploads\/([a-zA-Z0-9_./-]+)$/.exec(value);
  if (match && match[1].startsWith(`${kind}/`)) {
    const key = `uploads/${match[1]}`;
    safeKey(key);
    return { provider: "local", objectKey: key };
  }
  if (/^demo\/[a-zA-Z0-9_.-]+$/.test(value)) {
    safeKey(value);
    return { provider: "local", objectKey: value };
  }
  try {
    const url = new URL(value);
    const allowed = env.MEDIA_ALLOWED_ORIGINS.split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (url.protocol === "https:" && !url.username && !url.password && allowed.includes(url.origin))
      return { provider: "remote", objectKey: url.href };
  } catch {
    /* invalid */
  }
  throw new AppError("Sumber harus berupa file upload atau URL HTTPS pada MEDIA_ALLOWED_ORIGINS.");
}
export function sourceMime(
  source: string | null | undefined,
  supplied: string | null | undefined,
  kind: "video" | "audio",
) {
  const supported =
    kind === "video"
      ? ["video/mp4", "video/webm", "video/ogg"]
      : [
          "audio/mpeg",
          "audio/mp3",
          "audio/ogg",
          "audio/wav",
          "audio/x-wav",
          "audio/mp4",
          "audio/aac",
          "audio/flac",
        ];
  if (supplied && !supported.includes(supplied))
    throw new AppError("Tipe sumber tidak sesuai kategori.");
  if (supplied)
    return supplied === "audio/mp3"
      ? "audio/mpeg"
      : supplied === "audio/x-wav"
        ? "audio/wav"
        : supplied;
  if (source?.toLowerCase().endsWith(".mp4")) return kind === "video" ? "video/mp4" : "audio/mp4";
  if (source?.toLowerCase().endsWith(".webm")) return "video/webm";
  if (source?.toLowerCase().endsWith(".mp3")) return "audio/mpeg";
  if (source?.toLowerCase().endsWith(".ogg")) return kind === "video" ? "video/ogg" : "audio/ogg";
  if (source?.toLowerCase().endsWith(".wav")) return "audio/wav";
  if (source?.toLowerCase().endsWith(".aac")) return "audio/aac";
  if (source?.toLowerCase().endsWith(".flac")) return "audio/flac";
  if (kind === "video") return "video/mp4";
  return "audio/mpeg";
}
export async function uniqueSlug(title: string, id?: string) {
  const base = slugify(title);
  for (let suffix = 0; suffix < 100; suffix++) {
    const slug = suffix ? `${base}-${suffix + 1}` : base;
    const existing = await getPrisma().media.findUnique({ where: { slug }, select: { id: true } });
    if (!existing || existing.id === id) return slug;
  }
  throw new AppError("Slug tidak tersedia.", 409);
}
export async function assetDuration(
  source: { provider: string; objectKey: string } | null,
  fallback?: number | null,
) {
  if (fallback) return fallback;
  if (!source || source.provider !== "local") return null;
  try {
    return await probeFileDuration(mediaPath(source.objectKey));
  } catch {
    return null;
  }
}
export async function assetData(
  mediaId: string,
  source: { provider: string; objectKey: string },
  mimeType: string,
  episodeId: string | null = null,
  duration?: number | null,
): Promise<Prisma.MediaAssetCreateManyInput> {
  const size = source.provider === "local" ? await localFileSize(source.objectKey) : null;
  return {
    mediaId,
    episodeId,
    provider: source.provider,
    objectKey: source.objectKey,
    mimeType,
    size,
    duration: duration ?? null,
    isDemo: source.objectKey.startsWith("demo/"),
  };
}
