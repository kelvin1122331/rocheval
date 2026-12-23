import Link from "next/link";
import { siteConfig } from "@/config/site";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="logo" aria-label={`${siteConfig.name} — Beranda`}>
      <svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path
          d="M4 27V9l8 10V9l9 18V9l11 18V9"
          stroke="currentColor"
          strokeWidth="3.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M4 9h8m9 0h11" stroke="currentColor" strokeWidth="3.3" strokeLinecap="round" />
      </svg>
      {!compact && (
        <span className="logo-type">
          <strong>{siteConfig.shortName}</strong>
          <span>{siteConfig.nameSuffix}</span>
        </span>
      )}
    </Link>
  );
}
