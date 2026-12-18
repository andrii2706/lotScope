"use client";

import { useEffect, useState } from "react";
import { Loader, Notice, Segmented, confirmDialog, toast } from "@/components/ui";
import { OrdersTable } from "@/components/billing/OrdersTable";
import { api } from "@/lib/client/api";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { AdminBillingData, BillingOrder } from "@/types/billing";

export function BillingOrders() {
  const [scope, setScope] = useState<"pending" | "all">("pending");
  const [orders, setOrders] = useState<BillingOrder[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    api<AdminBillingData>(`/api/admin/billing${scope === "all" ? "?orders=all" : ""}`)
      .then((d) => alive && setOrders(d.orders))
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [scope, version]);

  async function act(order: BillingOrder, action: "paid" | "cancel") {
    const ok = await confirmDialog({
      title: action === "paid" ? t("Позначити оплаченим?") : t("Скасувати платіж?"),
      message: action === "paid" ? t("{v0}: {v1}. Компанія одразу отримає тариф або аналізи.", { v0: order.companyName ?? "", v1: order.title }) : t("{v0}: {v1}.", { v0: order.companyName ?? "", v1: order.title }),
      confirmLabel: action === "paid" ? t("Оплачено") : t("Скасувати платіж"),
      tone: action === "paid" ? "default" : "danger",
    });
    if (!ok) return;
    try {
      await api("/api/admin/billing", { body: { action, orderId: order.id } });
      toast({ tone: "good", title: action === "paid" ? t("Платіж зараховано.") : t("Платіж скасовано.") });
      setVersion((v) => v + 1);
    } catch (e) {
      toast({ tone: "bad", title: userMessage(e) });
    }
  }

  return (
    <section className="card p-5">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold">{scope === "pending" ? t("Рахунки, що чекають оплати") : t("Усі платежі")}</h2>
        <Segmented
          label={t("Показати")}
          value={scope}
          onChange={setScope}
          options={[
            { value: "pending", label: t("Чекають оплати") },
            { value: "all", label: t("Усі") },
          ]}
        />
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      {orders ? <OrdersTable orders={orders} admin onAction={act} /> : <Loader />}
    </section>
  );
}
