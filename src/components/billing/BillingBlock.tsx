"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";
import { Button, Notice, toast } from "@/components/ui";
import { remindAdmin, type BillingStatusLite } from "@/lib/client/billing";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";

export function BillingBlock({ status }: { status: BillingStatusLite }) {
  const [busy, setBusy] = useState(false);
  const remind = async () => {
    setBusy(true);
    try {
      const r = await remindAdmin();
      toast({ tone: "good", title: r.sent ? t("Адміністратору надіслано нагадування.") : t("Адміністратор уже отримав нагадування сьогодні.") });
    } catch (e) {
      toast({ tone: "bad", title: userMessage(e) });
    }
    setBusy(false);
  };
  return (
    <div className="mb-6">
      <Notice tone="warn" title={status.blocked === "unpaid" ? t("Рахунок компанії не оплачено") : status.blocked === "empty" ? t("Аналізи на цей місяць закінчились") : t("Підписка компанії не активна")}>
        {status.blocked === "unpaid"
          ? t("Звіти, клієнти і PDF працюють як завжди. Нові аналізи відкриються, щойно адміністратор оплатить рахунок за куплені авто.")
          : t("Звіти, клієнти і PDF працюють як завжди. Щоб зробити новий аналіз, адміністратор має купити пакет або продовжити тариф.")}
        <span className="mt-3 block">
          <Button variant="secondary" onClick={remind} disabled={busy}>
            {busy ? <span className="loading loading-ring loading-sm" /> : <BellRing />} {t("Нагадати адміністратору")}
          </Button>
        </span>
      </Notice>
    </div>
  );
}
