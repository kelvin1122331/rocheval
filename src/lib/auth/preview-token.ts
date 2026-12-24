import { createHmac, timingSafeEqual } from "node:crypto";

export const PREVIEW_SESSION_DURATION = 12 * 60 * 60 * 1000;

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update(`nova-preview:${payload}`).digest();
}

export function createPreviewToken(sessionHash: string) {
  const secret = process.env.SESSION_SECRET;
  if (process.env.E2B_SANDBOX !== "true" || !secret || !/^[a-f0-9]{64}$/.test(sessionHash))
    return undefined;
  const payload = Buffer.from(
    JSON.stringify({ hash: sessionHash, expiresAt: Date.now() + PREVIEW_SESSION_DURATION }),
  ).toString("base64url");
  return `v1.${payload}.${signature(payload, secret).toString("base64url")}`;
}

export function previewTokenHash(token: string) {
  const secret = process.env.SESSION_SECRET;
  if (process.env.E2B_SANDBOX !== "true" || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1" || !parts[1] || !parts[2]) return null;
  const supplied = Buffer.from(parts[2], "base64url");
  const expected = signature(parts[1], secret);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(parts[1], "base64url").toString()) as {
      hash?: unknown;
      expiresAt?: unknown;
    };
    if (
      typeof data.hash !== "string" ||
      !/^[a-f0-9]{64}$/.test(data.hash) ||
      typeof data.expiresAt !== "number" ||
      data.expiresAt <= Date.now()
    )
      return null;
    return data.hash;
  } catch {
    return null;
  }
}
