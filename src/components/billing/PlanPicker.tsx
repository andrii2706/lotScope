"use client";

import { useState } from "react";
import { Button, Segmented } from "@/components/ui";
import { money } from "@/components/billing/BillingParts";
import { MAX_SEATS, planPrice, referralDiscount, round2 } from "@/lib/shared/billing";
import { fmtInt, t } from "@/lib/shared/i18n";
import type { BillingPageData, BillingPeriod } from "@/types/billing";
import type { CheckoutRequest } from "./CheckoutDialog";

export function PlanPicker({ data, onBuy }: { data: BillingPageData; onBuy: (r: CheckoutRequest) => void }) {
  const s = data.status;
  const [period, setPeriod] = useState<BillingPeriod>(s.mode === "plan" ? s.period : "month");
  const [seats, setSeats] = useState(Math.max(1, s.mode === "plan" ? s.seats : data.activeManagers));
  const current = data.plans.find((p) => s.mode === "plan" && p.name === s.planName);

  if (!data.plans.length) {
    return (
      <section className="card p-5">
        <h2 className="font-display text-lg font-extrabold">{t("Тарифи")}</h2>
        <p className="mt-1 text-sm text-muted">{t("Тарифи ще не налаштовано. Напишіть нам, і ми підберемо умови для вашої компанії.")}</p>
      </section>
    );
  }

  return (
    <section className="card p-5" aria-labelledby="plans-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="plans-title" className="font-display text-lg font-extrabold">
            {t("Тарифи")}
          </h2>
          <p className="mt-1 text-[13px] text-muted">{t("Ціна за місце: менеджера або керівника команди. Адміністратор і експерт — безкоштовно.")}</p>
        </div>
        <Segmented
          label={t("Період")}
          value={period}
          onChange={setPeriod}
          options={[
            { value: "month", label: t("Щомісяця") },
            { value: "year", label: data.yearlyDiscountPct ? t("Щороку · −{v0} %", { v0: data.yearlyDiscountPct }) : t("Щороку") },
          ]}
        />
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {data.plans.map((p) => {
          const unit = data.currency === "PLN" ? p.pln : p.usd;
          const mine = current?.id === p.id;
          const full = planPrice(p, seats, period, data.yearlyDiscountPct, data.currency);
          const off = referralDiscount(planPrice(p, seats, "month", 0, data.currency), data.discount?.pct ?? 0, full);
          const total = round2(full - off);
          return (
            <div key={p.id} className={`flex flex-col gap-2 rounded-2xl border p-4 ${mine ? "border-primary ring-1 ring-primary" : "border-base-300"}`}>
              <p className="flex items-center justify-between font-bold">
                {p.name}
                {mine && <span className="text-xs text-accent-text">{t("ваш тариф")}</span>}
              </p>
              <p className="font-display text-2xl font-extrabold">
                {money(unit, data.currency)} <span className="text-[13px] font-semibold text-muted">{t("/ менеджер / міс.")}</span>
              </p>
              <p className="text-[13px] text-muted">
                {t("{v0} аналізів на менеджера на місяць.", { v0: fmtInt(p.analyses) })} {p.note}
              </p>
              {off > 0 && <p className="text-[13px] font-semibold text-good">{t("Знижка за рекомендацією: −{v0}", { v0: money(off, data.currency) })}</p>}
              <Button
                variant={mine ? "primary" : "secondary"}
                className="mt-auto"
                disabled={!(total > 0)}
                onClick={() =>
                  onBuy({
                    title: t("тариф «{v0}»", { v0: p.name }),
                    amount: t("{v0} за {v1}, менеджерів: {v2}", { v0: money(total, data.currency), v1: period === "year" ? t("рік") : t("місяць"), v2: seats }),
                    body: { kind: "plan", planId: p.id, seats, period },
                  })
                }
              >
                {mine ? t("Продовжити · {v0}", { v0: money(total, data.currency) }) : t("Обрати · {v0}", { v0: money(total, data.currency) })}
              </Button>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-panel2 px-4 py-3">
        <label htmlFor="seats" className="text-sm font-semibold">
          {t("Менеджерів у тарифі")}
        </label>
        <input
          id="seats"
          type="number"
          min={1}
          max={MAX_SEATS}
          className="input input-sm w-24 bg-base-100"
          value={seats}
          onChange={(e) => setSeats(Math.min(MAX_SEATS, Math.max(1, Math.floor(Number(e.target.value) || 1))))}
        />
        <span className="text-[13px] text-muted">
          {t("Зараз менеджерів, керівників команд і запрошень: {v0}.", { v0: data.activeManagers })} {t("Зміна тарифу або кількості менеджерів починає новий період; невикористані дні поточного зараховуються в ціну.")}
        </span>
      </div>
    </section>
  );
}
