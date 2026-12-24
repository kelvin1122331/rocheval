import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogContent } from "@/components/catalog/catalog-content";

export const metadata: Metadata = { title: "Drama China" };
export default function DramaPage() {
  return (
    <Suspense fallback={<div className="page-loading">Memuat katalog...</div>}>
      <CatalogContent category="DRAMA" />
    </Suspense>
  );
}
