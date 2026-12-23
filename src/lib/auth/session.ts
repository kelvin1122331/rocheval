import { createHash, createHmac, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { getPrisma } from "@/lib/db";
import { env } from "@/config/env";
import { createPreviewToken, previewTokenHash } from "./preview-token";

export const SESSION_COOKIE = "nova_session";
export const SESSION_DURATION = 60 * 60 * 24 * 7;
export function sessionCookieOptions() {
  const sandbox = process.env.E2B_SANDBOX === "true";
  return {
    httpOnly: true,
    sameSite: sandbox ? ("none" as const) : ("lax" as const),
    secure: sandbox || process.env.NODE_ENV === "production" || env.COOKIE_SECURE === "true",
    path: "/",
    ...(sandbox ? { partitioned: true } : {}),
  };
}
export function hashToken(token: string) {
  if (env.SESSION_SECRET)
    return createHmac("sha256", env.SESSION_SECRET).update(token).digest("hex");
  if (process.env.NODE_ENV === "production")
    throw new Error("SESSION_SECRET wajib dikonfigurasi di produksi.");
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expires = new Date(Date.now() + SESSION_DURATION * 1000);
  await getPrisma().session.create({ data: { userId, tokenHash, expiresAt: expires } });
  (await cookies()).set(SESSION_COOKIE, token, { ...sessionCookieOptions(), expires });
  return createPreviewToken(tokenHash);
}

async function requestSessionHashes() {
  const hashes: string[] = [];
  const requestHeaders = await headers();
  const authorization = requestHeaders.get("authorization");
  const previewTokens = [
    authorization?.startsWith("Bearer ") ? authorization.slice(7) : null,
    requestHeaders.get("x-nova-preview-session"),
  ];
  for (const token of previewTokens) {
    if (!token) continue;
    const hash = previewTokenHash(token);
    if (hash && !hashes.includes(hash)) hashes.push(hash);
  }
  const cookie = (await cookies()).get(SESSION_COOKIE)?.value;
  if (cookie) {
    const hash = hashToken(cookie);
    if (!hashes.includes(hash)) hashes.push(hash);
  }
  return hashes;
}

export async function getCurrentUser() {
  if (!env.DATABASE_URL) return null;
  for (const tokenHash of await requestSessionHashes()) {
    const session = await getPrisma().session.findUnique({
      where: { tokenHash, expiresAt: { gt: new Date() } },
      include: { user: true },
    });
    if (session) return session.user.blockedAt ? null : session.user;
  }
  return null;
}

export async function blockedSession() {
  if (!env.DATABASE_URL) return false;
  for (const tokenHash of await requestSessionHashes()) {
    const session = await getPrisma().session.findUnique({
      where: { tokenHash },
      select: { user: { select: { blockedAt: true } } },
    });
    if (session) return Boolean(session.user.blockedAt);
  }
  return false;
}

export async function revokeSession() {
  const hashes = await requestSessionHashes();
  if (hashes.length && env.DATABASE_URL)
    await getPrisma().session.deleteMany({ where: { tokenHash: { in: hashes } } });
  (await cookies()).set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
}

export function publicUser(user: {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  role: string;
  mustChangePassword?: boolean;
}) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    role: user.role,
    mustChangePassword: Boolean(user.mustChangePassword),
  };
}
