"use client";

import Image from "next/image";
import Link from "next/link";
import { getMedia } from "@/data/catalog";
import { Icon } from "@/components/ui/icon";
import { useApp } from "@/components/providers/app-provider";

export function ContinueCard({
  id,
  episode,
  remaining,
  progress,
  href,
}: {
  id: string;
  episode: string;
  remaining: string;
  progress: number;
  href: string;
}) {
  const { items } = useApp();
  const item = items.find((entry) => entry.id === id) ?? getMedia(id)!;
  return (
    <Link className="continue-card" href={href} aria-label={`Lanjutkan ${item.title}`}>
      <Image
        src={item.backdrop ?? item.poster}
        alt=""
        fill
        sizes="(max-width: 700px) 80vw, 400px"
      />
      <span className="continue-shade" />
      <span className="continue-play">
        <Icon name="play" size={17} fill="currentColor" />
      </span>
      <span className="continue-content">
        <span className="continue-episode">{episode}</span>
        <strong>{item.title}</strong>
        <small>{remaining}</small>
      </span>
      <span className="continue-progress">
        <span style={{ width: `${progress}%` }} />
      </span>
    </Link>
  );
}
