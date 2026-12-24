import type { Config } from "tailwindcss";
import { siteConfig } from "./src/config/site";

export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: siteConfig.theme.background,
        surface: siteConfig.theme.surface,
        elevated: "#1b222c",
        accent: siteConfig.theme.accent,
        muted: siteConfig.theme.muted,
      },
      fontFamily: { sans: ["var(--font-sans)", "Arial", "sans-serif"] },
    },
  },
  plugins: [],
} satisfies Config;
