"use client";

import { ArrowLeft, CarFront, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, type ReactNode } from "react";
import { PageHeader, Select } from "@/components/ui";
import { useCostSettings } from "@/lib/client/rates";
import { useHydrated, useReports } from "@/lib/client/store";
import { calculate, money, moneyRange, usd } from "@/lib/shared/calc";
import { compareBest, type CompareDir } from "@/lib/shared/compare";
import { mainRisk } from "@/lib/shared/decision";
import { AIRBAG, LEVEL, TONE_BG, TONE_TEXT, VERDICT, lotTitle } from "@/lib/shared/labels";
import { NOT_ACTUAL_MILES, mileageShort, titleInfo } from "@/lib/shared/lotText";
import { fmtDate, t } from "@/lib/shared/i18n";
import type { CostResult } from "@/types/pricing";
import type { Report } from "@/types/report";

const MAX = 4;
const VERDICT_RANK = { buy: 3, caution: 2, avoid: 1 } as const;
const LEVEL_RANK = { low: 1, medium: 2, high: 3 } as const;

interface Item {
  report: Report;
  cost: CostResult;
}

interface Row {
  label: string;
  dir: CompareDir;
  value: (i: Item) => number | null;
  render: (i: Item) => ReactNode;
}

const km = (r: Report) => (r.lot.mileage > NOT_ACTUAL_MILES ? (r.lot.mileageUnit === "mi" ? r.lot.mileage * 1.609 : r.lot.mileage) : null);

