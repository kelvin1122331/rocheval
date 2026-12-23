"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { Icon } from "@/components/ui/icon";

type Settings = { tagline: string; supportEmail: string; announcement: string };
export function PublicSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => {
    let active = true;
    api<Settings>("/api/settings")
      .then((data) => {
        if (active) setSettings(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  if (!settings || (!settings.tagline && !settings.supportEmail && !settings.announcement))
    return null;
  return (
    <section className="public-settings" aria-label="Informasi aplikasi">
      <Icon name="info" size={19} />
      <div>
        {settings.announcement && <strong>{settings.announcement}</strong>}
        {settings.tagline && <p>{settings.tagline}</p>}
        {settings.supportEmail && (
          <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a>
        )}
      </div>
    </section>
  );
}
