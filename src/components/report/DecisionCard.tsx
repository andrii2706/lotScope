import { Flag, Gauge, Target, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { money, moneyRange, usd } from "@/lib/shared/calc";
import { decide } from "@/lib/shared/decision";
import { TONE_BG, TONE_TEXT, VERDICT } from "@/lib/shared/labels";
import type { CostResult } from "@/types/pricing";
import type { Report } from "@/types/report";
import { t } from "@/lib/shared/i18n";

export function DecisionCard({ report, cost, client, print, stacked }: { report: Report; cost: CostResult; client?: boolean; print?: boolean; stacked?: boolean }) {
  const verdict = VERDICT[report.analysis.verdict] ?? VERDICT.caution;
  const d = decide(report, cost);
  const hasMarket = cost.marketPriceUsd > 0;
  const cells: { icon: ReactNode; label: string; value: string; tone?: "good" | "warn" | "bad" }[] = [
    { icon: <Flag className="size-3.5" />, label: t("Висновок"), value: verdict.label, tone: verdict.tone },
    { icon: <Gauge className="size-3.5" />, label: t("Під ключ"), value: moneyRange(cost.totalMinUsd, cost.totalMaxUsd, cost) },
    client
      ? {
          icon: <Target className="size-3.5" />,
          label: t("Вигода"),
          value: hasMarket ? money(Math.max(0, cost.savingsUsd), cost) : "—",
          tone: hasMarket ? (cost.savingsUsd > 0 ? "good" : "bad") : undefined,
        }
      : {
          icon: <Target className="size-3.5" />,
          label: t("Макс. ставка"),
          value: hasMarket ? (cost.maxBidUsd ? usd(cost.maxBidUsd) : t("Недосяжно")) : "—",
          tone: hasMarket && !cost.maxBidUsd ? "bad" : undefined,
        },
    { icon: <TriangleAlert className="size-3.5" />, label: t("Головний ризик"), value: d.risk, tone: d.riskTone === "good" ? undefined : d.riskTone },
  ];
  return (
    <section aria-label={t("Рішення за 5 секунд")} className={`avoid-break ${print ? "mt-5" : stacked ? "rise" : "rise mb-5"} overflow-hidden rounded-2xl border border-line bg-surface`}>
      <div className={stacked ? "grid grid-cols-2" : "grid grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,0.8fr))_minmax(0,1.6fr)]"}>
        {(stacked ? cells.slice(3) : cells).map((c, n) => {
          const i = stacked ? 3 : n;
          return (
          <div
            key={c.label}
            className={stacked ? "col-span-2 min-w-0 px-4 py-3.5" : `min-w-0 px-4 py-3.5 ${i % 2 === 1 ? "border-l border-line" : ""} ${i > 1 ? "border-t border-line lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}
          >
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
              {c.icon} {c.label}
            </p>
            <p className={`mt-1 text-[15px] font-semibold leading-snug ${i === 3 ? "line-clamp-2" : "truncate"} ${c.tone ? TONE_TEXT[c.tone] : ""}`} title={c.value}>
              {c.value}
            </p>
          </div>
          );
        })}
      </div>
      {!client && (
        <p className={`flex items-center gap-2 border-t border-line px-4 py-2.5 text-sm font-semibold ${TONE_BG[d.nextTone]} ${TONE_TEXT[d.nextTone]}`}>
          <span className="text-xs font-medium uppercase tracking-wider opacity-80">{t("Що робити")}</span>
          <span className="min-w-0">{d.next}</span>
        </p>
      )}
    </section>
  );
}
