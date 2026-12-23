import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username minimal 3 karakter.")
  .max(24, "Username maksimal 24 karakter.")
  .regex(/^[a-zA-Z0-9_]+$/, "Username hanya boleh berisi huruf, angka, dan garis bawah.")
  .refine(
    (value) =>
      !/^(admin.*|root|superuser|moderator|support|nova(?:_?admin)?|koi(?:stream)?(?:_?admin)?)$/i.test(
        value,
      ),
    "Username ini dicadangkan untuk sistem.",
  );
export const passwordSchema = z
  .string()
  .min(8, "Password minimal 8 karakter.")
  .max(128, "Password maksimal 128 karakter.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Password maksimal 72 byte.");
export const emailSchema = z
  .string()
  .trim()
  .email("Masukkan email yang valid.")
  .max(254)
  .transform((value) => value.toLowerCase());

export const registerSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  displayName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(60),
  password: passwordSchema,
});
export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Masukkan email atau username."),
  password: z.string().min(1, "Password wajib diisi.").max(128),
});
export const forgotPasswordSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({
  token: z.string().min(1).max(256),
  password: passwordSchema,
});
export const profileSchema = z.object({
  displayName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(60),
});
