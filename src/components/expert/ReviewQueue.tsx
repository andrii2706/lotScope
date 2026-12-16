"use client";

import { ArrowRight, Clock, ShieldCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { lotTitle } from "@/lib/shared/labels";
import { t } from "@/lib/shared/i18n";
import { REVIEW_STALE_HOURS, waitingHours } from "@/lib/shared/review";
import type { Report } from "@/types/report";

function waitingText(hours: number): string {
  if (hours < 1) return t("щойно");
  if (hours < 48) return t("{v0} год", { v0: hours });
  return t("{v0} дн.", { v0: Math.floor(hours / 24) });
}

export function ReviewQueue({ reports }: { reports: Report[] }) {
  if (reports.length === 0) {
    return (
      <div className="card p-8 text-center">
        <span className="mx-auto mb-3 grid size-12 place-items-center rounded-xl bg-good-bg text-good">
          <ShieldCheck className="size-6" />
        </span>
        <p className="font-bold">{t("Черга порожня")}</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">{t("Коли менеджер натисне «Надіслати експерту», звіт з'явиться тут, а ви отримаєте сповіщення в обраних каналах.")}</p>
      </div>
    );
  }
  return (
    <ul className="card divide-y divide-line overflow-hidden">
      {reports.map((r) => {
        const hours = waitingHours(r.review);
        const stale = hours >= REVIEW_STALE_HOURS;
        return (
          <li key={r.id}>
            <Link href={`/report/${r.id}#expert`} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 p-4 hover:bg-panel2 sm:px-5">
              <span className="min-w-0 flex-1 basis-60">
                <span className="block truncate font-semibold">{lotTitle(r.lot)}</span>
                <span className="block truncate text-sm text-muted">
                  {t("надіслав {v0}", { v0: r.review?.requestedBy ?? "" })}
                  {r.lot.lotNumber ? ` · ${t("Лот")} ${r.lot.lotNumber}` : ""}
                </span>
              </span>
              <span className={`badge badge-soft gap-1.5 font-semibold ${stale ? "badge-error" : "badge-warning"}`}>
                {stale ? <TriangleAlert className="size-3.5" /> : <Clock className="size-3.5" />}
                {t("чекає {v0}", { v0: waitingText(hours) })}
              </span>
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-accent-text">
                {t("Перевірити")} <ArrowRight className="size-4" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