function ComparePage() {
  const params = useSearchParams();
  const router = useRouter();
  const hydrated = useHydrated();
  const reports = useReports();
  const settings = useCostSettings();
  const ids = useMemo(() => [...new Set((params.get("ids") ?? "").split(",").filter(Boolean))].slice(0, MAX), [params]);
  const items: Item[] = useMemo(
    () =>
      ids
        .map((id) => reports.find((r) => r.id === id && !r.status))
        .filter((r): r is Report => Boolean(r))
        .map((report) => ({ report, cost: calculate(report.lot, settings, report.overrides, { min: report.analysis.repairMinUsd, max: report.analysis.repairMaxUsd }) })),
    [ids, reports, settings],
  );

  const go = (next: string[]) => router.replace(next.length ? `/compare?ids=${next.join(",")}` : "/compare");
  const options = reports
    .filter((r) => !r.status && !ids.includes(r.id))
    .slice(0, 80)
    .map((r) => ({ value: r.id, label: `${lotTitle(r.lot)}${r.lot.lotNumber ? ` · ${r.lot.lotNumber}` : ""} · ${fmtDate(r.createdAt, { day: "numeric", month: "short" })}` }));

  const rows: Row[] = [
    {
      label: t("Висновок"),
      dir: "max",
      value: (i) => VERDICT_RANK[i.report.analysis.verdict] ?? 2,
      render: (i) => {
        const v = VERDICT[i.report.analysis.verdict] ?? VERDICT.caution;
        return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE_BG[v.tone]} ${TONE_TEXT[v.tone]}`}>{v.label}</span>;
      },
    },
    { label: t("Оцінка стану"), dir: "max", value: (i) => i.report.analysis.conditionScore, render: (i) => `${i.report.analysis.conditionScore} / 100` },
    { label: t("Під ключ"), dir: "min", value: (i) => i.cost.totalMidUsd, render: (i) => moneyRange(i.cost.totalMinUsd, i.cost.totalMaxUsd, i.cost) },
    { label: t("Ставка зараз"), dir: "none", value: () => null, render: (i) => ((i.report.overrides.bidUsd ?? i.report.lot.bidUsd) > 0 ? usd(i.report.overrides.bidUsd ?? i.report.lot.bidUsd) : "—") },
    {
      label: t("Макс. ставка"),
      dir: "max",
      value: (i) => (i.cost.marketPriceUsd > 0 ? (i.cost.maxBidUsd ?? 0) : null),
      render: (i) => (i.cost.marketPriceUsd > 0 ? (i.cost.maxBidUsd ? usd(i.cost.maxBidUsd) : t("Недосяжно")) : "—"),
    },
    { label: t("Ринок"), dir: "none", value: () => null, render: (i) => (i.cost.marketPriceUsd > 0 ? money(i.cost.marketPriceUsd, i.cost) : "—") },
    {
      label: t("Вигода"),
      dir: "max",
      value: (i) => (i.cost.marketPriceUsd > 0 ? i.cost.savingsUsd : null),
      render: (i) => (i.cost.marketPriceUsd > 0 ? `${money(i.cost.savingsUsd, i.cost)} · ${i.cost.savingsPct.toFixed(0)} %` : "—"),
    },
    { label: t("Ремонт"), dir: "min", value: (i) => (i.cost.repairMinUsd + i.cost.repairMaxUsd) / 2, render: (i) => moneyRange(i.cost.repairMinUsd, i.cost.repairMaxUsd, i.cost) },
    { label: t("Ризик для силової структури"), dir: "min", value: (i) => LEVEL_RANK[i.report.analysis.structuralRisk] ?? 2, render: (i) => <span className="first-letter:uppercase">{LEVEL[i.report.analysis.structuralRisk]}</span> },
    { label: t("Подушки за фото"), dir: "none", value: () => null, render: (i) => <span className="first-letter:uppercase">{AIRBAG[i.report.analysis.airbagAssessment]}</span> },
    { label: t("Пробіг"), dir: "min", value: (i) => km(i.report), render: (i) => mileageShort(i.report.lot) || "—" },
    { label: t("Документ"), dir: "none", value: () => null, render: (i) => titleInfo(i.report.lot.titleType)?.label || "—" },
    { label: t("Ризиків знайдено"), dir: "min", value: (i) => i.report.analysis.redFlags.length, render: (i) => String(i.report.analysis.redFlags.length) },
    { label: t("Головний ризик"), dir: "none", value: () => null, render: (i) => <span className="text-[13px] leading-snug text-muted">{mainRisk(i.report).text}</span> },
  ];

  return (
    <div>
      <Link href="/history" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink">
        <ArrowLeft className="size-4" /> {t("Усі звіти")}
      </Link>
      <div className="mt-3">
        <PageHeader
          title={t("Порівняння лотів")}
          description={t("Від 2 до 4 звітів поруч. Найкраще значення в кожному рядку підсвічено.")}
          action={
            ids.length < MAX && options.length > 0 ? (
              <div className="w-72 max-w-full">
                <Select value={"" as string} onChange={(id) => id && go([...ids, id])} options={options} placeholder={t("Додати звіт")} label={t("Додати звіт")} />
              </div>
            ) : undefined
          }
        />
      </div>
      {!hydrated ? (
        <p className="text-sm text-muted">{t("Завантажую…")}</p>
      ) : items.length < 2 ? (
        <div className="card mx-auto max-w-lg px-6 py-12 text-center">
          <span className="mx-auto mb-4 grid size-12 place-items-center rounded-xl bg-panel2 text-muted">
            <Plus className="size-6" />
          </span>
          <p className="text-lg font-semibold">{t("Оберіть щонайменше два звіти")}</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{t("Додайте звіти через поле вгорі або відмітьте їх у списку звітів і натисніть «Порівняти».")}</p>
          <Link href="/history" className="mt-5 inline-block text-sm font-semibold text-accent-text hover:underline">
            {t("Перейти до звітів")}
          </Link>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] table-fixed text-sm">
            <colgroup>
              <col className="w-40 sm:w-48" />
              {items.map((i) => (
                <col key={i.report.id} />
              ))}
            </colgroup>
            <thead>
              <tr className="border-b border-line align-top">
                <th className="sticky left-0 z-10 bg-surface px-4 py-3 text-left text-xs font-medium text-muted">{t("Лот")}</th>
                {items.map((i) => (
                  <th key={i.report.id} className="px-3 py-3 text-left font-normal">
                    <div className="relative">
                      <Link href={`/report/${i.report.id}`} className="block overflow-hidden rounded-lg bg-panel2">
                        {i.report.photos[0] ? (
                          <img src={i.report.photos[0]} alt="" className="aspect-[4/3] w-full object-cover" />
                        ) : (
                          <span className="grid aspect-[4/3] place-items-center text-faint">
                            <CarFront className="size-10" strokeWidth={1.3} />
                          </span>
                        )}
                      </Link>
                      <button
                        type="button"
                        onClick={() => go(ids.filter((id) => id !== i.report.id))}
                        aria-label={t("Прибрати з порівняння")}
                        className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-md bg-scrim text-white hover:bg-black/80"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                    <Link href={`/report/${i.report.id}`} className="mt-2 block font-semibold leading-snug hover:underline">
                      {lotTitle(i.report.lot)}
                    </Link>
                    <span className="block text-xs text-muted">
                      {[i.report.lot.auction !== "Other" ? i.report.lot.auction : "", i.report.lot.lotNumber].filter(Boolean).join(" · ") || fmtDate(i.report.createdAt, { day: "numeric", month: "short" })}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const best = compareBest(items.map(row.value), row.dir);
                return (
                  <tr key={row.label} className="border-b border-line last:border-b-0 align-top">
                    <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-3 text-left text-xs font-medium text-muted">
                      {row.label}
                    </th>
                    {items.map((i, idx) => (
                      <td key={i.report.id} className={`px-3 py-3 font-semibold ${best.has(idx) ? "bg-good-bg text-good" : ""}`}>
                        {row.render(i)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">{t("Завантажую…")}</p>}>
      <ComparePage />
    </Suspense>
  );
}
