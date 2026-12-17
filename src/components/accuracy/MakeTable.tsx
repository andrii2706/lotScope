import { biasText, pctText } from "@/lib/shared/accuracy";
import { fmtInt, t } from "@/lib/shared/i18n";
import type { AccuracyGroup } from "@/types/accuracy";

const MAX_ROWS = 15;

export function MakeTable({ groups }: { groups: AccuracyGroup[] }) {
  return (
    <section className="card p-5">
      <h2 className="font-display text-base font-bold">{t("За марками")}</h2>
      {groups.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{t("Немає даних за цей період.")}</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{t("Марка")}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{t("Звітів")}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{t("Медіанна похибка ШІ")}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{t("У межах ±25 %")}</th>
                <th scope="col" className="py-2 pl-3 text-right font-medium">{t("Схильність ШІ")}</th>
              </tr>
            </thead>
            <tbody>
              {groups.slice(0, MAX_ROWS).map((g) => (
                <tr key={g.key} className="border-b border-line last:border-b-0">
                  <th scope="row" className="py-2.5 pr-3 text-left font-semibold">
                    {g.label || t("Не вказано")}
                    {g.few && <span className="badge badge-xs ml-2 border-0 bg-base-content/10 font-medium text-base-content">{t("мало даних")}</span>}
                  </th>
                  <td className="px-3 py-2.5 text-right tabular-nums">{fmtInt(g.count)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{pctText(g.medianAbsPct)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{pctText(g.within25Pct)}</td>
                  <td className="py-2.5 pl-3 text-right">{biasText(g.biasPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
