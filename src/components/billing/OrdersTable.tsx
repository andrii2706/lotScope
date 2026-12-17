"use client";

import Link from "next/link";
import { OrderStatusText, money } from "@/components/billing/BillingParts";
import { PROVIDER_LABEL } from "@/lib/shared/billing";
import { fmtDate, t } from "@/lib/shared/i18n";
import type { BillingOrder } from "@/types/billing";

export function OrdersTable({ orders, admin = false, onAction }: { orders: BillingOrder[]; admin?: boolean; onAction?: (order: BillingOrder, action: "paid" | "cancel") => void }) {
  if (!orders.length) return <p className="text-sm text-muted">{t("Платежів ще не було.")}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr>
            <th>{t("Дата")}</th>
            {admin && <th>{t("Компанія")}</th>}
            <th>{t("Що")}</th>
            <th>{t("Сума")}</th>
            <th>{t("Спосіб")}</th>
            <th>{t("Статус")}</th>
            <th>{t("Документ")}</th>
            {onAction && <th />}
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td className="whitespace-nowrap">{fmtDate(o.createdAt)}</td>
              {admin && <td>{o.companyName}</td>}
              <td>{o.title}</td>
              <td className="whitespace-nowrap font-semibold">{money(o.amount, o.currency)}</td>
              <td>{o.provider === "invoice" ? t("Рахунок {v0}", { v0: o.number }) : PROVIDER_LABEL[o.provider]}</td>
              <td>
                <OrderStatusText status={o.status} />
              </td>
              <td>
                {o.provider === "invoice" ? (
                  <Link className="link link-primary" href={`/billing/invoice/${o.id}`}>
                    {t("Рахунок")}
                  </Link>
                ) : (
                  "—"
                )}
              </td>
              {onAction && (
                <td className="whitespace-nowrap">
                  {o.status === "pending" && o.provider === "invoice" && (
                    <span className="flex gap-1">
                      <button type="button" className="btn btn-sm" onClick={() => onAction(o, "paid")}>
                        {t("Оплачено")}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onAction(o, "cancel")}>
                        {t("Скасувати")}
                      </button>
                    </span>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
