"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { DetailModal } from "@/components/media/detail-modal";
import { GlobalPlayer } from "@/components/media/global-player";
import { Footer } from "./footer";
import { PublicSettings } from "./public-settings";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return <>{children}</>;
  return (
    <>
      <a href="#main-content" className="skip-link">
        Lewati ke konten
      </a>
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="main-shell">
        <Topbar onMenu={() => setOpen(true)} />
        <main id="main-content" className="main-content">
          {children}
          <PublicSettings />
          <Footer />
        </main>
      </div>
      <DetailModal />
      <GlobalPlayer />
    </>
  );
}
