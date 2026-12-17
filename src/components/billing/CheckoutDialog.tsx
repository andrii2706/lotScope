"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui";
import { api } from "@/lib/client/api";
import { PROVIDER_HINT, PROVIDER_LABEL } from "@/lib/shared/billing";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { BillingProvider, Buyer, CheckoutResult, ProviderOption } from "@/types/billing";

export interface CheckoutRequest {
  title: string;
  amount: string;
  body: Record<string, unknown>;
}

export function CheckoutDialog({ request, providers, buyer, onClose }: { request: CheckoutRequest; providers: ProviderOption[]; buyer: Buyer; onClose: () => void }) {
  const [provider, setProvider] = useState<BillingProvider>(providers[0]?.id ?? "invoice");
  const [name, setName] = useState(buyer.name);
  const [code, setCode] = useState(buyer.code);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.querySelector<HTMLElement>("input,button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function pay() {
    setError("");
    if (provider === "invoice" && (!name.trim() || !code.trim())) {
      setError(t("Вкажіть назву компанії й ЄДРПОУ або NIP для рахунку."));
      return;
    }
    setBusy(true);
    try {
      const r = await api<CheckoutResult>("/api/billing/checkout", { body: { ...request.body, provider, buyer: { name, code } } });
      window.location.assign(r.url);
    } catch (e) {
      setError(userMessage(e, t("Не вдалося відкрити оплату. Спробуйте інший спосіб або пізніше.")));
      setBusy(false);
    }
  }

  return (
    <div className="no-print modal modal-open modal-bottom z-50 sm:modal-middle" onPointerDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="checkout-title" className="modal-box max-h-[92vh] w-full max-w-lg border border-base-300 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="checkout-title" className="font-display text-lg font-extrabold">
              {t("Оплата: {v0}", { v0: request.title })}
            </h2>
            <p className="mt-1 text-sm text-muted">{request.amount}</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label={t("Закрити")} onClick={onClose} disabled={busy}>
            <X />
          </button>
        </div>
        {providers.length === 0 ? (
          <p className="mt-4 text-sm text-muted">{t("Оплата зараз недоступна. Напишіть нам, і ми виставимо рахунок вручну.")}</p>
        ) : (
          <fieldset className="mt-4 space-y-2">
            <legend className="mb-2 text-[13px] font-semibold text-muted">{t("Як оплатити")}</legend>
            {providers.map((p) => (
              <label key={p.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 ${provider === p.id ? "border-primary ring-1 ring-primary" : "border-base-300"}`}>
                <input type="radio" name="provider" className="radio radio-sm mt-0.5" checked={provider === p.id} onChange={() => setProvider(p.id)} />
                <span>
                  <span className="block text-sm font-bold">{PROVIDER_LABEL[p.id]}</span>
                  <span className="block text-[13px] text-muted">
                    {PROVIDER_HINT[p.id]} {p.id === "stripe" ? t("Оплата в {v0}.", { v0: p.currency }) : ""}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {provider === "invoice" && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-[13px] font-medium">
              {t("Назва компанії для рахунку")}
              <input className="input mt-1.5 w-full" value={name} onChange={(e) => setName(e.target.value)} maxLength={160} />
            </label>
            <label className="block text-[13px] font-medium">
              {t("ЄДРПОУ або NIP")}
              <input className="input mt-1.5 w-full" value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} inputMode="numeric" />
            </label>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-error">
            {error}
          </p>
        )}
        <p className="mt-3 text-[13px] text-muted">{t("Після оплати карткою ви повернетеся в LotScope; квитанція буде в «Історії платежів».")}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t("Скасувати")}
          </Button>
          <Button onClick={pay} disabled={busy || providers.length === 0}>
            {busy && <span className="loading loading-ring loading-sm" />}
            {provider === "invoice" ? t("Отримати рахунок") : t("Перейти до оплати")}
          </Button>
        </div>
      </div>
    </div>
  );
}
