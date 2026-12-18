"use client";

import { useEffect, useState } from "react";
import { Button, Loader, Notice, Select, toast } from "@/components/ui";
import { api } from "@/lib/client/api";
import { money } from "@/components/billing/BillingParts";
import { monthLabel } from "@/lib/shared/billing";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, fmtInt, t } from "@/lib/shared/i18n";
import type { BillingPeriod, CompanyBilling, SubscriptionMode } from "@/types/billing";

const dayOf = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

export function CompanyBillingCard({ companyId }: { companyId: string }) {
  const [data, setData] = useState<CompanyBilling | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [mode, setMode] = useState<SubscriptionMode>("contract");
  const [planId, setPlanId] = useState("");
  const [seats, setSeats] = useState(1);
  const [period, setPeriod] = useState<BillingPeriod>("month");
  const [until, setUntil] = useState("");
  const [cap, setCap] = useState("");
  const [start, setStart] = useState("");
  const [credits, setCredits] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api<CompanyBilling>(`/api/admin/company/${companyId}/billing`)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setMode(d.subscription.mode);
        setPlanId(d.subscription.planId || d.plans[0]?.id || "");
        setSeats(Math.max(1, d.subscription.seats));
        setPeriod(d.subscription.period);
        setUntil(dayOf(d.subscription.until));
        setCap(d.subscription.cap ? String(d.subscription.cap) : "");
        setStart(dayOf(d.subscription.anchor) || new Date().toISOString().slice(0, 10));
      })
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [companyId, version]);

  if (error && !data) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <Loader />;

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError("");
    try {
      await fn();
      toast({ tone: "good", title: done });
      setVersion((v) => v + 1);
    } catch (e) {
      setError(userMessage(e));
    }
    setBusy(false);
  }

  const saveSubscription = () =>
    run(
      () => api(`/api/admin/company/${companyId}/billing`, { method: "PUT", body: { subscription: mode === "cars" ? { mode, cap: Number(cap), anchor: start ? `${start}T12:00:00Z` : null } : { mode, planId, seats, period, until: until ? `${until}T23:59:00Z` : null } } }),
      t("Тариф компанії збережено."),
    );
  const addCredits = () => run(() => api(`/api/admin/company/${companyId}/billing`, { body: { credits: Number(credits), note } }), t("Аналізи додано."));

  const s = data.status;
  return (
    <section className="card mb-5 p-5 sm:p-6" aria-labelledby="company-billing">
      <h2 id="company-billing" className="font-display text-lg font-extrabold">
        {t("Оплата компанії")}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {s.mode === "contract"
          ? t("Договір: аналізи без обмежень.")
          : s.mode === "cars"
            ? t("Оплата за авто. Аналізів цього місяця: {v0} із {v1}, у пакетах: {v2}. Куплено авто цього місяця: {v3}.", { v0: fmtInt(s.usage?.used ?? 0), v1: fmtInt(s.usage?.allowance ?? 0), v2: fmtInt(s.usage?.pack ?? 0), v3: s.cars?.count ?? 0 })
            : t("Залишилось аналізів тарифу: {v0}, у пакетах: {v1}. Менеджерів і запрошень: {v2}.", { v0: fmtInt(s.usage?.left ?? 0), v1: fmtInt(s.usage?.pack ?? 0), v2: s.managers })}
        {s.until ? ` ${t("Діє до {v0}.", { v0: fmtDate(s.until) })}` : ""}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium">{t("Тариф")}</span>
          <Select
            label={t("Тариф")}
            value={mode === "plan" ? `plan:${planId}` : mode}
            onChange={(v) => {
              if (v.startsWith("plan:")) {
                setMode("plan");
                setPlanId(v.slice(5));
              } else setMode(v as SubscriptionMode);
            }}
            options={[
              { value: "contract", label: t("Договір (без обмежень)") },
              { value: "none", label: t("Без тарифу") },
              { value: "cars", label: t("Оплата за авто") },
              ...data.plans.map((p) => ({ value: `plan:${p.id}`, label: p.name })),
            ]}
          />
        </div>
        {mode === "plan" && (
          <>
            <label className="block text-[13px] font-medium">
              {t("Менеджерів")}
              <input type="number" min={1} className="input mt-1.5 w-full" value={seats} onChange={(e) => setSeats(Math.max(1, Math.floor(Number(e.target.value) || 1)))} />
            </label>
            <div>
              <span className="mb-1.5 block text-[13px] font-medium">{t("Період")}</span>
              <Select label={t("Період")} value={period} onChange={setPeriod} options={[{ value: "month", label: t("Щомісяця") }, { value: "year", label: t("Щороку") }]} />
            </div>
            <label className="block text-[13px] font-medium">
              {t("Діє до")}
              <input type="date" className="input mt-1.5 w-full" value={until} onChange={(e) => setUntil(e.target.value)} />
            </label>
          </>
        )}
        {mode === "cars" && (
          <>
            <label className="block text-[13px] font-medium">
              {t("Ліміт аналізів на місяць")}
              <input type="number" min={1} className="input mt-1.5 w-full" value={cap} placeholder="400" onChange={(e) => setCap(e.target.value)} />
            </label>
            <label className="block text-[13px] font-medium">
              {t("Діє з")}
              <input type="date" className="input mt-1.5 w-full" value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
          </>
        )}
        <div className="flex items-end">
          <Button onClick={saveSubscription} disabled={busy || (mode === "cars" && !(Number(cap) > 0))}>
            {t("Зберегти тариф")}
          </Button>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)_auto] sm:items-end">
        <label className="block text-[13px] font-medium">
          {t("Аналізів")}
          <input type="number" className="input mt-1.5 w-full" value={credits} placeholder="20" onChange={(e) => setCredits(e.target.value)} />
        </label>
        <label className="block text-[13px] font-medium">
          {t("Причина")}
          <input className="input mt-1.5 w-full" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        </label>
        <Button variant="secondary" onClick={addCredits} disabled={busy || !credits || !note.trim()}>
          {t("Додати аналізи")}
        </Button>
      </div>
      {mode === "cars" && (
        <p className="mt-2 text-[13px] text-muted">{t("Після ліміту нові аналізи блокуються до 1-го числа. Рахунок за куплені авто створюється 1-го числа; не оплачений вчасно — блокує нові аналізи.")}</p>
      )}
      {data.bills.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>{t("Місяць")}</th>
                <th>{t("Авто")}</th>
                <th>{t("Сума")}</th>
                <th>{t("Стан")}</th>
              </tr>
            </thead>
            <tbody>
              {data.bills.map((b) => (
                <tr key={b.id}>
                  <td className="first-letter:uppercase">{monthLabel(b.month)}</td>
                  <td>{b.cars}</td>
                  <td>{money(b.amount, b.currency)}</td>
                  <td className={b.paidAt ? "font-semibold text-good" : b.late ? "font-semibold text-bad" : "font-semibold text-warn"}>
                    {b.paidAt ? t("оплачено") : b.late ? t("прострочено") : t("чекає до {v0}", { v0: fmtDate(b.dueAt) })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.credits.length > 0 && (
        <ul className="mt-4 space-y-1 text-sm">
          {data.credits.map((c, i) => (
            <li key={i} className="flex gap-2">
              <span className="w-24 shrink-0 text-muted">{fmtDate(c.createdAt)}</span>
              <span className="w-14 shrink-0 font-semibold">{c.delta > 0 ? `+${c.delta}` : c.delta}</span>
              <span className="text-muted">{c.note}</span>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <div className="mt-3">
          <Notice tone="bad">{error}</Notice>
        </div>
      )}
    </section>
  );
}
