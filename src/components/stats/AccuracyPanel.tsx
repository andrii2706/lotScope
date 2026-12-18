"use client";

import Link from "next/link";
import { ArrowRight, Crosshair } from "lucide-react";
import { accuracySummary } from "@/lib/shared/accuracy";
import { usd } from "@/lib/shared/calc";
import { fmtInt, t } from "@/lib/shared/i18n";
import type { Report } from "@/types/report";

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n)} %`);
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n))} %`;

export function AccuracyPanel({ reports, compact = false }: { reports: Report[]; compact?: boolean }) {
  const done = reports.filter((r) => !r.status);
  const live = done.filter((r) => !r.demo);
  const s = accuracySummary(live.length ? live : done);
  return (
    <section className="card mb-6 p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Crosshair className="size-4 text-muted" /> {t("Точність оцінки ремонту")}
        </h2>
        {compact && (
          <Link href="/accuracy" className="btn btn-ghost btn-sm">
            {t("Детальніше")} <ArrowRight className="size-4" />
          </Link>
        )}
      </div>
      {s.count === 0 ? (
        <p className="text-sm text-muted">{t("Поки немає даних. Коли авто відремонтують, внесіть фактичну вартість у звіті (блок «Фактичний ремонт»), і тут з'явиться, наскільки точно оцінюють ШІ та експерт.")}</p>
      ) : (
        <>
          <p className="mb-4 text-xs text-muted">{t("За звітами з внесеною фактичною вартістю: {v0}", { v0: s.count })}</p>
          <dl className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-xl bg-panel2 px-3.5 py-3">
              <dt className="text-xs font-medium text-muted">{t("ШІ: середня похибка")}</dt>
              <dd className="mt-0.5 text-xl font-bold">{pct(s.aiMeanAbsPct)}</dd>
            </div>
            <div className="rounded-xl bg-panel2 px-3.5 py-3">
              <dt className="text-xs font-medium text-muted">{t("ШІ: факт у вилці")}</dt>
              <dd className="mt-0.5 text-xl font-bold">{pct(s.aiInRangePct)}</dd>
            </div>
            <div className="rounded-xl bg-panel2 px-3.5 py-3">
              <dt className="text-xs font-medium text-muted">{t("ШІ: схильність")}</dt>
              <dd className="mt-0.5 text-xl font-bold">{s.aiBiasPct === null ? "—" : s.aiBiasPct > 3 ? t("завищує") : s.aiBiasPct < -3 ? t("занижує") : t("точно")}</dd>
              {s.aiBiasPct !== null && <dd className="text-xs text-faint">{signed(s.aiBiasPct)}</dd>}
            </div>
            <div className="rounded-xl bg-panel2 px-3.5 py-3">
              <dt className="text-xs font-medium text-muted">{t("Експерт: середня похибка")}</dt>
              <dd className="mt-0.5 text-xl font-bold">{pct(s.expertMeanAbsPct)}</dd>
              <dd className="text-xs text-faint">{t("звітів з оцінкою: {v0}", { v0: fmtInt(s.expertCount) })}</dd>
            </div>
          </dl>
          {!compact && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="py-2 pr-3 font-medium">{t("Авто")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("Факт")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("ШІ")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("Експерт")}</th>
                </tr>
              </thead>
              <tbody>
                {s.rows.slice(0, 10).map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-b-0">
                    <td className="py-2 pr-3">
                      <Link href={`/report/${r.id}`} className="font-semibold hover:underline">
                        {r.title}
                      </Link>
                      {r.authorName && <span className="block text-xs text-muted">{r.authorName}</span>}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{usd(r.actualUsd)}</td>
                    <td className={`px-3 py-2 text-right tabular-nums ${Math.abs(r.aiErrorPct) <= 15 ? "text-good" : Math.abs(r.aiErrorPct) <= 35 ? "text-warn" : "text-bad"}`}>{signed(r.aiErrorPct)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.expertErrorPct === null ? "—" : signed(r.expertErrorPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </>
      )}
    </section>
  );
}
