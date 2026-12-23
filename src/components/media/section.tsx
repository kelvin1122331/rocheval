import Link from "next/link";
import { Icon } from "@/components/ui/icon";

export function Section({
  title,
  subtitle,
  href,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  href?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`media-section ${className}`}>
      <div className="section-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {href && (
          <Link href={href} className="section-link">
            Lihat semua <Icon name="arrowRight" size={16} />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
