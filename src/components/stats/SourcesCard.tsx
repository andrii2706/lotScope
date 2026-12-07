"use client";

import { usd } from "@/lib/shared/calc";
import { fmtInt, t } from "@/lib/shared/i18n";
import { SOURCE_LABEL, type SourceRow } from "@/lib/shared/sources";

export function SourcesCard({ rows }: { rows: SourceRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.clients));
  return (
    <section className="card mb-5 overflow-hidden" aria-labelledby="sources-title">
      <header className="border-b border-base-300 px-5 py-4">
        <h2 id="sources-title" className="font-semibold">
          {t("Звідки приходять клієнти")}
        </h2>
        <p className="text-xs text-muted">{t("Нові клієнти за період за джерелом і скільки з них купили")}</p>
      </header>
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted">{t("За період нових клієнтів немає. Позначайте в картці клієнта, звідки він прийшов.")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table min-w-[640px]">
            <thead>
              <tr>
                <th>{t("Джерело")}</th>
                <th className="w-[34%]">{t("Нових клієнтів")}</th>
                <th className="text-right">{t("Купили")}</th>
                <th className="text-right">{t("Відмовились")}</th>
                <th className="text-right">{t("Конверсія")}</th>
                <th className="text-right">{t("Сума угод")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.source}>
                  <td className="font-semibold">{SOURCE_LABEL[r.source]}</td>
                  <td>
                    <span className="flex items-center gap-2">
                      <progress className="progress progress-primary h-2 w-full max-w-48" value={r.clients} max={max} aria-hidden />
                      <span className="w-8 text-right font-semibold">{fmtInt(r.clients)}</span>
                    </span>
                  </td>
                  <td className="text-right font-semibold text-success">{fmtInt(r.bought)}</td>
                  <td className="text-right">{fmtInt(r.lost)}</td>
                  <td className="text-right">{r.clients ? `${Math.round((r.bought / r.clients) * 100)} %` : "—"}</td>
                  <td className="text-right">{r.revenueUsd ? usd(r.revenueUsd) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
