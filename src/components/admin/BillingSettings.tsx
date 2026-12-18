"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Loader, Notice, confirmDialog, toast } from "@/components/ui";
import { api } from "@/lib/client/api";
import { PROVIDERS, PROVIDER_LABEL } from "@/lib/shared/billing";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { AdminBillingData, BillingConfig, BillingPack, BillingPlan, GuestSettings, SellerDetails } from "@/types/billing";

const numIn = (v: string) => (v.trim() === "" ? 0 : Number(v.replace(",", ".")));

function Num({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <input
      type="number"
      min={0}
      step={step}
      aria-label={label}
      className="input input-sm w-full"
      value={value || ""}
      placeholder="0"
      onChange={(e) => onChange(numIn(e.target.value))}
    />
  );
}

export function BillingSettings() {
  const [data, setData] = useState<AdminBillingData | null>(null);
  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api<AdminBillingData>("/api/admin/billing")
      .then((d) => {
        if (!alive) return;
        setData(d);
        setConfig(d.config);
      })
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, []);

  if (error && !config) return <Notice tone="bad">{error}</Notice>;
  if (!config || !data) return <Loader />;

  const setPlan = (i: number, patch: Partial<BillingPlan>) => setConfig({ ...config, plans: config.plans.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const setPack = (i: number, patch: Partial<BillingPack>) => setConfig({ ...config, packs: config.packs.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const setGuest = (patch: Partial<GuestSettings>) => setConfig({ ...config, guest: { ...config.guest, ...patch } });
  const setSeller = (patch: Partial<SellerDetails>) => setConfig({ ...config, seller: { ...config.seller, ...patch } });

  async function save() {
    if (!config) return;
    setBusy(true);
    setError("");
    try {
      const r = await api<{ config: BillingConfig }>("/api/admin/billing", { method: "PUT", body: { config } });
      setConfig(r.config);
      toast({ tone: "good", title: t("Ціни збережено.") });
    } catch (e) {
      setError(userMessage(e));
    }
    setBusy(false);
  }

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-4">
        <section className="card p-5">
          <h2 className="font-display text-lg font-extrabold">{t("Тарифи")}</h2>
          <p className="mt-1 text-[13px] text-muted">{t("Ціна за менеджера на місяць. Нова ціна діє з наступної оплати.")}</p>
          <div className="mt-3 overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>{t("Назва")}</th>
                  <th>{t("$ / міс. (Україна)")}</th>
                  <th>{t("zł / міс. (Польща)")}</th>
                  <th>{t("Аналізів на менеджера")}</th>
                  <th>{t("Увімкнено")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {config.plans.map((p, i) => (
                  <tr key={i}>
                    <td className="min-w-36">
                      <input className="input input-sm w-full" aria-label={t("Назва")} value={p.name} maxLength={40} onChange={(e) => setPlan(i, { name: e.target.value })} />
                      <input className="input input-sm mt-1 w-full" aria-label={t("Що входить")} placeholder={t("Що входить")} value={p.note} maxLength={160} onChange={(e) => setPlan(i, { note: e.target.value })} />
                    </td>
                    <td><Num label={t("Ціна, долари")} value={p.usd} step={0.01} onChange={(v) => setPlan(i, { usd: v })} /></td>
                    <td><Num label={t("Ціна, злоті")} value={p.pln} step={0.01} onChange={(v) => setPlan(i, { pln: v })} /></td>
                    <td><Num label={t("Аналізів")} value={p.analyses} onChange={(v) => setPlan(i, { analyses: v })} /></td>
                    <td><input type="checkbox" className="checkbox checkbox-sm" aria-label={t("Увімкнено")} checked={p.enabled} onChange={(e) => setPlan(i, { enabled: e.target.checked })} /></td>
                    <td>
                      <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label={t("Видалити")} onClick={async () => {
                          if (p.id && !(await confirmDialog({ title: t("Видалити тариф?"), message: t("Компанії, які вже на цьому тарифі, не дадуть його видалити. Щоб сховати тариф від нових компаній, вимкніть його."), confirmLabel: t("Видалити"), tone: "danger" }))) return;
                          setConfig({ ...config, plans: config.plans.filter((_, j) => j !== i) });
                        }}>
                        <Trash2 />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Button variant="secondary" onClick={() => setConfig({ ...config, plans: [...config.plans, { id: "", name: "", usd: 0, pln: 0, analyses: 0, note: "", enabled: true }] })}>
              <Plus /> {t("Додати тариф")}
            </Button>
            <label className="flex items-center gap-2 text-sm font-semibold">
              {t("Знижка за рік, %")}
              <span className="w-20">
                <Num label={t("Знижка за рік, %")} value={config.yearlyDiscountPct} onChange={(v) => setConfig({ ...config, yearlyDiscountPct: v })} />
              </span>
            </label>
          </div>
          <p className="mt-2 text-[13px] text-muted">{t("Компанія бачить тариф, лише коли в ньому є ціна для її ринку.")}</p>
        </section>

        <section className="card p-5">
          <h2 className="font-display text-lg font-extrabold">{t("Пакети аналізів")}</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>{t("Аналізів")}</th>
                  <th>{t("$ (Україна)")}</th>
                  <th>{t("zł (Польща)")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {config.packs.map((p, i) => (
                  <tr key={i}>
                    <td><Num label={t("Аналізів")} value={p.analyses} onChange={(v) => setPack(i, { analyses: v })} /></td>
                    <td><Num label={t("Ціна, долари")} value={p.usd} step={0.01} onChange={(v) => setPack(i, { usd: v })} /></td>
                    <td><Num label={t("Ціна, злоті")} value={p.pln} step={0.01} onChange={(v) => setPack(i, { pln: v })} /></td>
                    <td>
                      <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label={t("Видалити")} onClick={() => setConfig({ ...config, packs: config.packs.filter((_, j) => j !== i) })}>
                        <Trash2 />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button variant="secondary" className="mt-3" onClick={() => setConfig({ ...config, packs: [...config.packs, { id: "", analyses: 0, usd: 0, pln: 0 }] })}>
            <Plus /> {t("Додати пакет")}
          </Button>
        </section>

        <section className="card p-5">
          <h2 className="font-display text-lg font-extrabold">{t("Гість у Telegram")}</h2>
          <p className="mt-1 text-[13px] text-muted">{t("Короткі звіти для людей без акаунта. Нуль у полі «Безкоштовних звітів» вимикає гостьовий режим.")}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-[13px] font-medium">
              {t("Безкоштовних звітів на людину")}
              <span className="mt-1.5 block"><Num label={t("Безкоштовних звітів на людину")} value={config.guest.freePerUser} onChange={(v) => setGuest({ freePerUser: v })} /></span>
            </label>
            <label className="block text-[13px] font-medium">
              {t("Усього гостьових звітів на день")}
              <span className="mt-1.5 block"><Num label={t("Усього гостьових звітів на день")} value={config.guest.dailyCap} onChange={(v) => setGuest({ dailyCap: v })} /></span>
            </label>
            <label className="block text-[13px] font-medium">
              {t("Повний звіт, $")}
              <span className="mt-1.5 block"><Num label={t("Повний звіт, $")} value={config.guest.fullReportUsd} step={0.01} onChange={(v) => setGuest({ fullReportUsd: v })} /></span>
            </label>
            <label className="block text-[13px] font-medium">
              {t("Повний звіт, zł")}
              <span className="mt-1.5 block"><Num label={t("Повний звіт, zł")} value={config.guest.fullReportPln} step={0.01} onChange={(v) => setGuest({ fullReportPln: v })} /></span>
            </label>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-display text-lg font-extrabold">{t("Оплата за авто")}</h2>
          <p className="mt-1 text-[13px] text-muted">{t("Для компаній у режимі «Оплата за авто». Рахунки створюються 1-го числа за попередній місяць; нова ціна діє з наступного рахунку.")}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="block text-[13px] font-medium">
              {t("$ за авто")}
              <span className="mt-1.5 block"><Num label={t("$ за авто")} value={config.perCar.usd} step={0.01} onChange={(v) => setConfig({ ...config, perCar: { ...config.perCar, usd: v } })} /></span>
            </label>
            <label className="block text-[13px] font-medium">
              {t("zł за авто")}
              <span className="mt-1.5 block"><Num label={t("zł за авто")} value={config.perCar.pln} step={0.01} onChange={(v) => setConfig({ ...config, perCar: { ...config.perCar, pln: v } })} /></span>
            </label>
            <label className="block text-[13px] font-medium">
              {t("Днів на оплату")}
              <span className="mt-1.5 block"><Num label={t("Днів на оплату")} value={config.perCar.dueDays} onChange={(v) => setConfig({ ...config, perCar: { ...config.perCar, dueDays: v } })} /></span>
            </label>
          </div>
        </section>
      </div>

      <div className="space-y-4">
        <section className="card p-5">
          <h2 className="font-display text-lg font-extrabold">{t("Способи оплати")}</h2>
          <ul className="mt-3 divide-y divide-base-300">
            {PROVIDERS.map((id) => (
              <li key={id} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <span className="block text-sm font-semibold">{PROVIDER_LABEL[id]}</span>
                  <span className={`text-[13px] font-semibold ${data.configured[id] ? "text-good" : "text-muted"}`}>{data.configured[id] ? t("Підключено") : t("Не підключено")}</span>
                </span>
                <input
                  type="checkbox"
                  className="toggle toggle-sm"
                  aria-label={t("Показувати компаніям: {v0}", { v0: PROVIDER_LABEL[id] })}
                  checked={config.providers[id]}
                  disabled={!data.configured[id]}
                  onChange={(e) => setConfig({ ...config, providers: { ...config.providers, [id]: e.target.checked } })}
                />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[13px] text-muted">{t("Ключі задаються під час розгортання. Перемикач — чи показувати спосіб компаніям.")}</p>
        </section>

        <section className="card p-5">
          <h2 className="font-display text-lg font-extrabold">{t("Реквізити для рахунків")}</h2>
          <div className="mt-3 space-y-3">
            {(
              [
                ["name", t("Назва постачальника"), 160],
                ["code", t("ЄДРПОУ або NIP"), 20],
                ["iban", "IBAN", 40],
                ["bank", t("Банк"), 120],
                ["address", t("Адреса"), 200],
                ["note", t("Примітка в рахунку"), 300],
              ] as [keyof SellerDetails, string, number][]
            ).map(([key, label, max]) => (
              <label key={key} className="block text-[13px] font-medium">
                {label}
                <input className="input mt-1.5 w-full" value={config.seller[key]} maxLength={max} onChange={(e) => setSeller({ [key]: e.target.value })} />
              </label>
            ))}
          </div>
        </section>

        {error && <Notice tone="bad">{error}</Notice>}
        <div className="flex justify-end">
          <Button onClick={save} disabled={busy}>
            {busy && <span className="loading loading-ring loading-sm" />} {t("Зберегти ціни")}
          </Button>
        </div>
      </div>
    </div>
  );
}
