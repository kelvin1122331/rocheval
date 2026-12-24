import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./globals.css";
import "./features.css";
import "./admin.css";
import { AppProvider } from "@/components/providers/app-provider";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: {
    default: `${siteConfig.name} — Cerita yang menghubungkan kita.`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  icons: { icon: "/icon.svg" },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang={siteConfig.locale}
      style={
        {
          "--accent": siteConfig.theme.accent,
          "--accent-hover": siteConfig.theme.accentHover,
          "--accent-soft": siteConfig.theme.accentSoft,
          "--background": siteConfig.theme.background,
          "--surface": siteConfig.theme.surface,
          "--muted": siteConfig.theme.muted,
        } as React.CSSProperties
      }
    >
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
