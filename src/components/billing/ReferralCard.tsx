"use client";

import { Copy } from "lucide-react";
import { Button, toast } from "@/components/ui";
import { fmtInt, t } from "@/lib/shared/i18n";
import { poweredByLink } from "@/lib/shared/refCode";
import type { ReferralCard as Card } from "@/types/billing";

export function ReferralCard({ data }: { data: Card }) {
  const link = poweredByLink(typeof window === "undefined" ? "" : window.location.origin, data.code);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast({ tone: "good", title: t("Посилання скопійовано") });
    } catch {
      toast({ tone: "bad", title: t("Не вдалося скопіювати. Виділіть посилання й скопіюйте вручну.") });
    }
  };
  return (
    <section className="card p-5" aria-labelledby="referral-title">
      <h2 id="referral-title" className="font-display text-lg font-extrabold">
        {t("Порекомендуйте LotScope іншій компанії")}
      </h2>
      <p className="mt-1 text-sm">
        {data.discountPct > 0 && t("Нова компанія за вашим посиланням отримає −{v0} % на перший місяць.", { v0: data.discountPct })}{" "}
        {data.bonusMonths > 0 && t("Ви отримаєте {v0} міс. тарифу в подарунок після її першої оплати.", { v0: data.bonusMonths })}
      </p>
      <div className="mt-3 flex gap-2">
        <input className="input w-full" value={link} readOnly aria-label={t("Ваше посилання")} onFocus={(e) => e.currentTarget.select()} />
        <Button variant="secondary" onClick={copy}>
          <Copy /> {t("Копіювати")}
        </Button>
      </div>
      <p className="mt-2 text-[13px] text-muted">{t("Те саме посилання стоїть на значку «Зроблено в LotScope» у ваших PDF і посиланнях на звіти.")}</p>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
        <div className="rounded-xl bg-panel2 px-3 py-2">
          <dt className="text-[13px] text-muted">{t("Прийшли за посиланням")}</dt>
          <dd className="font-display text-xl font-extrabold">{fmtInt(data.referred)}</dd>
        </div>
        <div className="rounded-xl bg-panel2 px-3 py-2">
          <dt className="text-[13px] text-muted">{t("Уже оплатили")}</dt>
          <dd className="font-display text-xl font-extrabold">{fmtInt(data.paying)}</dd>
        </div>
        <div className="rounded-xl bg-panel2 px-3 py-2">
          <dt className="text-[13px] text-muted">{t("Ви отримали")}</dt>
          <dd className="font-display text-xl font-extrabold">{t("+{v0} міс.", { v0: fmtInt(data.months) })}</dd>
        </div>
      </dl>
    </section>
  );
}
