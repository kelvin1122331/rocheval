import { z } from "zod";

export const mediaInput = z.object({
  title: z.string().trim().min(2, "Judul minimal 2 karakter.").max(160),
  description: z.string().trim().min(10, "Deskripsi minimal 10 karakter.").max(5000),
  genres: z.array(z.string().trim().min(1).max(40)).min(1, "Pilih minimal satu genre.").max(12),
  year: z.number().int().min(1900).max(2100),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  premium: z.boolean(),
  posterUrl: z.string().trim().max(500).optional().nullable(),
  cast: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  artist: z.string().trim().max(120).optional().nullable(),
  album: z.string().trim().max(160).optional().nullable(),
  duration: z.number().int().min(1).max(604800).optional().nullable(),
  source: z.string().trim().max(1000).optional().nullable(),
  mimeType: z.string().trim().max(100).optional().nullable(),
  rightsConfirmed: z.boolean(),
});
export const episodeInput = z.object({
  season: z.number().int().min(1).max(100),
  number: z.number().int().min(1).max(1000),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  duration: z.number().int().min(1).max(604800).optional().nullable(),
  thumbnailUrl: z.string().trim().max(500).optional().nullable(),
  source: z.string().trim().max(1000).optional().nullable(),
  mimeType: z.string().trim().max(100).optional().nullable(),
  rightsConfirmed: z.boolean(),
});
export const grantInput = z.object({
  username: z.string().trim().min(3).max(24),
  planSlug: z.string().trim().min(1).optional(),
  custom: z.boolean().optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  note: z.string().trim().max(500).optional(),
});
export const subscriptionAction = z.object({
  action: z.enum(["extend", "revoke"]),
  days: z.number().int().min(1).max(3650).optional(),
  endsAt: z.string().datetime().optional(),
  note: z.string().trim().max(500).optional(),
});
export const settingsInput = z.object({
  displayName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(60).optional(),
  tagline: z.string().trim().max(160).optional(),
  supportEmail: z
    .string()
    .trim()
    .email("Email dukungan tidak valid.")
    .max(254)
    .optional()
    .or(z.literal("")),
  announcement: z.string().trim().max(500).optional(),
});
export const passwordChangeInput = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z
      .string()
      .min(12, "Password admin baru minimal 12 karakter.")
      .max(128)
      .refine(
        (value) => new TextEncoder().encode(value).length <= 72,
        "Password maksimal 72 byte.",
      ),
    confirmPassword: z.string().min(1).max(128),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok.",
    path: ["confirmPassword"],
  });
