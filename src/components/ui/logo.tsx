import Link from "next/link";
import { siteConfig } from "@/config/site";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="logo" aria-label={`${siteConfig.name} — Beranda`}>
      <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <path
          d="M33.6 9.1c-3.7-4.4-10.2-6.1-15.8-4.2C10.6 7.3 6 14 6.8 21.2c.5 4.2 2.7 8 6.2 10.4-3.4-5.1-2.8-11.6 1.3-16.1 3.8-4.2 9.8-5.7 14.8-3.8l3.1 1.2-1.5-3.8 2.9 0Z"
          fill="currentColor"
        />
        <path
          d="M6.4 30.9c3.7 4.4 10.2 6.1 15.8 4.2 7.2-2.4 11.8-9.1 11-16.3-.5-4.2-2.7-8-6.2-10.4 3.4 5.1 2.8 11.6-1.3 16.1-3.8 4.2-9.8 5.7-14.8 3.8l-3.1-1.2 1.5 3.8-2.9 0Z"
          fill="currentColor"
        />
        <circle cx="28.1" cy="11.4" r="1.3" fill="#101318" />
        <circle cx="11.9" cy="28.6" r="1.3" fill="#101318" />
      </svg>
      {!compact && (
        <span className="logo-type">
          <strong>
            {siteConfig.name.slice(0, 3)}
            <span>{siteConfig.name.slice(3)}</span>
          </strong>
        </span>
      )}
    </Link>
  );
}
