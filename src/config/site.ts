const appName = "NOVA STREAM";

export const siteConfig = {
  name: appName,
  shortName: appName.split(" ")[0],
  nameSuffix: appName.split(" ").slice(1).join(" "),
  tagline: "Cerita yang menghubungkan kita.",
  description:
    "Satu tempat untuk drama China, film, dan musik pilihan. Temukan cerita yang berarti, kapan saja.",
  language: "id-ID",
  locale: "id",
  theme: {
    accent: "#f58a48",
    accentHover: "#ff9b5e",
    accentSoft: "rgba(245,138,72,.11)",
    background: "#0b0d12",
    surface: "#11141b",
    muted: "#8b909e",
  },
  currency: "IDR",
  demoMode: true,
  navigation: [
    { label: "Beranda", href: "/", icon: "home" },
    { label: "Jelajahi", href: "/jelajahi", icon: "compass" },
    { label: "Drama China", href: "/drama-china", icon: "clapperboard" },
    { label: "Film", href: "/film", icon: "film" },
    { label: "Musik", href: "/musik", icon: "music" },
  ],
  collectionNavigation: [
    { label: "Favorit", href: "/favorit", icon: "heart" },
    { label: "Riwayat", href: "/riwayat", icon: "history" },
  ],
  accountNavigation: [
    { label: "Langganan", href: "/langganan", icon: "crown" },
    { label: "Profil akun", href: "/profil", icon: "user" },
  ],
} as const;
