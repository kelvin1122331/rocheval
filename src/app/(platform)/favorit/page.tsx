import type { Metadata } from "next";
import { CollectionContent } from "@/components/collection/collection-content";

export const metadata: Metadata = { title: "Favorit" };
export default function FavoritesPage() {
  return <CollectionContent type="favorites" />;
}
