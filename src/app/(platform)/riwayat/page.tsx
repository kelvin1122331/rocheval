import type { Metadata } from "next";
import { CollectionContent } from "@/components/collection/collection-content";

export const metadata: Metadata = { title: "Riwayat" };
export default function HistoryPage() {
  return <CollectionContent type="history" />;
}
