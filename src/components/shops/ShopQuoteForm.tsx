"use client";

import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { Field, Segmented } from "@/components/ui";
import { QUOTE_CURRENCY_LABEL } from "@/config/shops";
import { responseMessage, userMessage } from "@/lib/shared/errors";
import { fmtDate, fmtInt, t } from "@/lib/shared/i18n";
import type { PublicShopRequest, QuoteCurrency, ShopQuote } from "@/types/shops";

export function ShopQuoteForm({ token, data, onSaved }: { token: string; data: PublicShopRequest; onSaved: (quote: ShopQuote) => void }) {
  const q = data.quote;
  const currencies: QuoteCurrency[] = data.company.market === "pl" ? ["pln", "usd"] : ["uah", "usd"];
  const [amount, setAmount] = useState(q ? String(q.amount) : "");
  const [currency, setCurrency] = useState<QuoteCurrency>(q && currencies.includes(q.currency) ? q.currency : currencies[0]);
  const [days, setDays] = useState(q && q.days > 0 ? String(q.days) : "");
  const [comment, setComment] = useState(q?.comment ?? "");
  const [name, setName] = useState(q?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async () => {
    const value = Number(amount.replace(/\s/g, "").replace(",", "."));
    if (!(Number.isFinite(value) && value > 0)) {
      setError(t("Вкажіть ціну ремонту більше нуля."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const url = `/api/public/shop/${encodeURIComponent(token)}`;
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ amount: value, currency, days: Number(days) || 0, comment, name }) });
      const body = (await res.json().catch(() => null)) as { quote?: ShopQuote; error?: string } | null;
      if (!res.ok || !body?.quote) throw new Error(responseMessage(url, res.status, body));
      setDone(true);
      onSaved(body.quote);
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      noValidate
      className="card mt-5 border-primary p-5 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <h2 className="text-lg font-semibold">{t("Ваша оцінка ремонту")}</h2>
      <p className="mt-1 text-sm text-muted">{t("Компанія побачить її у звіті. Ставку на аукціоні, ринкову ціну, оцінку LotScope і дані клієнта тут не показуємо.")}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,2fr)_auto_minmax(0,1fr)] sm:items-end">
        <Field label={t("Ціна ремонту з деталями")}>
          <input className="input w-full" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Segmented label={t("Валюта")} value={currency} onChange={setCurrency} options={currencies.map((c) => ({ value: c, label: QUOTE_CURRENCY_LABEL[c] }))} />
        <Field label={t("Робочих днів")}>
          <input className="input w-full" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, "").slice(0, 3))} />
        </Field>
      </div>
      <Field label={t("Коментар")} className="mt-3">
        <textarea className="textarea w-full" rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
      </Field>
      <Field label={t("Ваше ім'я")} className="mt-3">
        <input className="input w-full" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      {error && <p className="mt-3 text-sm text-bad">{error}</p>}
      {done && q && (
        <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-good-bg px-3 py-2 text-sm font-semibold text-good">
          <CircleCheck aria-hidden className="size-4" />
          {t("Оцінку надіслано: {v0} {v1}. Ви можете змінити її за цим посиланням до {v2}.", { v0: fmtInt(q.amount), v1: QUOTE_CURRENCY_LABEL[q.currency], v2: fmtDate(data.expiresAt) })}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy && <span className="loading loading-ring loading-sm" />}
          {q ? t("Оновити оцінку") : t("Надіслати оцінку")}
        </button>
        {currency !== "usd" && <p className="text-[13px] text-muted">{t("Компанія побачить ціну і в доларах за поточним курсом.")}</p>}
      </div>
    </form>
  );
}
