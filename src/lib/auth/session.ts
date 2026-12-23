import { createHash, createHmac, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getPrisma } from "@/lib/db";
import { env } from "@/config/env";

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
  const expires = new Date(Date.now() + SESSION_DURATION * 1000);
  await getPrisma().session.create({
    data: { userId, tokenHash: hashToken(token), expiresAt: expires },
  });
  (await cookies()).set(SESSION_COOKIE, token, { ...sessionCookieOptions(), expires });
}

export async function getCurrentUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !env.DATABASE_URL) return null;
  const session = await getPrisma().session.findUnique({
    where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
    include: { user: true },
  });
  if (!session || session.user.blockedAt) return null;
  return session.user;
}

export async function blockedSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !env.DATABASE_URL) return false;
  const session = await getPrisma().session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { user: { select: { blockedAt: true } } },
  });
  return Boolean(session?.user.blockedAt);
}

export async function revokeSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token && env.DATABASE_URL)
    await getPrisma().session.deleteMany({ where: { tokenHash: hashToken(token) } });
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
