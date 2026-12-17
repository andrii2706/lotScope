"use client";

import Link from "next/link";
import { CircleAlert, Clock } from "lucide-react";
import { useBillingStatus } from "@/lib/client/billing";
import { fmtDate, t } from "@/lib/shared/i18n";

export function BillingBanner({ enabled }: { enabled: boolean }) {
  const s = useBillingStatus(enabled);
  if (!s || s.mode === "contract") return null;
  const ended = s.mode === "plan" && !s.active;
  if (!s.expiring && !ended && !s.blocked) return null;
  const warn = s.expiring && !s.blocked;
  const text = s.blocked === "empty"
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
        {s.blocked === "empty" ? t("Купити пакет") : t("Продовжити")}
      </Link>
    </div>
  );
}
