import { createWriteStream } from "node:fs";
import { mkdir, open, readdir, rename, stat, unlink } from "node:fs/promises";
import { dirname, extname } from "node:path";
import { randomUUID } from "node:crypto";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { env } from "@/config/env";
import { AppError } from "@/lib/errors";
import { mediaPath } from "@/lib/media/storage";
import { probeFileDuration } from "@/lib/media/duration";

export const uploadKinds = ["images", "video", "audio"] as const;
export type UploadKind = (typeof uploadKinds)[number];
export type UploadedFile = {
  key: string;
  url: string;
  mimeType: string;
  size: number;
  originalName: string;
  duration: number | null;
};

const types = {
  "image/jpeg": { folder: "images", ext: "jpg", signature: 0xffd8ff },
  "image/png": { folder: "images", ext: "png", signature: 0x89504e },
  "image/webp": { folder: "images", ext: "webp", signature: 0x52494646 },
  "video/mp4": { folder: "video", ext: "mp4", signature: 0 },
  "video/webm": { folder: "video", ext: "webm", signature: 0x1a45df },
  "video/ogg": { folder: "video", ext: "ogv", signature: 0x4f676753 },
  "audio/mpeg": { folder: "audio", ext: "mp3", signature: 0 },
  "audio/mp3": { folder: "audio", ext: "mp3", signature: 0 },
  "audio/ogg": { folder: "audio", ext: "ogg", signature: 0x4f676753 },
  "audio/wav": { folder: "audio", ext: "wav", signature: 0x52494646 },
  "audio/x-wav": { folder: "audio", ext: "wav", signature: 0x52494646 },
  "audio/mp4": { folder: "audio", ext: "m4a", signature: 0 },
  "audio/aac": { folder: "audio", ext: "aac", signature: 0 },
  "audio/flac": { folder: "audio", ext: "flac", signature: 0x664c6143 },
} as const;

const mimeByExtension: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".ogv": "video/ogg",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
};

const canonicalMime: Record<string, string> = {
  "audio/mp3": "audio/mpeg",
  "audio/x-wav": "audio/wav",
};

export function uploadLimitMb(kind: string) {
  if (kind === "images") return env.UPLOAD_MAX_IMAGE_MB;
  if (kind === "video") return env.UPLOAD_MAX_VIDEO_MB;
  if (kind === "audio") return env.UPLOAD_MAX_AUDIO_MB;
  throw new AppError("Kategori upload tidak valid.", 400);
}

function resolveUpload(kind: string, mimeType?: string | null, originalName?: string | null) {
  if (!uploadKinds.includes(kind as UploadKind))
    throw new AppError("Kategori upload tidak valid.", 400);
  const fromName = mimeByExtension[extname(originalName ?? "").toLowerCase()];
  const mime = (canonicalMime[mimeType ?? ""] ?? mimeType) || fromName || "";
  const config = types[mime as keyof typeof types];
  if (!config) throw new AppError("Tipe file tidak diizinkan.", 415);
  if (config.folder !== kind) throw new AppError("Kategori file tidak sesuai.", 415);
  const limit = uploadLimitMb(kind) * 1024 * 1024;
  return {
    ...config,
    mimeType: mime,
    originalName: originalName ?? "upload",
    limit,
    limitMb: uploadLimitMb(kind),
  };
}

function validateContent(mimeType: string, data: Buffer) {
  if (data.length < 12) throw new AppError("File tidak valid.", 415);
  const config = types[mimeType as keyof typeof types];
  if (!config) throw new AppError("Tipe file tidak diizinkan.", 415);
  if (
    config.signature &&
    data.readUIntBE(0, config.signature > 0xffffff ? 4 : 3) !== config.signature
  )
    throw new AppError("Isi file tidak sesuai dengan tipe.", 415);
  if (mimeType === "image/webp" && data.toString("ascii", 8, 12) !== "WEBP")
    throw new AppError("Isi file WebP tidak valid.", 415);
  if (
    (mimeType === "audio/wav" || mimeType === "audio/x-wav") &&
    data.toString("ascii", 8, 12) !== "WAVE"
  )
    throw new AppError("Isi file WAV tidak valid.", 415);
  if (
    (mimeType === "video/mp4" || mimeType === "audio/mp4") &&
    data.toString("ascii", 4, 8) !== "ftyp"
  )
    throw new AppError("Isi file MP4 tidak valid.", 415);
  if (
    (mimeType === "audio/mpeg" || mimeType === "audio/mp3") &&
    !(data.toString("ascii", 0, 3) === "ID3" || (data[0] === 0xff && (data[1] & 0xe0) === 0xe0))
  )
    throw new AppError("Isi file MP3 tidak valid.", 415);
  if (mimeType === "audio/aac" && !(data[0] === 0xff && (data[1] & 0xf6) === 0xf0))
    throw new AppError("Isi file AAC tidak valid.", 415);
}

