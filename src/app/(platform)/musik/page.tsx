import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogContent } from "@/components/catalog/catalog-content";

export const metadata: Metadata = { title: "Musik" };
export default function MusicPage() {
  return (
    <Suspense fallback={<div className="page-loading">Memuat katalog...</div>}>
      <CatalogContent category="MUSIC" />
    </Suspense>
  );
}
