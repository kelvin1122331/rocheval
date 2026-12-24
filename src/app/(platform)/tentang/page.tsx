import type { Metadata } from "next";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Tentang" };
export default function AboutPage() {
  return (
    <div className="page-content text-page">
      <span className="eyebrow">TENTANG KAMI</span>
      <h1>Setiap cerita punya tempat.</h1>
      <p>
        {siteConfig.name} mempertemukan drama China, film, dan musik dalam satu pengalaman yang
        responsif.
      </p>
      <h2>Katalog dan media demo</h2>
      <p>
        Judul, deskripsi, artwork, video, dan musik adalah contoh orisinal/fiktif. Tidak ada konten
        pihak ketiga yang diambil atau di-scrape. Klip video demo dan musik 18 detik tersedia untuk
        menguji pemutar.
      </p>
      <h2>Fitur pengguna</h2>
      <p>
        Katalog database, episode, pemutar, like, komentar, favorit, riwayat, dan langganan
        tersedia. Drama gratis sampai 3 episode pertama, film menyediakan pratinjau 1 menit, dan
        musik gratis. Pembayaran default adalah DEMO: tidak ada uang ditagihkan dan langganan tidak
        diaktifkan.
      </p>
    </div>
  );
}
