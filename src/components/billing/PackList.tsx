"use client";

import { Button } from "@/components/ui";
import { money } from "@/components/billing/BillingParts";
import { fmtInt, t } from "@/lib/shared/i18n";
import type { BillingPageData } from "@/types/billing";
import type { CheckoutRequest } from "./CheckoutDialog";

export function PackList({ data, onBuy }: { data: BillingPageData; onBuy: (r: CheckoutRequest) => void }) {
  const packs = data.packs.filter((p) => (data.currency === "PLN" ? p.pln : p.usd) > 0);
  if (!packs.length) return null;
  return (
    <section className="card p-5" aria-labelledby="packs-title">
      <h2 id="packs-title" className="font-display text-lg font-extrabold">
        {t("Пакети аналізів")}
      </h2>
      <p className="mt-1 text-[13px] text-muted">{t("Коли аналізів тарифу не вистачає. Не згорають, витрачаються після місячних.")}</p>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {packs.map((p) => {
          const price = data.currency === "PLN" ? p.pln : p.usd;
          return (
            <div key={p.id} className="flex items-center justify-between gap-3 rounded-2xl border border-base-300 p-4">
              <div>
                <p className="font-bold">{t("{v0} аналізів", { v0: fmtInt(p.analyses) })}</p>
                <p className="text-[13px] text-muted">
                  {money(price, data.currency)} · {t("{v0} за аналіз", { v0: money(Math.round((price / p.analyses) * 100) / 100, data.currency) })}
                </p>
              </div>
              <Button variant="secondary" onClick={() => onBuy({ title: t("пакет {v0} аналізів", { v0: fmtInt(p.analyses) }), amount: money(price, data.currency), body: { kind: "pack", packId: p.id } })}>
                {t("Купити")}
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
