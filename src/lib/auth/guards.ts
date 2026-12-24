import { redirect } from "next/navigation";
import { blockedSession, getCurrentUser } from "./session";
import { AppError } from "@/lib/errors";

export async function requireUser(next = "/profil") {
  const user = await getCurrentUser();
  if (!user) redirect(`/masuk?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (user.role !== "ADMIN" || user.blockedAt) redirect("/");
  return user;
}

export async function apiRequireUser() {
  const user = await getCurrentUser();
  if (!user) {
    if (await blockedSession())
      throw new AppError("Akun Anda diblokir. Hubungi admin untuk bantuan.", 403);
    throw new AppError("Silakan masuk terlebih dahulu. Jika akun diblokir, hubungi admin.", 401);
  }
  return user;
}

export async function apiRequireAdmin(options: { allowForced?: boolean } = {}) {
  const user = await apiRequireUser();
  if (user.role !== "ADMIN" || user.blockedAt) throw new AppError("Akses ditolak.", 403);
  if (user.mustChangePassword && !options.allowForced)
    throw new AppError("Ganti password admin terlebih dahulu.", 403);
  return user;
}
