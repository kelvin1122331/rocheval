import { z } from "zod";

export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Komentar tidak boleh kosong.")
    .max(1000, "Komentar maksimal 1000 karakter."),
});
