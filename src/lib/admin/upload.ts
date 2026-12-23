import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { env } from "@/config/env";
import { AppError } from "@/lib/errors";
import { mediaPath } from "@/lib/media/storage";

const types = {
  "image/jpeg": ["images", "jpg", 0xffd8ff],
  "image/png": ["images", "png", 0x89504e],
  "image/webp": ["images", "webp", 0x52494646],
  "video/mp4": ["video", "mp4", 0],
  "video/webm": ["video", "webm", 0x1a45df],
  "video/ogg": ["video", "ogv", 0x4f676753],
  "audio/mpeg": ["audio", "mp3", 0],
  "audio/mp3": ["audio", "mp3", 0],
  "audio/ogg": ["audio", "ogg", 0x4f676753],
  "audio/wav": ["audio", "wav", 0x52494646],
  "audio/x-wav": ["audio", "wav", 0x52494646],
  "audio/mp4": ["audio", "m4a", 0],
  "audio/aac": ["audio", "aac", 0],
  "audio/flac": ["audio", "flac", 0x664c6143],
} as const;
export async function storeUpload(file: File, kind: string) {
  if (!file || typeof file === "string" || !file.size) throw new AppError("Pilih file yang valid.");
  const config = types[file.type as keyof typeof types];
  if (!config) throw new AppError("Tipe file tidak diizinkan.", 415);
  const [folder, ext, signature] = config;
  if (folder !== kind) throw new AppError("Kategori file tidak sesuai.", 415);
  const limit =
    (folder === "images"
      ? env.UPLOAD_MAX_IMAGE_MB
      : folder === "video"
        ? env.UPLOAD_MAX_VIDEO_MB
        : env.UPLOAD_MAX_AUDIO_MB) *
    1024 *
    1024;
  if (file.size > limit)
    throw new AppError(`Ukuran file melebihi ${Math.round(limit / 1024 / 1024)} MB.`, 413);
  const data = Buffer.from(await file.arrayBuffer());
  if (data.length < 12) throw new AppError("File tidak valid.", 415);
  if (signature && data.readUIntBE(0, signature > 0xffffff ? 4 : 3) !== signature)
    throw new AppError("Isi file tidak sesuai dengan tipe.", 415);
  if (file.type === "image/webp" && data.toString("ascii", 8, 12) !== "WEBP")
    throw new AppError("Isi file WebP tidak valid.", 415);
  if (
    (file.type === "audio/wav" || file.type === "audio/x-wav") &&
    data.toString("ascii", 8, 12) !== "WAVE"
  )
    throw new AppError("Isi file WAV tidak valid.", 415);
  if (
    (file.type === "video/mp4" || file.type === "audio/mp4") &&
    data.toString("ascii", 4, 8) !== "ftyp"
  )
    throw new AppError("Isi file MP4 tidak valid.", 415);
  if (
    (file.type === "audio/mpeg" || file.type === "audio/mp3") &&
    !(data.toString("ascii", 0, 3) === "ID3" || (data[0] === 0xff && (data[1] & 0xe0) === 0xe0))
  )
    throw new AppError("Isi file MP3 tidak valid.", 415);
  if (file.type === "audio/aac" && !(data[0] === 0xff && (data[1] & 0xf6) === 0xf0))
    throw new AppError("Isi file AAC tidak valid.", 415);
  const date = new Date().toISOString().slice(0, 7);
  const key = `uploads/${folder}/${date}/${randomUUID()}.${ext}`;
  const target = mediaPath(key);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, data, { flag: "wx", mode: 0o600 });
  return {
    key,
    url: `/api/uploads/${key.slice("uploads/".length)}`,
    mimeType: file.type,
    size: data.length,
    originalName: file.name.replace(/[^a-zA-Z0-9_. -]/g, "_").slice(0, 150),
  };
}
