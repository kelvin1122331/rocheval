import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Logo } from "@/components/ui/logo";

export function Footer() {
  return (
    <footer className="footer">
      <div>
        <Logo compact />
        <span>
          © {new Date().getFullYear()} {siteConfig.name}. Semua cerita punya tempat.
        </span>
      </div>
      <div>
        <span className="demo-label">
          <i /> Katalog demo
        </span>
        <Link href="/tentang">Tentang</Link>
        <Link href="/bantuan">Bantuan</Link>
      </div>
    </footer>
  );
}
