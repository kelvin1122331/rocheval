import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";

const content: { tab: string; title: string; add: string; description: string; icon: IconName }[] =
  [
    {
      tab: "drama",
      title: "Drama China",
      add: "Tambah drama China",
      description: "Serial, musim, dan episode.",
      icon: "clapperboard",
    },
    {
      tab: "film",
      title: "Film",
      add: "Tambah film",
      description: "Film, poster, dan sumber video.",
      icon: "film",
    },
    {
      tab: "music",
      title: "Musik",
      add: "Tambah musik",
      description: "Lagu, artis, cover, dan audio.",
      icon: "music",
    },
  ];

export function ContentShortcuts() {
  return (
    <div className="admin-content-shortcuts">
      {content.map((item) => (
        <div className="admin-content-shortcut" key={item.tab}>
          <span className="admin-content-shortcut-icon">
            <Icon name={item.icon} size={21} />
          </span>
          <div className="admin-content-shortcut-copy">
            <strong>{item.title}</strong>
            <small>{item.description}</small>
          </div>
          <div className="admin-content-shortcut-actions">
            <Link className="button button-secondary" href={`/admin?tab=${item.tab}`}>
              Kelola {item.title === "Drama China" ? "drama China" : item.title.toLowerCase()}
            </Link>
            <Link className="button button-primary" href={`/admin?tab=${item.tab}&action=add`}>
              <Icon name="plus" size={15} />
              {item.add}
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}
