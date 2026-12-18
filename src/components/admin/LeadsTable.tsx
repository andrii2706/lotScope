"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Loader, Notice } from "@/components/ui";
import { api } from "@/lib/client/api";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, fmtInt, t } from "@/lib/shared/i18n";
import type { LeadsData } from "@/types/guest";

export function LeadsTable() {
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
          <h2 className="font-display text-lg font-extrabold">{t("Ліди з Telegram")}</h2>
          <a href="/api/admin/leads?format=csv" className="btn btn-sm btn-ghost">
            <Download /> CSV
          </a>
        </div>
        {data.leads.length === 0 ? (
          <p className="text-sm text-muted">{t("Лідів ще немає. Вони з'являються, коли гість натискає «Демо для компанії» або платить за повний звіт.")}</p>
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
                </tr>
              </thead>
              <tbody>
                {data.leads.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap">{fmtDate(l.createdAt)}</td>
                    <td>
                      {l.name || "—"}
                      {l.username && <span className="block text-xs text-muted">@{l.username}</span>}
                    </td>
                    <td>{l.contact || "—"}</td>
                    <td>
                      <span className={`badge badge-sm ${l.kind === "paid" ? "bg-good/15 text-good" : "bg-info/15 text-info"}`}>{l.kind === "paid" ? t("Купив повний звіт") : t("Демо для компанії")}</span>
                    </td>
                    <td>{fmtInt(l.reports)}</td>
                    <td>{l.ref || "—"}</td>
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
