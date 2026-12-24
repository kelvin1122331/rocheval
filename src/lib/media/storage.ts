import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
import { Readable } from "node:stream";
import { env } from "@/config/env";
import { AppError } from "@/lib/errors";

export function safeKey(key: string) {
  if (!key || key.includes("..") || key.includes("\\") || key.startsWith("/") || key.includes("\0"))
    throw new AppError("Kunci media tidak valid.", 400);
  return key;
}

// Legacy helper for constructing internal keys; actual playback URLs are guarded API routes.
export const localStorage = {
  publicUrl(key: string) {
    return `${env.MEDIA_PUBLIC_URL.replace(/\/$/, "")}/${safeKey(key)}`;
  },
};
export function getMediaStorage() {
  return localStorage;
}

export function mediaPath(key: string) {
  const root = resolve(process.cwd(), env.MEDIA_ROOT);
  const target = resolve(root, safeKey(key));
  const rel = relative(root, target);
  if (rel.startsWith("..") || isAbsolute(rel)) throw new AppError("Lokasi media tidak valid.", 400);
  return target;
}

export function isAllowedRemote(key: string) {
  const url = new URL(key);
  const allowed = env.MEDIA_ALLOWED_ORIGINS.split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return url.protocol === "https:" && allowed.includes(url.origin);
}

export async function localFile(key: string) {
  const file = mediaPath(key);
  try {
    const metadata = await stat(file);
    if (!metadata.isFile()) throw new Error();
    return { file, size: metadata.size };
  } catch {
    throw new AppError("File media tidak tersedia.", 404);
  }
}

export function previewByteLimit(
  size: number,
  duration: number | null | undefined,
  previewSeconds: number | null | undefined,
) {
  if (!previewSeconds || !duration || duration <= previewSeconds) return size;
  return Math.min(size, Math.max(1, Math.ceil((size * previewSeconds) / duration)));
}

export async function streamMedia(
  key: string,
  mime: string,
  range: string | null,
  method: string,
  limit?: { previewSeconds: number | null; duration: number | null },
) {
  if (key.startsWith("https://")) {
    if (!isAllowedRemote(key)) throw new AppError("Domain media tidak diizinkan.", 403);
    let cap: number | null = null;
    if (limit?.previewSeconds && limit.duration && limit.duration > limit.previewSeconds) {
      const probe = await fetch(key, { method: "HEAD", redirect: "error", cache: "no-store" });
      const total = Number(probe.headers.get("content-length"));
      if (Number.isFinite(total) && total > 0)
        cap = previewByteLimit(total, limit.duration, limit.previewSeconds);
    }
    let outgoingRange = range;
    if (cap) {
      if (!range) outgoingRange = `bytes=0-${cap - 1}`;
      else {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (match && match[1]) {
          const start = Number(match[1]);
          if (start >= cap)
            return new Response(null, {
              status: 416,
              headers: { "Content-Range": `bytes */${cap}` },
            });
          outgoingRange = `bytes=${start}-${match[2] ? Math.min(Number(match[2]), cap - 1) : cap - 1}`;
        }
      }
    }
    const headers = new Headers({ ...(outgoingRange ? { Range: outgoingRange } : {}) });
    const result = await fetch(key, {
      method: method === "HEAD" ? "HEAD" : "GET",
      headers,
      redirect: "error",
      cache: "no-store",
    });
    const outgoing = new Headers({
      "Content-Type": mime,
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
    });
    for (const name of ["content-length", "content-range", "accept-ranges"]) {
      const value = result.headers.get(name);
      if (value) outgoing.set(name, value);
    }
    return new Response(method === "HEAD" ? null : result.body, {
      status: result.status,
      headers: outgoing,
    });
  }
  const { file, size: fileSize } = await localFile(key);
  const size = limit ? previewByteLimit(fileSize, limit.duration, limit.previewSeconds) : fileSize;
  const headers = new Headers({
    "Content-Type": mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  let start = 0;
  let end = size - 1;
  let status = 200;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) {
      headers.set("Content-Range", `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    }
    if (!match[1]) {
      start = Math.max(size - Number(match[2]), 0);
    } else {
      start = Number(match[1]);
      if (match[2]) end = Math.min(Number(match[2]), end);
    }
    if (start > end || start >= size) {
      headers.set("Content-Range", `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    }
    status = 206;
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  }
  headers.set("Content-Length", String(end - start + 1));
  return new Response(
    method === "HEAD"
      ? null
      : (Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream),
    { status, headers },
  );
}
