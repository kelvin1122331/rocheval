import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMedia } from "@/data/catalog";
import { findMedia, toMediaItem } from "@/lib/catalog";
import { MediaDetail } from "@/components/media/media-detail";

export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = getMedia(slug);
  return { title: item?.title ?? "Detail judul" };
}
export default async function DetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ play?: string; episode?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  let item;
  try {
    item = toMediaItem(await findMedia(slug));
  } catch {
    const fallback = getMedia(slug);
    if (!fallback) notFound();
    item = fallback;
  }
  return (
    <div className="page-content detail-page">
      <MediaDetail initial={item} autoPlay={query.play === "1"} initialEpisode={query.episode} />
    </div>
  );
}
