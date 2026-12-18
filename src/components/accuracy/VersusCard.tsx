import { biasText, pctText } from "@/lib/shared/accuracy";
import { fmtInt, t } from "@/lib/shared/i18n";
import type { AccuracyReport, ErrorStats } from "@/types/accuracy";

export function VersusCard({ versus }: { versus: AccuracyReport["versus"] }) {
  const rows: { label: string; value: (s: ErrorStats) => string }[] = [
    { label: t("Медіанна похибка"), value: (s) => pctText(s.medianAbsPct) },
    { label: t("У межах ±25 %"), value: (s) => pctText(s.within25Pct) },
    { label: t("У межах ±40 %"), value: (s) => pctText(s.within40Pct) },
    { label: t("Схильність"), value: (s) => biasText(s.biasPct) },
  ];
  const gain = versus.ai.medianAbsPct !== null && versus.expert.medianAbsPct !== null ? Math.round(versus.ai.medianAbsPct - versus.expert.medianAbsPct) : null;
  return (
    <section className="card p-5">
      <h2 className="font-display text-base font-bold">{t("ШІ проти експерта")}</h2>
      <p className="mt-1 text-sm text-muted">{t("Лише звіти, де є і оцінка ШІ, і оцінка експерта СТО: {v0}", { v0: fmtInt(versus.count) })}</p>
      {versus.count === 0 ? (
        <p className="mt-4 text-sm text-muted">{t("Поки немає звітів з оцінкою експерта і фактичною вартістю.")}</p>
      ) : (
        <>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{t("Показник")}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{t("ШІ")}</th>
                <th scope="col" className="py-2 pl-3 text-right font-medium">{t("Експерт")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-b border-line last:border-b-0">
                  <th scope="row" className="py-2.5 pr-3 text-left font-medium">{r.label}</th>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.value(versus.ai)}</td>
                  <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">{r.value(versus.expert)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {gain !== null && gain > 0 && (
            <p className="mt-3 rounded-xl bg-panel2 px-3.5 py-2.5 text-sm">{t("Поправки експерта зменшили медіанну похибку на {v0} п.п. Нові поправки враховуються в кожному наступному аналізі.", { v0: gain })}</p>
          )}
        </>
      )}
    </section>
  );
}
