"use client";

import { useEffect, useState } from "react";
import { Building2, Download } from "lucide-react";
import { Loader, Notice } from "@/components/ui";
import { api } from "@/lib/client/api";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, fmtInt, t } from "@/lib/shared/i18n";
import type { Lead, LeadsData } from "@/types/guest";

const KIND_LABEL = (kind: Lead["kind"]) => (kind === "paid" ? t("Купив повний звіт") : kind === "access" ? t("Заявка на доступ") : t("Демо для компанії"));
const KIND_TONE: Record<Lead["kind"], string> = { paid: "bg-good/15 text-good", access: "bg-primary/15 text-primary", demo: "bg-info/15 text-info" };

export function LeadsTable({ onCreate }: { onCreate?: (lead: Lead) => void }) {
  const [data, setData] = useState<LeadsData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    api<LeadsData>("/api/admin/leads")
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <Loader />;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="card p-4">
          <p className="text-[13px] font-medium text-muted">{t("Гостьових звітів сьогодні")}</p>
          <p className="mt-1 font-display text-2xl font-semibold">{fmtInt(data.stats.today)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[13px] font-medium text-muted">{t("Гостьових звітів за 30 днів")}</p>
          <p className="mt-1 font-display text-2xl font-semibold">{fmtInt(data.stats.reports30)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[13px] font-medium text-muted">{t("Оплачених повних звітів")}</p>
          <p className="mt-1 font-display text-2xl font-semibold">{fmtInt(data.stats.paid30)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[13px] font-medium text-muted">{t("Лідів за 30 днів")}</p>
          <p className="mt-1 font-display text-2xl font-semibold">{fmtInt(data.stats.leads30)}</p>
        </div>
      </div>
      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold">{t("Ліди")}</h2>
          <a href="/api/admin/leads?format=csv" className="btn btn-sm btn-ghost">
            <Download /> CSV
          </a>
        </div>
        {data.leads.length === 0 ? (
          <p className="text-sm text-muted">{t("Лідів ще немає. Вони з'являються, коли гість у Telegram натискає «Демо для компанії» чи платить за повний звіт, або коли компанія залишає заявку на сторінці входу.")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>{t("Дата")}</th>
                  <th>{t("Хто")}</th>
                  <th>{t("Контакт")}</th>
                  <th>{t("Що хоче")}</th>
                  <th>{t("Звітів")}</th>
                  <th>{t("Звідки")}</th>
                  {onCreate && <th />}
                </tr>
              </thead>
              <tbody>
                {data.leads.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap">{fmtDate(l.createdAt)}</td>
                    <td>
                      {l.company && <span className="block font-semibold">{l.company}</span>}
                      {l.name || "—"}
                      {l.username && <span className="block text-xs text-muted">@{l.username}</span>}
                    </td>
                    <td>{l.contact || "—"}</td>
                    <td>
                      <span className={`badge badge-sm ${KIND_TONE[l.kind]}`}>{KIND_LABEL(l.kind)}</span>
                    </td>
                    <td>{fmtInt(l.reports)}</td>
                    <td>{l.ref || "—"}</td>
                    {onCreate && (
                      <td>
                        {l.kind !== "paid" && (
                          <button type="button" className="btn btn-ghost btn-xs" onClick={() => onCreate(l)}>
                            <Building2 /> {t("Створити компанію")}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
