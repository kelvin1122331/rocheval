import type { Category } from "@/data/catalog";

export const ACCESS_RULES = {
  freeDramaEpisodes: 3,
  freeMovieSeconds: 60,
  previewStreamHeadroomSeconds: 5,
} as const;

export function accessNote(type: Category): string {
  if (type === "DRAMA") return `${ACCESS_RULES.freeDramaEpisodes} episode pertama gratis`;
  if (type === "MOVIE") return `Pratinjau ${ACCESS_RULES.freeMovieSeconds / 60} menit`;
  return "Gratis";
}

export function accessShortLabel(type: Category): string {
  if (type === "DRAMA") return `${ACCESS_RULES.freeDramaEpisodes} EP GRATIS`;
  if (type === "MOVIE") return `${ACCESS_RULES.freeMovieSeconds / 60} MENIT GRATIS`;
  return "GRATIS";
}

export function accessRuleLabel(type: Category): string {
  if (type === "DRAMA")
    return `${ACCESS_RULES.freeDramaEpisodes} episode pertama gratis, sisanya dengan langganan`;
  if (type === "MOVIE")
    return `Pratinjau ${ACCESS_RULES.freeMovieSeconds / 60} menit, akses penuh dengan langganan`;
  return "Gratis untuk semua pengguna";
}
