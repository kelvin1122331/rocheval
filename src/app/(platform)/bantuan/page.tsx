import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Bantuan" };
export default function HelpPage() {
  return (
    <div className="page-content text-page">
      <span className="eyebrow">BANTUAN</span>
      <h1>Ada yang bisa kami bantu?</h1>
      <h2>Bagaimana memutar video atau musik?</h2>
      <p>
        Buka judul lalu pilih Tonton sekarang atau Dengarkan musik. Tanpa langganan, drama dapat
        ditonton sampai 3 episode pertama dan film menyediakan pratinjau 1 menit. Musik gratis.
        Media yang tersedia adalah klip orisinal demo: video drama 12 detik, film 75 detik, dan
        musik 18 detik.
      </p>
      <h2>Di mana favorit dan riwayat disimpan?</h2>
      <p>
        Favorit, komentar, like, dan posisi pemutaran tersimpan di akun PostgreSQL kamu. Masuk untuk
        mengakses koleksi; data tidak dibagikan antar akun.
      </p>
      <h2>Bagaimana membuat akun?</h2>
      <p>
        Gunakan halaman <Link href="/daftar">Daftar</Link>. Katalog dapat dijelajahi tanpa akun;
        interaksi dan koleksi memerlukan sesi.
      </p>
      <h2>Lupa password?</h2>
      <p>
        Gunakan <Link href="/lupa-password">Lupa password</Link>. Pengiriman email memerlukan
        konfigurasi SMTP.
      </p>
      <h2>Apakah pembayaran demo menagih uang?</h2>
      <p>
        Tidak. Mode DEMO hanya mencatat transaksi dan tidak mengaktifkan langganan. Akses hanya
        aktif melalui pembayaran terverifikasi atau pemberian admin.
      </p>
    </div>
  );
}
