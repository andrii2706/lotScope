"use client";

import { useEffect, useState } from "react";
import { Check, Clock, Download, Pencil, Plus } from "lucide-react";
import { Button, Loader, Notice, confirmDialog, toast } from "@/components/ui";
import { money } from "@/components/billing/BillingParts";
import { api } from "@/lib/client/api";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, fmtInt, t } from "@/lib/shared/i18n";
import type { ReferralTerms } from "@/types/billing";
import type { MoneySum, Partner, PartnersData } from "@/types/partners";

type Data = PartnersData & { terms: ReferralTerms };

interface PartnerForm {
  id: string;
  name: string;
  code: string;
  contact: string;
  commissionPct: string;
  active: boolean;
}

const sums = (list: MoneySum[]) => (list.length ? list.map((m) => money(m.amount, m.currency)).join(" · ") : "—");

const numIn = (v: string) => {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
    </div>
  );
}

export function PartnersPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [terms, setTerms] = useState<ReferralTerms | null>(null);
  const [form, setForm] = useState<PartnerForm | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    api<Data>("/api/admin/partners")
      .then((d) => {
        if (!alive) return;
        setData(d);
        setTerms(d.terms);
      })
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [version]);

  if (error && !data) return <Notice tone="bad">{error}</Notice>;
  if (!data || !terms) return <Loader />;

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError("");
    try {
      await fn();
      toast({ tone: "good", title: done });
      setVersion((v) => v + 1);
      return true;
    } catch (e) {
      setError(userMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const saveTerms = () => run(() => api("/api/admin/partners", { method: "PUT", body: { terms } }), t("Умови збережено."));
  const savePartner = async () => {
    if (!form) return;
    const ok = await run(() => api("/api/admin/partners", { body: { action: "save", ...form, commissionPct: numIn(form.commissionPct) } }), t("Партнера збережено."));
    if (ok) setForm(null);
  };
  const payout = async (p: Partner) => {
    const yes = await confirmDialog({ title: t("Позначити виплату"), message: t("Позначити, що {v0} отримав {v1}? Суми зникнуть із «До виплати».", { v0: p.name, v1: sums(p.owed) }), confirmLabel: t("Виплачено") });
    if (yes) await run(() => api("/api/admin/partners", { body: { action: "payout", id: p.id } }), t("Виплату позначено."));
  };
  const edit = (p?: Partner) =>
    setForm(p ? { id: p.id, name: p.name, code: p.code, contact: p.contact, commissionPct: String(p.commissionPct), active: p.active } : { id: "", name: "", code: "", contact: "", commissionPct: String(terms.partnerPct), active: true });
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const setTerm = (patch: Partial<ReferralTerms>) => setTerms({ ...terms, ...patch });

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label={t("Залучено компаній за 12 міс.")} value={fmtInt(data.stats.referred)} />
        <Tile label={t("З них уже платять")} value={fmtInt(data.stats.paying)} />
        <Tile label={t("Їхні оплати")} value={sums(data.stats.payments)} />
        <Tile label={t("Комісія до виплати")} value={sums(data.stats.owed)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:items-start">
        <section className="card p-5">
          <h2 className="font-display text-lg font-extrabold">{t("Умови")}</h2>
          <p className="mt-1 text-[13px] text-muted">{t("Діють для нових залучень. Уже залучені компанії зберігають умови, з якими прийшли.")}</p>
          <p className="mt-4 text-sm font-bold">{t("Компанія запрошує компанію")}</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className="block text-[13px] font-medium">
              {t("Знижка новій компанії на перший місяць, %")}
              <input type="number" min={0} max={100} className="input input-sm mt-1.5 w-full" value={terms.discountPct} onChange={(e) => setTerm({ discountPct: numIn(e.target.value) })} />
            </label>
            <label className="block text-[13px] font-medium">
              {t("Подарунок тій, що запросила, місяців")}
              <input type="number" min={0} max={12} className="input input-sm mt-1.5 w-full" value={terms.bonusMonths} onChange={(e) => setTerm({ bonusMonths: Math.floor(numIn(e.target.value)) })} />
            </label>
          </div>
          <p className="mt-4 text-sm font-bold">{t("Партнери: експедитори, брокери, агенти")}</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className="block text-[13px] font-medium">
              {t("Комісія за замовчуванням, %")}
              <input type="number" min={0} max={100} className="input input-sm mt-1.5 w-full" value={terms.partnerPct} onChange={(e) => setTerm({ partnerPct: numIn(e.target.value) })} />
            </label>
            <label className="block text-[13px] font-medium">
              {t("Скільки місяців рахується")}
              <input type="number" min={1} max={120} className="input input-sm mt-1.5 w-full" value={terms.months} onChange={(e) => setTerm({ months: Math.max(1, Math.floor(numIn(e.target.value))) })} />
            </label>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" className="checkbox checkbox-sm" checked={terms.partnerDiscount} onChange={(e) => setTerm({ partnerDiscount: e.target.checked })} />
            {t("Компанія від партнера теж отримує знижку на перший місяць")}
          </label>
          <div className="mt-4 flex justify-end">
            <Button onClick={saveTerms} disabled={busy}>
              {t("Зберегти умови")}
            </Button>
          </div>
        </section>

        <section className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-extrabold">{t("Партнери")}</h2>
            <div className="flex gap-2">
              <a href="/api/admin/partners?format=csv" className="btn btn-sm btn-ghost">
                <Download /> {t("CSV для виплат")}
              </a>
              <Button className="btn-sm" onClick={() => edit()}>
                <Plus /> {t("Додати партнера")}
              </Button>
            </div>
          </div>
          {form && (
            <div className="mt-4 grid gap-3 rounded-xl border border-base-300 p-4 sm:grid-cols-2">
              <label className="block text-[13px] font-medium">
                {t("Назва")}
                <input className="input input-sm mt-1.5 w-full" value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <label className="block text-[13px] font-medium">
                {t("Код для посилання")}
                <input className="input input-sm mt-1.5 w-full font-mono" value={form.code} maxLength={32} placeholder="kargo-east" onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })} />
              </label>
              <label className="block text-[13px] font-medium">
                {t("Контакт")}
                <input className="input input-sm mt-1.5 w-full" value={form.contact} maxLength={160} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
              </label>
              <label className="block text-[13px] font-medium">
                {t("Комісія, %")}
                <input type="number" min={0} max={100} className="input input-sm mt-1.5 w-full" value={form.commissionPct} onChange={(e) => setForm({ ...form, commissionPct: e.target.value })} />
              </label>
              {form.id && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="checkbox checkbox-sm" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                  {t("Активний: посилання працює")}
                </label>
              )}
              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button variant="secondary" className="btn-sm" onClick={() => setForm(null)} disabled={busy}>
                  {t("Скасувати")}
                </Button>
                <Button className="btn-sm" onClick={savePartner} disabled={busy || !form.name.trim() || !form.code.trim()}>
                  {t("Зберегти")}
                </Button>
              </div>
            </div>
          )}
          {data.partners.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{t("Партнерів ще немає. Додайте експедитора чи брокера, і він отримає своє посилання.")}</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>{t("Партнер")}</th>
                    <th>{t("Комісія")}</th>
                    <th>{t("Компаній")}</th>
                    <th>{t("Їхні оплати")}</th>
                    <th>{t("До виплати")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.partners.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <span className="block font-semibold">
                          {p.name} {!p.active && <span className="text-xs font-normal text-muted">· {t("вимкнено")}</span>}
                        </span>
                        <span className="block break-all font-mono text-xs text-muted">{`${origin}/login?partner=${p.code}`}</span>
                        {p.contact && <span className="block text-xs text-muted">{p.contact}</span>}
                      </td>
                      <td>{fmtInt(p.commissionPct)} %</td>
                      <td>{t("{v0} · платять {v1}", { v0: p.companies, v1: p.paying })}</td>
                      <td>{sums(p.payments)}</td>
                      <td className="font-semibold">{sums(p.owed)}</td>
                      <td className="whitespace-nowrap">
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => edit(p)} aria-label={t("Змінити партнера {v0}", { v0: p.name })}>
                          <Pencil />
                        </button>
                        {p.owed.length > 0 && (
                          <button type="button" className="btn btn-ghost btn-xs" onClick={() => payout(p)} disabled={busy}>
                            <Check /> {t("Виплачено")}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-[13px] text-muted">
            {t("Комісія рахується з кожної оплати залученої компанії протягом {v0} міс. від дати залучення. Гроші партнеру ви переказуєте самі й позначаєте тут.", { v0: terms.months })}
          </p>
        </section>
      </div>

      <section className="card p-5">
        <h2 className="font-display text-lg font-extrabold">{t("Залучені компанії")}</h2>
        {data.companies.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t("Поки немає. Звідки прийшла компанія, обирається під час створення компанії або на її сторінці.")}</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>{t("Компанія")}</th>
                  <th>{t("Звідки")}</th>
                  <th>{t("Залучена")}</th>
                  <th>{t("Перша оплата")}</th>
                  <th>{t("Знижка")}</th>
                  <th>{t("Подарунок")}</th>
                  <th>{t("Оплати")}</th>
                  <th>{t("Комісія")}</th>
                </tr>
              </thead>
              <tbody>
                {data.companies.map((c) => (
                  <tr key={c.id}>
                    <td className="font-semibold">
                      <a href={`/admin/company/${c.id}`} className="link link-hover">
                        {c.name}
                      </a>
                    </td>
                    <td>{c.kind === "partner" ? t("партнер {v0}", { v0: c.source }) : t("код компанії {v0}", { v0: c.source })}</td>
                    <td>{fmtDate(c.at)}</td>
                    <td>
                      {c.firstPaidAt ? (
                        fmtDate(c.firstPaidAt)
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-warn">
                          <Clock className="size-3.5" /> {t("ще не платила")}
                        </span>
                      )}
                    </td>
                    <td>{c.discount ? `−${money(c.discount.amount, c.discount.currency)}` : "—"}</td>
                    <td>
                      {c.bonus === "auto"
                        ? t("нараховано для {v0}", { v0: c.bonusTo })
                        : c.bonus === "manual"
                          ? t("нарахувати вручну для {v0}", { v0: c.bonusTo })
                          : "—"}
                    </td>
                    <td>{sums(c.payments)}</td>
                    <td>
                      {sums(c.commission)}
                      {c.commission.length > 0 && <span className="block text-xs text-muted">{c.commissionPaid ? t("виплачено") : t("до виплати")}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {error && <Notice tone="bad">{error}</Notice>}
    </div>
  );
}
