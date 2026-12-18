"use client";

import { Check, CircleAlert, Clock } from "lucide-react";
import { money } from "@/components/billing/BillingParts";
import { PERIOD_LABEL, monthLabel } from "@/lib/shared/billing";
import { fmtDate, fmtInt, t } from "@/lib/shared/i18n";
import type { BillingStatus } from "@/types/billing";

function StatusPill({ status }: { status: BillingStatus }) {
  if (status.blocked === "unpaid") {
    return (
      <span className="badge badge-soft badge-error gap-1 font-bold">
        <CircleAlert /> {t("Рахунок прострочено")}
      </span>
    );
  }
  if (status.mode === "contract" || (status.active && !status.expiring)) {
    return (
      <span className="badge badge-soft badge-success gap-1 font-bold">
        <Check /> {t("Активна")}
      </span>
    );
  }
  if (status.active) {
    return (
      <span className="badge badge-soft badge-warning gap-1 font-bold">
        <Clock /> {t("Закінчується")}
      </span>
    );
  }
  return (
    <span className="badge badge-soft badge-error gap-1 font-bold">
      <CircleAlert /> {status.mode === "none" ? t("Без тарифу") : t("Закінчилась")}
    </span>
  );
}

export function BillingSummary({ status }: { status: BillingStatus }) {
  const u = status.usage;
  const share = u && u.allowance > 0 ? Math.min(100, Math.round((u.used / u.allowance) * 100)) : 0;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="card flex flex-col gap-2 p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-muted">{t("Тариф")}</p>
          <StatusPill status={status} />
        </div>
        {status.mode === "contract" ? (
          <>
            <p className="font-display text-2xl font-extrabold">{t("Договір")}</p>
            <p className="text-sm text-muted">{t("Компанія працює за договором: аналізи без обмежень, оплата поза застосунком.")}</p>
          </>
        ) : status.mode === "cars" && status.cars ? (
          <>
            <p className="font-display text-2xl font-extrabold">{t("Оплата за авто · {v0} за куплене авто", { v0: money(status.cars.unit, status.cars.currency) })}</p>
            <p className="text-sm text-muted">
              {t("Куплено авто за {v0}: {v1} · {v2}. Рахунок прийде 1-го числа наступного місяця.", { v0: monthLabel(status.cars.month), v1: status.cars.count, v2: money(status.cars.count * status.cars.unit, status.cars.currency) })}
            </p>
          </>
        ) : status.mode === "none" ? (
          <>
            <p className="font-display text-2xl font-extrabold">{t("Тариф не обрано")}</p>
            <p className="text-sm text-muted">{t("Оберіть тариф нижче або купіть пакет аналізів.")}</p>
          </>
        ) : (
          <>
            <p className="font-display text-2xl font-extrabold">{t("{v0} · менеджерів: {v1}", { v0: status.planName || "—", v1: status.seats })}</p>
            <p className="text-sm text-muted">
              {PERIOD_LABEL[status.period]}.{" "}
              {status.until && (status.active ? t("Оплачено до {v0}.", { v0: fmtDate(status.until) }) : t("Закінчилась {v0}.", { v0: fmtDate(status.until) }))}
            </p>
          </>
        )}
      </section>
      {status.mode !== "contract" && u && (
        <section className="card flex flex-col gap-2 p-5">
          <p className="text-xs font-semibold text-muted">{t("Аналізи цього місяця")}</p>
          <p className="font-display text-2xl font-extrabold">{t("{v0} із {v1} залишилось", { v0: fmtInt(u.left), v1: fmtInt(u.allowance) })}</p>
          {u.allowance > 0 && (
            <progress className="progress progress-primary w-full" value={share} max={100} aria-label={t("Використано аналізів")} />
          )}
          <p className="text-sm text-muted">
            {t("У пакетах: {v0}, вони не згорають.", { v0: fmtInt(u.pack) })} {status.active && u.allowance > 0 ? (status.mode === "cars" ? t("Ліміт оновиться {v0}.", { v0: fmtDate(u.cycleEnd) }) : t("Нові аналізи тарифу — {v0}.", { v0: fmtDate(u.cycleEnd) })) : ""}
          </p>
        </section>
      )}
    </div>
  );
}
