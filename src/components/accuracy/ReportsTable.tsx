import Link from "next/link";
import { ErrorChip } from "@/components/accuracy/ErrorChip";
import { money, moneyRange, type Money } from "@/lib/shared/calc";
import { fmtDate, fmtInt, t } from "@/lib/shared/i18n";
import { damageText } from "@/lib/shared/lotText";
import type { AccuracyRow } from "@/types/accuracy";

const PAGE = 50;

export function ReportsTable({ rows, money: m }: { rows: AccuracyRow[]; money: Money }) {
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-base font-bold">{t("Звіти з фактичною вартістю")}</h2>
        <span className="text-sm text-muted">{rows.length > PAGE ? t("показано {v0} з {v1} · решта в CSV", { v0: fmtInt(PAGE), v1: fmtInt(rows.length) }) : t("звітів: {v0} · нові спершу", { v0: fmtInt(rows.length) })}</span>
      </div>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{t("Немає даних за цей період.")}</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{t("Авто")}</th>
                <th scope="col" className="px-3 py-2 font-medium">{t("Менеджер")}</th>
                <th scope="col" className="px-3 py-2 font-medium">{t("Пошкодження")}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{t("Оцінка ШІ")}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{t("Експерт")}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{t("Факт")}</th>
                <th scope="col" className="py-2 pl-3 font-medium">{t("Похибка ШІ")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, PAGE).map((r) => (
                <tr key={r.id} className="border-b border-line last:border-b-0">
                  <td className="py-2.5 pr-3">
                    <Link href={`/report/${r.id}`} className="font-semibold hover:underline">
                      {r.title}
                    </Link>
                    {r.at && <span className="block text-xs text-muted">{t("внесено {v0}", { v0: fmtDate(r.at, { day: "numeric", month: "short", year: "numeric" }) })}</span>}
                  </td>
                  <td className="px-3 py-2.5">{r.authorName || "—"}</td>
                  <td className="px-3 py-2.5">{damageText(r.damage) || "—"}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{moneyRange(r.aiMinUsd, r.aiMaxUsd, m)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.expertMinUsd !== null && r.expertMaxUsd !== null ? moneyRange(r.expertMinUsd, r.expertMaxUsd, m) : "—"}</td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{money(r.actualUsd, m)}</td>
                  <td className="py-2.5 pl-3">
                    <ErrorChip row={r} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">{t("Похибка = середина вилки ШІ проти факту. «У вилці» = факт між мінімумом і максимумом оцінки.")}</p>
    </section>
  );
}
