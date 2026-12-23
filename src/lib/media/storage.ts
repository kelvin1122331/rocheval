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

export async function streamMedia(key: string, mime: string, range: string | null, method: string) {
  if (key.startsWith("https://")) {
    if (!isAllowedRemote(key)) throw new AppError("Domain media tidak diizinkan.", 403);
    const headers = new Headers({ ...(range ? { Range: range } : {}) });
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
  const { file, size } = await localFile(key);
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
