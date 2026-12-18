"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Download, Printer } from "lucide-react";
import { Button, Notice, PageLoader } from "@/components/ui";
import { OrderStatusText, money } from "@/components/billing/BillingParts";
import { api } from "@/lib/client/api";
import { downloadReportPdf } from "@/lib/client/pdf";
import { DAY_MS } from "@/lib/shared/billing";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, t } from "@/lib/shared/i18n";
import type { InvoiceView } from "@/types/billing";

export default function InvoicePage() {
  const { id } = useParams<{ id: string }>();
  const [inv, setInv] = useState<InvoiceView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const sheet = useRef<HTMLElement>(null);

  useEffect(() => {
    let alive = true;
    api<InvoiceView>(`/api/billing/invoice/${encodeURIComponent(id)}`)
      .then((d) => alive && setInv(d))
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [id]);

  if (error) return <Notice tone="bad" title={t("Рахунок не відкрився")}>{error}</Notice>;
  if (!inv) return <PageLoader />;

  const pdf = async () => {
    if (!sheet.current) return;
    setBusy(true);
    await downloadReportPdf(sheet.current, `LotScope ${inv.number}.pdf`).catch((e) => console.error("[LotScope] invoice pdf", e));
    setBusy(false);
  };
  const due = new Date(Date.parse(inv.createdAt) + inv.validDays * DAY_MS);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <OrderStatusText status={inv.status} />
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer /> {t("Друкувати")}
          </Button>
          <Button onClick={pdf} disabled={busy}>
            {busy ? <span className="loading loading-ring loading-sm" /> : <Download />} {t("Завантажити PDF")}
          </Button>
        </div>
      </div>
      <article ref={sheet} className="sheet card space-y-5 p-6 sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold">{t("Рахунок № {v0}", { v0: inv.number })}</h1>
            <p className="text-sm text-muted">{t("від {v0}, сплатити до {v1}", { v0: fmtDate(inv.createdAt), v1: fmtDate(due) })}</p>
          </div>
        </header>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-muted">{t("Постачальник")}</p>
            <p className="font-semibold">{inv.seller.name || "—"}</p>
            {inv.seller.code && <p className="text-sm">{t("Код: {v0}", { v0: inv.seller.code })}</p>}
            {inv.seller.iban && <p className="text-sm">IBAN: {inv.seller.iban}</p>}
            {inv.seller.bank && <p className="text-sm">{inv.seller.bank}</p>}
            {inv.seller.address && <p className="text-sm">{inv.seller.address}</p>}
          </div>
          <div>
            <p className="text-xs font-semibold text-muted">{t("Платник")}</p>
            <p className="font-semibold">{inv.buyer.name || inv.company}</p>
            {inv.buyer.code && <p className="text-sm">{t("Код: {v0}", { v0: inv.buyer.code })}</p>}
          </div>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>{t("Послуга")}</th>
              <th className="text-right">{t("Сума")}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{t("Доступ до сервісу LotScope: {v0}", { v0: inv.title })}</td>
              <td className="whitespace-nowrap text-right font-bold">{money(inv.amount, inv.currency)}</td>
            </tr>
          </tbody>
        </table>
        <p className="text-right font-display text-xl font-extrabold">{t("Разом: {v0}", { v0: money(inv.amount, inv.currency) })}</p>
        <p className="text-sm text-muted">
          {t("Призначення платежу: оплата за рахунком № {v0}.", { v0: inv.number })} {inv.seller.note}
        </p>
      </article>
    </div>
  );
}
