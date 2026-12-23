import { NextRequest } from "next/server";
import { env } from "@/config/env";
import { AppError } from "@/lib/errors";

const buckets = new Map<string, { count: number; resetAt: number }>();

function firstHeader(value: string | null) {
  return value?.split(",")[0]?.trim() ?? "";
}

function addAuthority(allowed: Set<string>, protocol: string, authority: string) {
  if (!authority || /[\/\\@?#,\s]/.test(authority)) return;
  try {
    const url = new URL(`${protocol}://${authority}`);
    if (url.host) allowed.add(url.origin);
  } catch {
    // Invalid proxy headers must not change the allowlist.
  }
}

export function assertSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  const allowed = new Set([new URL(env.APP_URL).origin, request.nextUrl.origin]);
  const forwardedProtocol = firstHeader(request.headers.get("x-forwarded-proto"));
  const protocol = /^(http|https)$/.test(forwardedProtocol)
    ? forwardedProtocol
    : request.nextUrl.protocol.replace(":", "");
  addAuthority(allowed, protocol, firstHeader(request.headers.get("x-forwarded-host")));
  addAuthority(allowed, protocol, firstHeader(request.headers.get("host")));
  const sandboxId = process.env.E2B_SANDBOX_ID;
  if (process.env.E2B_SANDBOX === "true" && sandboxId && /^[a-z0-9-]+$/i.test(sandboxId)) {
    const port = process.env.PORT || "3000";
    if (/^\d+$/.test(port)) addAuthority(allowed, "https", `${port}-${sandboxId}.e2b.app`);
  }
  if (origin) {
    try {
      if (allowed.has(new URL(origin).origin)) {
        if (request.headers.get("sec-fetch-site") !== "cross-site") return;
      }
    } catch {
      // Malformed and opaque origins are not allowed.
    }
    throw new AppError("Permintaan ditolak.", 403);
  }
  if (request.headers.get("sec-fetch-site") === "cross-site")
    throw new AppError("Permintaan ditolak.", 403);
}

export function rateLimit(key: string, limit = 10, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  if (buckets.size > 10000)
    for (const [id, bucket] of buckets) if (bucket.resetAt < now) buckets.delete(id);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (bucket.count >= limit)
    throw new AppError("Terlalu banyak percobaan. Silakan coba lagi nanti.", 429);
  bucket.count++;
}

export function requestKey(request: NextRequest, scope: string) {
  return `${scope}:${request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}`;
}
