import { FEW_REPORTS, pctText } from "@/lib/shared/accuracy";
import { fmtInt, t } from "@/lib/shared/i18n";
import { damageText } from "@/lib/shared/lotText";
import type { AccuracyGroup } from "@/types/accuracy";

const MAX_ROWS = 10;

export function DamageCard({ groups }: { groups: AccuracyGroup[] }) {
  const shown = groups.slice(0, MAX_ROWS);
  const max = Math.max(1, ...shown.map((g) => g.medianAbsPct ?? 0));
  return (
    <section className="card p-5">
      <h2 className="font-display text-base font-bold">{t("Похибка за типом пошкодження")}</h2>
      <p className="mt-1 text-sm text-muted">{t("Медіанна похибка ШІ · кількість звітів")}</p>
      {shown.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{t("Немає даних за цей період.")}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {shown.map((g) => (
            <li key={g.key} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
              <span className="truncate" title={g.label}>
                {damageText(g.label) || t("Не вказано")}
              </span>
              <span className="h-2 overflow-hidden rounded-full bg-panel2">
                <span className="block h-full rounded-full" style={{ width: `${((g.medianAbsPct ?? 0) / max) * 100}%`, background: "var(--series-1)" }} />
              </span>
              <span className="flex items-center gap-2 text-right tabular-nums">
                {g.few && <span className="badge badge-xs border-0 bg-base-content/10 text-base-content">{t("мало даних")}</span>}
                <span className="font-semibold">{pctText(g.medianAbsPct)}</span>
                <span className="text-xs text-muted">· {fmtInt(g.count)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted">{t("Групи, де менше {v0} звітів, позначено «мало даних»: їхній висновок ненадійний.", { v0: FEW_REPORTS })}</p>
    </section>
  );
}
