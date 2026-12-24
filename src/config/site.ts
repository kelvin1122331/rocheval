const appName = "KoiStream";

export const siteConfig = {
  name: appName,
  shortName: appName,
  nameSuffix: "",
  tagline: "Cerita yang menghubungkan kita.",
  description:
    "Satu tempat untuk drama China, film, dan musik pilihan. Temukan cerita yang berarti, kapan saja.",
  language: "id-ID",
  locale: "id",
  theme: {
    accent: "#f47768",
    accentHover: "#ff8c7e",
    accentSoft: "rgba(244,119,104,.11)",
    background: "#0b0e13",
    surface: "#12171f",
    muted: "#929daa",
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
