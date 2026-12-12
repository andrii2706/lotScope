"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { t } from "@/lib/shared/i18n";

const RING = { sm: "loading-md", md: "loading-lg", lg: "loading-xl" };

export function Loader({ label, size = "lg", className = "" }: { label?: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const compact = size === "sm";
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center text-sm text-muted ${compact ? "gap-2.5 py-3" : "flex-col gap-3 py-16"} ${className}`}
    >
      <span aria-hidden className={`loading loading-ring text-primary ${RING[size]}`} />
      <span>{label ?? t("Завантажую…")}</span>
    </div>
  );
}

const noop = () => () => {};

export function PageLoader({ label }: { label?: string }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const node = (
    <div role="status" aria-live="polite" className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 bg-base-100/80 backdrop-blur-sm">
      <span aria-hidden className="loading loading-ring w-20 text-primary in-data-[theme=dark]:text-secondary" />
      <span className="text-base font-medium text-base-content">{label ?? t("Завантажую…")}</span>
    </div>
  );
  return mounted ? createPortal(node, document.body) : node;
}