function cleanName(name: string) {
  return name.replace(/[^a-zA-Z0-9_. -]/g, "_").slice(0, 150) || "upload";
}

async function clearStaleParts(folder: string) {
  try {
    const entries = await readdir(folder);
    const cutoff = Date.now() - 60 * 60 * 1000;
    for (const entry of entries) {
      if (!entry.endsWith(".part")) continue;
      const path = `${folder}/${entry}`;
      const info = await stat(path).catch(() => null);
      if (info && info.mtimeMs < cutoff) await unlink(path).catch(() => {});
    }
  } catch {
    // The upload folder may not exist yet.
  }
}

async function finalize(tempPath: string, size: number, meta: ReturnType<typeof resolveUpload>) {
  if (size < 12) {
    await unlink(tempPath).catch(() => {});
    throw new AppError("File tidak valid.", 415);
  }
  const handle = await open(tempPath, "r");
  const head = Buffer.alloc(16);
  try {
    await handle.read(head, 0, 16, 0);
  } finally {
    await handle.close();
  }
  try {
    validateContent(meta.mimeType, head);
  } catch (error) {
    await unlink(tempPath).catch(() => {});
    throw error;
  }
  const date = new Date().toISOString().slice(0, 7);
  const key = `uploads/${meta.folder}/${date}/${randomUUID()}.${meta.ext}`;
  const target = mediaPath(key);
  await mkdir(dirname(target), { recursive: true });
  await rename(tempPath, target);
  const duration = meta.folder === "images" ? null : await probeFileDuration(target, meta.mimeType);
  return {
    key,
    url: `/api/uploads/${key.slice("uploads/".length)}`,
    mimeType: meta.mimeType,
    size,
    originalName: cleanName(meta.originalName ?? "upload"),
    duration: duration ?? null,
  } satisfies UploadedFile;
}

/** Buffered upload for small multipart requests (kept for API compatibility and tests). */
export async function storeUpload(file: File, kind: string): Promise<UploadedFile> {
  if (!file || typeof file === "string" || !file.size) throw new AppError("Pilih file yang valid.");
  const meta = resolveUpload(kind, file.type, file.name);
  if (file.size > meta.limit) throw new AppError(`Ukuran file melebihi ${meta.limitMb} MB.`, 413);
  const data = Buffer.from(await file.arrayBuffer());
  validateContent(meta.mimeType, data);
  const date = new Date().toISOString().slice(0, 7);
  const key = `uploads/${meta.folder}/${date}/${randomUUID()}.${meta.ext}`;
  const target = mediaPath(key);
  await mkdir(dirname(target), { recursive: true });
  const handle = await open(target, "wx", 0o600);
  try {
    await handle.writeFile(data);
  } finally {
    await handle.close();
  }
  const duration = meta.folder === "images" ? null : await probeFileDuration(target, meta.mimeType);
  return {
    key,
    url: `/api/uploads/${key.slice("uploads/".length)}`,
    mimeType: meta.mimeType,
    size: data.length,
    originalName: cleanName(file.name),
    duration: duration ?? null,
  };
}

/**
 * Streams a raw request body to disk with backpressure so large videos never
 * occupy the whole file in memory. The request body is the file itself.
 */
export async function storeUploadStream(
  body: ReadableStream<Uint8Array> | null,
  options: { kind: string; mimeType?: string | null; originalName?: string | null },
): Promise<UploadedFile> {
  if (!body) throw new AppError("Pilih file yang akan diunggah.");
  const meta = resolveUpload(options.kind, options.mimeType, options.originalName);
  const date = new Date().toISOString().slice(0, 7);
  const tempKey = `uploads/${meta.folder}/${date}/.${randomUUID()}.part`;
  const tempPath = mediaPath(tempKey);
  await mkdir(dirname(tempPath), { recursive: true });
  await clearStaleParts(dirname(tempPath));
  let size = 0;
  const counter = new Transform({
    transform(chunk: Uint8Array, _encoding, callback) {
      size += chunk.length;
      if (size > meta.limit)
        return callback(new AppError(`Ukuran file melebihi ${meta.limitMb} MB.`, 413));
      callback(null, chunk);
    },
  });
  try {
    await pipeline(
      Readable.fromWeb(body as import("stream/web").ReadableStream<Uint8Array>),
      counter,
      createWriteStream(tempPath, { flags: "wx", mode: 0o600 }),
    );
  } catch (error) {
    await unlink(tempPath).catch(() => {});
    throw error;
  }
  return finalize(tempPath, size, meta);
}

export async function localFileSize(key: string) {
  try {
    const info = await stat(mediaPath(key));
    return info.isFile() ? info.size : null;
  } catch {
    return null;
  }
}
