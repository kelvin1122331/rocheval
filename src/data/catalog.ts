import { siteConfig } from "@/config/site";

export type Category = "DRAMA" | "MOVIE" | "MUSIC";
export type MediaItem = {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  type: Category;
  year: number;
  rating: number;
  genres: string[];
  cast?: string[];
  description: string;
  poster: string;
  backdrop?: string;
  episodes?: number;
  duration?: string;
  ageRating: string;
  premium?: boolean;
  badge?: string;
  accent?: string;
  artist?: string;
  album?: string;
  releaseDate?: string;
  popularity?: number;
  trending?: number;
  featured?: boolean;
};

export const catalog: MediaItem[] = [
  {
    id: "time",
    slug: "di-balik-gerbang-waktu",
    title: "Di Balik Gerbang Waktu",
    subtitle: "Ketika waktu membawa kita kembali.",
    type: "DRAMA",
    year: 2025,
    rating: 9.2,
    genres: ["Fantasi", "Romansa", "Sejarah"],
    description:
      "Ketika dua dunia bertemu, takdir mempertemukan mereka di antara waktu dan kenangan. Sebuah perjalanan tentang cinta yang melampaui batas waktu.",
    poster: "/images/hero-time.jpg",
    backdrop: "/images/hero-time.jpg",
    episodes: 36,
    ageRating: "13+",
    premium: true,
    badge: `${siteConfig.shortName} ORIGINAL`,
  },
  {
    id: "moon",
    slug: "cahaya-di-balik-bulan",
    title: "Cahaya di Balik Bulan",
    type: "DRAMA",
    year: 2025,
    rating: 9.1,
    genres: ["Romansa", "Sejarah"],
    description:
      "Di tengah intrik istana, seorang perempuan muda menemukan cahaya yang selama ini tersembunyi di balik bulan.",
    poster: "/images/drama-moon.jpg",
    episodes: 32,
    ageRating: "13+",
    premium: true,
    badge: "BARU",
  },
  {
    id: "palace",
    slug: "rahasia-istana",
    title: "Rahasia Istana",
    type: "DRAMA",
    year: 2025,
    rating: 8.9,
    genres: ["Sejarah", "Intrik"],
    description:
      "Di balik tembok istana yang megah, sebuah rahasia lama mengubah takdir seorang pangeran dan seluruh kerajaannya.",
    poster: "/images/drama-palace.jpg",
    episodes: 40,
    ageRating: "16+",
    badge: "POPULER",
  },
  {
    id: "city",
    slug: "kota-dan-kita",
    title: "Kota dan Kita",
    type: "DRAMA",
    year: 2025,
    rating: 8.8,
    genres: ["Romansa", "Kehidupan"],
    description:
      "Dua orang asing menemukan rumah dalam satu sama lain di tengah hiruk pikuk kota yang tidak pernah tidur.",
    poster: "/images/drama-city.jpg",
    episodes: 24,
    ageRating: "13+",
    badge: "BARU",
  },
  {
    id: "spring",
    slug: "musim-semi-untukmu",
    title: "Musim Semi Untukmu",
    type: "DRAMA",
    year: 2024,
    rating: 8.7,
    genres: ["Romansa", "Kehidupan"],
    description:
      "Sebuah pertemuan yang tak terduga membawa harapan baru dan kisah yang tumbuh bersama musim semi.",
    poster: "/images/drama-spring.jpg",
    episodes: 28,
    ageRating: "13+",
  },
  {
    id: "rain",
    slug: "di-antara-hujan",
    title: "Di Antara Hujan",
    type: "DRAMA",
    year: 2025,
    rating: 8.6,
    genres: ["Misteri", "Romansa"],
    description:
      "Di kota yang selalu diguyur hujan, seorang perempuan mengikuti jejak masa lalu yang tak pernah benar-benar hilang.",
    poster: "/images/drama-rain.jpg",
    episodes: 20,
    ageRating: "16+",
  },
  {
    id: "night",
    slug: "malam-terakhir",
    title: "Malam Terakhir",
    type: "MOVIE",
    year: 2025,
    rating: 8.8,
    genres: ["Thriller", "Misteri"],
    description:
      "Satu malam. Satu pilihan. Seorang lelaki harus menemukan kebenaran sebelum kota ini menelan semua jejaknya.",
    poster: "/images/film-night.jpg",
    backdrop: "/images/film-night.jpg",
    duration: "1j 48m",
    ageRating: "16+",
    premium: true,
    badge: "PILIHAN EDITOR",
  },
  {
    id: "desert",
    slug: "jejak-di-pasir",
    title: "Jejak di Pasir",
    type: "MOVIE",
    year: 2024,
    rating: 8.5,
    genres: ["Petualangan", "Drama"],
    description:
      "Sebuah perjalanan melintasi gurun menjadi pencarian tentang arti pulang dan keberanian untuk memulai lagi.",
    poster: "/images/film-desert.jpg",
    backdrop: "/images/film-desert.jpg",
    duration: "1j 52m",
    ageRating: "13+",
    badge: "BARU",
  },
  {
    id: "dusk",
    slug: "after-the-dusk",
    title: "After the Dusk",
    subtitle: "NOVA Collective",
    artist: "NOVA Collective",
    album: "After the Dusk",
    type: "MUSIC",
    year: 2025,
    rating: 9.0,
    genres: ["Ambient", "Instrumental"],
    description:
      "Lanskap suara yang tenang untuk menemani sore dan malam. Komposisi ambient orisinal dari NOVA Collective.",
    poster: "/images/music-dusk.jpg",
    backdrop: "/images/music-dusk.jpg",
    duration: "0:18",
    ageRating: "SU",
    accent: "#b46b72",
    badge: "ORIGINAL",
  },
  {
    id: "jazz",
    slug: "midnight-jazz",
    title: "Midnight Jazz",
    subtitle: "The Night Sessions",
    artist: "The Night Sessions",
    album: "Midnight Sessions",
    type: "MUSIC",
    year: 2025,
    rating: 8.9,
    genres: ["Jazz", "Santai"],
    description: "Nuansa hangat jazz larut malam. Lagu untuk waktu yang kamu nikmati sendiri.",
    poster: "/images/music-jazz.jpg",
    duration: "0:18",
    ageRating: "SU",
    accent: "#b97f42",
    badge: "ORIGINAL",
  },
  {
    id: "focus",
    slug: "quiet-moments",
    title: "Quiet Moments",
    subtitle: "NOVA Collective",
    artist: "NOVA Collective",
    album: "Quiet Spaces",
    type: "MUSIC",
    year: 2025,
    rating: 8.7,
    genres: ["Ambient", "Fokus"],
    description: "Ruang kecil untuk bernapas, berpikir, dan menemukan kembali fokusmu.",
    poster: "/images/music-dusk.jpg",
    duration: "0:18",
    ageRating: "SU",
    accent: "#6b8c87",
    badge: "ORIGINAL",
  },
  {
    id: "golden",
    slug: "golden-hour",
    title: "Golden Hour",
    subtitle: "NOVA Sounds",
    artist: "NOVA Sounds",
    album: "Golden Hour",
    type: "MUSIC",
    year: 2024,
    rating: 8.6,
    genres: ["Pop", "Santai"],
    description: "Lagu penuh kehangatan untuk menemani perjalanan pulang dan saat-saat berharga.",
    poster: "/images/film-desert.jpg",
    duration: "0:18",
    ageRating: "SU",
    accent: "#c18b58",
    badge: "ORIGINAL",
  },
];

export const categoryLabels: Record<Category, string> = {
  DRAMA: "Drama China",
  MOVIE: "Film",
  MUSIC: "Musik",
};
export const heroSlides = ["time", "night", "dusk"];

export function getMedia(id: string) {
  return catalog.find((item) => item.id === id || item.slug === id);
}
