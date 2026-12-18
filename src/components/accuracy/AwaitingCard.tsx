import Link from "next/link";
import { Clock } from "lucide-react";
import { ACTUAL_AFTER_DAYS } from "@/lib/shared/accuracy";
import { fmtInt, t } from "@/lib/shared/i18n";
import type { AwaitingActual } from "@/types/accuracy";

export function AwaitingCard({ items }: { items: AwaitingActual[] }) {
  if (!items.length) return null;
  return (
    <section className="card border-warning/40 bg-warn-bg p-5">
      <h2 className="flex items-center gap-2 font-display text-base font-bold">
        <Clock className="size-4 text-warn" aria-hidden /> {t("Чекають фактичної вартості · {v0}", { v0: fmtInt(items.length) })}
      </h2>
      <p className="mt-1 text-sm text-muted">{t("Авто куплено понад {v0} дн. тому, а фактичний ремонт не внесено. Автор звіту щоранку отримує про них нагадування.", { v0: ACTUAL_AFTER_DAYS })}</p>
      <ul className="mt-3 space-y-2">
        {items.map((a) => (
          <li key={a.reportId} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-surface px-3.5 py-2.5">
            <span className="min-w-0 flex-1 basis-56">
              <span className="block font-semibold">{a.title}</span>
              <span className="block text-xs text-muted">{a.clientName}</span>
            </span>
            <span className="flex-1 basis-44 text-sm text-muted">{t("{v0} · куплено {v1} дн. тому", { v0: a.authorName || "—", v1: fmtInt(a.days) })}</span>
            <Link href={`/report/${a.reportId}#actual`} className="btn btn-sm">
              {t("Внести факт")}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
