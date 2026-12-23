"use client";

import { useCallback } from "react";
import { Modal } from "@/components/ui/modal";
import { useApp } from "@/components/providers/app-provider";
import { MediaDetail } from "./media-detail";

export function DetailModal() {
  const { selected, setSelected } = useApp();
  const close = useCallback(() => setSelected(null), [setSelected]);
  if (!selected) return null;
  return (
    <Modal title={selected.title} onClose={close} wide>
      <MediaDetail initial={selected} embedded />
    </Modal>
  );
}
