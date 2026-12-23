"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { type Category } from "@/data/catalog";

const categories: { label: string; value: Category | "ALL"; icon: IconName }[] = [
  { label: "Untuk kamu", value: "ALL", icon: "sparkles" },
  { label: "Drama China", value: "DRAMA", icon: "clapperboard" },
  { label: "Film", value: "MOVIE", icon: "film" },
  { label: "Musik", value: "MUSIC", icon: "music" },
];
export function CategoryTabs({ onChange }: { onChange: (category: Category | "ALL") => void }) {
  const [active, setActive] = useState<Category | "ALL">("ALL");
  return (
    <div className="category-bar">
      <div className="category-tabs" role="group" aria-label="Filter kategori">
        {categories.map((category) => (
          <button
            key={category.value}
            className={active === category.value ? "active" : ""}
            aria-pressed={active === category.value}
            onClick={() => {
              setActive(category.value);
              onChange(category.value);
            }}
          >
            <Icon name={category.icon} size={17} />
            {category.label}
          </button>
        ))}
      </div>
      <div className="quality-note">
        <span>4K</span> Kualitas lebih, cerita lebih.
      </div>
    </div>
  );
}
