import Link from "next/link";
import { Icon } from "@/components/ui/icon";

export default function NotFound() {
  return (
    <div className="standalone-page">
      <span className="error-code">404</span>
      <h1>Ceritanya belum ada di sini.</h1>
      <p>Halaman yang kamu cari tidak ditemukan.</p>
      <Link href="/" className="button button-primary">
        <Icon name="arrowLeft" size={18} />
        Kembali ke beranda
      </Link>
    </div>
  );
}
