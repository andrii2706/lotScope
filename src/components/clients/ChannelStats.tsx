"use client";

import { KIND_LABEL, channelCounts } from "@/lib/shared/clients";
import { t } from "@/lib/shared/i18n";
import type { ClientEvent } from "@/types/clients";
import { KIND_ICON } from "./kindIcons";

export function ChannelStats({ events, empty = true }: { events: Pick<ClientEvent, "kind">[]; empty?: boolean }) {
  const rows = channelCounts(events);
  if (!rows.length) return empty ? <p className="text-sm text-muted">{t("Контактів ще не було.")}</p> : null;
  return (
    <ul aria-label={t("Як контактували")} className="flex flex-wrap gap-1.5">
      {rows.map(({ kind, count }) => {
        const Icon = KIND_ICON[kind];
        return (
          <li key={kind} className={`badge gap-1 border-base-300 font-medium ${kind === "missed" ? "badge-soft badge-warning" : "bg-base-100"}`}>
            <Icon className="size-3.5" aria-hidden />
            {KIND_LABEL[kind]} <span className="font-bold">{count}</span>
          </li>
        );
      })}
    </ul>
  );
}
