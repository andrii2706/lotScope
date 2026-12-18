"use client";

import { Check, CircleAlert, Clock } from "lucide-react";
import { Button } from "@/components/ui";
import { money } from "@/components/billing/BillingParts";
import { monthLabel } from "@/lib/shared/billing";
import { fmtDate, t } from "@/lib/shared/i18n";
import type { CarBill } from "@/types/billing";
import type { CheckoutRequest } from "./CheckoutDialog";

function BillState({ bill }: { bill: CarBill }) {
  if (bill.paidAt) {
    return (
      <span className="inline-flex items-center gap-1 font-bold text-good">
        <Check className="size-4" /> {bill.amount > 0 ? t("Оплачено") : t("Без оплати")}
      </span>
    );
  }
  const late = bill.late;
  return (
    <span className={`inline-flex items-center gap-1 font-bold ${late ? "text-bad" : "text-warn"}`}>
      {late ? <CircleAlert className="size-4" /> : <Clock className="size-4" />}
      {late ? t("Прострочено") : t("Оплатити до {v0}", { v0: fmtDate(bill.dueAt) })}
    </span>
  );
}

export function CarBills({ bills, onBuy }: { bills: CarBill[]; onBuy: (r: CheckoutRequest) => void }) {
  if (!bills.length) {
    return (
      <section className="card p-5">
        <h2 className="font-display text-lg font-extrabold">{t("Рахунки за куплені авто")}</h2>
        <p className="mt-1 text-sm text-muted">{t("Перший рахунок прийде 1-го числа за авто, куплені в попередньому місяці.")}</p>
      </section>
    );
  }
  return (
    <section className="card p-5" aria-labelledby="car-bills-title">
      <h2 id="car-bills-title" className="font-display text-lg font-extrabold">
        {t("Рахунки за куплені авто")}
      </h2>
      <p className="mt-1 text-[13px] text-muted">{t("Рахуємо клієнтів, яких за місяць перевели в «Куплено» з вибраним авто. Якщо статус скасували до 1-го числа, авто не рахується.")}</p>
      <div className="mt-4 space-y-3">
        {bills.map((b) => (
          <details key={b.id} className="rounded-xl border border-base-300 px-4 py-3" open={!b.paidAt}>
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3">
              <span>
                <span className="block font-bold first-letter:uppercase">{monthLabel(b.month)}</span>
                <span className="block text-[13px] text-muted">{t("{v0} авто × {v1} = {v2}", { v0: b.cars, v1: money(b.unit, b.currency), v2: money(b.amount, b.currency) })}</span>
              </span>
              <span className="flex flex-wrap items-center gap-3">
                <BillState bill={b} />
                {!b.paidAt && b.amount > 0 && (
                  <Button
                    className="btn-sm"
                    onClick={() =>
                      onBuy({
                        title: t("авто за {v0}", { v0: monthLabel(b.month) }),
                        amount: t("{v0} авто, {v1}", { v0: b.cars, v1: money(b.amount, b.currency) }),
                        body: { kind: "cars", billId: b.id },
                      })
                    }
                  >
                    {t("Оплатити")}
                  </Button>
                )}
              </span>
            </summary>
            {b.items.length > 0 && (
              <div className="mt-3 overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr>
                      <th>{t("Авто")}</th>
                      <th>{t("Клієнт")}</th>
                      <th>{t("Менеджер")}</th>
                      <th>{t("Куплено")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {b.items.map((i) => (
                      <tr key={i.clientId}>
                        <td className="font-semibold">{i.car || "—"}</td>
                        <td>{i.client}</td>
                        <td>{i.owner || "—"}</td>
                        <td>{fmtDate(i.at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </details>
        ))}
      </div>
    </section>
  );
}
