"use client";

import { contactFreshness, freshnessLabel, noAnswerSince } from "@/lib/shared/clients";
import { fmtDate, t } from "@/lib/shared/i18n";
import type { ClientSummary } from "@/types/clients";

const STYLE = {
  today: "bg-good-bg text-good",
  fresh: "bg-good-bg text-good",
  aging: "bg-warn-bg text-warn",
  stale: "bg-bad-bg text-bad",
  never: "bg-bad-bg text-bad",
};
const DOT = { today: "bg-good", fresh: "bg-good", aging: "bg-warn", stale: "bg-bad", never: "bg-bad" };

export function ContactBadge({ client, compact }: { client: Pick<ClientSummary, "lastContactAt" | "lastAttemptAt" | "createdAt" | "status">; compact?: boolean }) {
  const f = contactFreshness(client);
  if (!f) return null;
  const missed = noAnswerSince(client);
  const label = missed ? `${freshnessLabel(f)} · ${t("не відповів {v0}", { v0: fmtDate(missed, { day: "numeric", month: "short" }) })}` : freshnessLabel(f);
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted" title={label}>
        <span aria-hidden className={`size-2 rounded-full ${DOT[f.level]}`} />
        {label}
      </span>
    );
  }
  return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLE[f.level]}`}>{label}</span>;
}
