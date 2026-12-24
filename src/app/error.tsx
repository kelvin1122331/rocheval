"use client";

import { Icon } from "@/components/ui/icon";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="standalone-page">
      <Icon name="info" size={42} />
      <h1>Ada yang tidak beres.</h1>
      <p>Silakan coba lagi. Jika terus berlanjut, periksa konfigurasi aplikasi.</p>
      <button className="button button-primary" onClick={reset}>
        Coba lagi
      </button>
    </div>
  );
}
