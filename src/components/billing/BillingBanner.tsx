"use client";

import Link from "next/link";
import { CircleAlert, Clock } from "lucide-react";
import { useBillingStatus } from "@/lib/client/billing";
import { monthLabel } from "@/lib/shared/billing";
import { fmtDate, t } from "@/lib/shared/i18n";

export function BillingBanner({ enabled }: { enabled: boolean }) {
  const s = useBillingStatus(enabled);
  if (!s || s.mode === "contract") return null;
  const ended = s.mode === "plan" && !s.active;
  const billDue = s.mode === "cars" && s.due !== null && !s.blocked;
  if (!s.expiring && !ended && !s.blocked && !billDue) return null;
  const warn = (s.expiring || billDue) && !s.blocked;
  const text = s.blocked === "unpaid"
    ? t("Рахунок за куплені авто прострочено. Нові аналізи вимкнено, решта працює.")
    : billDue && s.due
      ? t("Рахунок за куплені авто за {v0} треба оплатити до {v1}.", { v0: monthLabel(s.due.month), v1: fmtDate(s.due.dueAt) })
      : s.blocked === "empty"
    ? t("Аналізи на цей місяць закінчились. Нові аналізи вимкнено, решта працює.")
    : s.blocked === "none"
      ? t("Тариф не обрано. Нові аналізи вимкнено, решта працює.")
      : ended
        ? t("Підписка закінчилась {v0}. Нові аналізи вимкнено, решта працює.", { v0: s.until ? fmtDate(s.until) : "" })
        : t("Підписка закінчується {v0}.", { v0: s.until ? fmtDate(s.until) : "" });
  return (
    <div role="status" className={`no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${warn ? "border-warn/30 bg-warn-bg text-warn" : "border-bad/30 bg-bad-bg text-bad"}`}>
      <p className="flex items-center gap-2 text-sm font-semibold">
        {warn ? <Clock className="size-4.5" /> : <CircleAlert className="size-4.5" />} {text}
      </p>
      <Link href="/billing" className="btn btn-sm btn-primary">
        {s.blocked === "unpaid" || billDue ? t("Оплатити") : s.blocked === "empty" ? t("Купити пакет") : t("Продовжити")}
      </Link>
    </div>
  );
}
