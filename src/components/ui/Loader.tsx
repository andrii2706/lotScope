"use client";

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
