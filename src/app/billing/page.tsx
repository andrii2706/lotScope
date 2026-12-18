"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Notice, PageHeader, PageLoader } from "@/components/ui";
import { BillingSummary } from "@/components/billing/BillingSummary";
import { CarBills } from "@/components/billing/CarBills";
import { ReferralCard } from "@/components/billing/ReferralCard";
import { CheckoutDialog, type CheckoutRequest } from "@/components/billing/CheckoutDialog";
import { OrdersTable } from "@/components/billing/OrdersTable";
import { PackList } from "@/components/billing/PackList";
import { PlanPicker } from "@/components/billing/PlanPicker";
import { api } from "@/lib/client/api";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { BillingOrder, BillingPageData } from "@/types/billing";

const POLL_MS = 3000;
const POLL_TIMES = 20;

function BillingView() {
  const params = useSearchParams();
  const returned = params.get("order") ?? "";
  const [data, setData] = useState<BillingPageData | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [checkout, setCheckout] = useState<CheckoutRequest | null>(null);
  const [back, setBack] = useState<BillingOrder | null>(null);

  useEffect(() => {
    let alive = true;
    api<BillingPageData>("/api/billing")
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [version]);

  useEffect(() => {
    if (!returned) return;
    let alive = true;
    let n = 0;
    const tick = async () => {
      const r = await api<{ order: BillingOrder }>(`/api/billing/order/${encodeURIComponent(returned)}`).catch(() => null);
      if (!alive || !r) return;
      setBack(r.order);
      if (r.order.status === "pending" && ++n < POLL_TIMES) window.setTimeout(tick, POLL_MS);
      else if (r.order.status === "paid") setVersion((v) => v + 1);
    };
    void tick();
    return () => {
      alive = false;
    };
  }, [returned]);

  if (error && !data) return <Notice tone="bad" title={t("Не вдалося завантажити")}>{error}</Notice>;
  if (!data) return <PageLoader />;

  return (
    <div className="space-y-5">
      <PageHeader title={t("Оплата")} description={t("Підписка компанії, пакети аналізів і рахунки. Бачить лише адміністратор компанії.")} />
      {back && back.provider !== "invoice" && (
        <div role="status">
          {back.status === "paid" ? (
            <Notice tone="good" title={t("Оплату отримано")}>{back.title}</Notice>
          ) : back.status === "pending" ? (
            <Notice tone="info" title={t("Чекаємо підтвердження оплати")}>{t("Зазвичай це до хвилини. Сторінка оновиться сама.")}</Notice>
          ) : (
            <Notice tone="bad" title={t("Оплата не пройшла")}>{t("Гроші не списано. Спробуйте ще раз або оберіть інший спосіб.")}</Notice>
          )}
        </div>
      )}
      <BillingSummary status={data.status} />
      {data.discount && data.status.mode !== "cars" && data.status.mode !== "contract" && (
        <Notice tone="good" title={t("Знижка за рекомендацією")}>
          {t("Перший оплачений місяць тарифу — зі знижкою {v0} %. Вона вже врахована в цінах нижче.", { v0: data.discount.pct })}
        </Notice>
      )}
      {data.status.mode === "cars" && <CarBills bills={data.bills} onBuy={setCheckout} />}
      {data.status.mode !== "contract" && (
        <>
          {data.status.mode !== "cars" && <PlanPicker data={data} onBuy={setCheckout} />}
          <PackList data={data} onBuy={setCheckout} />
        </>
      )}
      {data.referral && <ReferralCard data={data.referral} />}
      <section className="card p-5" aria-labelledby="orders-title">
        <h2 id="orders-title" className="mb-3 font-display text-lg font-extrabold">
          {t("Історія платежів")}
        </h2>
        <OrdersTable orders={data.orders} />
        <p className="mt-3 text-[13px] text-muted">{t("Рахунок для безготівкової оплати чинний 5 днів. Оплачене за рахунком додається, щойно ми отримаємо гроші.")}</p>
      </section>
      {checkout && <CheckoutDialog request={checkout} providers={data.providers} buyer={data.buyer} onClose={() => setCheckout(null)} />}
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <BillingView />
    </Suspense>
  );
}
