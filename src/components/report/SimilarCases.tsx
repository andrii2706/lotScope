"use client";

import { History } from "lucide-react";
import Link from "next/link";
import { money, moneyRange, type Money } from "@/lib/shared/calc";
import { fmtDate, fmtInt, t } from "@/lib/shared/i18n";
import { damageText } from "@/lib/shared/lotText";
import { similarDiffUsd, similarWithin } from "@/lib/shared/similar";
import type { SimilarCaseView, SimilarData } from "@/types/similar";

const factText = (c: SimilarCaseView, m: Money) => (c.fact.minUsd === c.fact.maxUsd ? money(c.fact.minUsd, m) : moneyRange(c.fact.minUsd, c.fact.maxUsd, m));

const damageOf = (c: SimilarCaseView) => [damageText(c.damage), c.parts.join(", ")].filter(Boolean).join(" · ");

export function SimilarCases({ data, money: m, repair, canApply, onApply }: { data: SimilarData; money: Money; repair: { min: number; max: number }; canApply: boolean; onApply: (minUsd: number, maxUsd: number) => void }) {
  const s = data.summary;
  if (!s) return null;
  const diff = similarDiffUsd(s.medianUsd, repair);
  const tone = similarWithin(s.medianUsd, repair) ? "good" : "warn";
  const title = data.cases[0]?.title.replace(/^\d+\s+/, "") ?? "";

  return (
    <section className="mt-8 scroll-mt-24" aria-labelledby="similar-title">
      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="similar-title" className="flex items-center gap-2 text-lg font-bold">
              <History className="size-5 text-muted" /> {t("Ваші схожі випадки")}
            </h2>
            <p className="mt-1 text-sm text-muted">{t("{v0} авто вашої компанії: {v1}, та сама зона удару, схожі деталі. Дані бачить лише ваша компанія.", { v0: fmtInt(s.count), v1: title })}</p>
          </div>
          <span className="badge badge-soft shrink-0 font-semibold">{t("тільки «Для себе»")}</span>
        </div>

        <dl className="mt-4 grid gap-2.5 sm:grid-cols-3">
          <div className="rounded-xl bg-panel2 px-3.5 py-3">
            <dt className="text-xs font-semibold text-muted">{t("Оцінка цього звіту")}</dt>
            <dd className="mt-1 text-lg font-bold">{moneyRange(repair.min, repair.max, m)}</dd>
          </div>
          <div className="rounded-xl bg-panel2 px-3.5 py-3">
            <dt className="text-xs font-semibold text-muted">{s.actualCount === s.count ? t("Ваш фактичний ремонт (медіана)") : t("Ваш ремонт (медіана)")}</dt>
            <dd className="mt-1 text-lg font-bold">{money(s.medianUsd, m)}</dd>
            <dd className="text-xs text-muted">{t("розкид {v0}", { v0: moneyRange(s.lowUsd, s.highUsd, m) })}</dd>
          </div>
          <div className={`rounded-xl px-3.5 py-3 ${tone === "good" ? "bg-good-bg text-good" : "bg-warn-bg text-warn"}`}>
            <dt className="text-xs font-semibold">{t("Різниця")}</dt>
            <dd className="mt-1 text-lg font-bold">{diff === 0 ? money(0, m) : `${diff > 0 ? "+" : "−"} ${money(Math.abs(diff), m)}`}</dd>
            <dd className="text-xs">{tone === "good" ? t("оцінка збігається з вашим досвідом") : diff > 0 ? t("ваш ремонт зазвичай дорожчий") : t("ваш ремонт зазвичай дешевший")}</dd>
          </div>
        </dl>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th className="py-2 pr-3 font-semibold">{t("Авто")}</th>
                <th className="py-2 pr-3 font-semibold">{t("Пошкодження")}</th>
                <th className="py-2 pr-3 font-semibold">{t("Оцінка")}</th>
                <th className="py-2 pr-3 font-semibold">{t("Факт")}</th>
                <th className="py-2 font-semibold">{t("Звідки факт")}</th>
              </tr>
            </thead>
            <tbody>
              {data.cases.map((c) => (
                <tr key={c.id} className="border-b border-line last:border-b-0 align-top">
                  <td className="py-2.5 pr-3">
                    {c.open ? (
                      <Link href={`/report/${c.id}`} className="font-semibold text-accent-text hover:underline">
                        {c.title}
                      </Link>
                    ) : (
                      <span className="font-semibold">{c.title}</span>
                    )}
                    <span className="block text-xs text-muted">{fmtDate(c.factAt, { month: "long", year: "numeric" })}</span>
                  </td>
                  <td className="py-2.5 pr-3">{damageOf(c) || "—"}</td>
                  <td className="whitespace-nowrap py-2.5 pr-3">{moneyRange(c.estimateMinUsd, c.estimateMaxUsd, m)}</td>
                  <td className="whitespace-nowrap py-2.5 pr-3 font-bold">{factText(c, m)}</td>
                  <td className="py-2.5 text-[13px] text-muted">{c.fact.kind === "actual" ? t("фактичний ремонт") : t("експерт СТО")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {canApply && (
          <div className="no-print mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => onApply(s.lowUsd, s.highUsd)} className="btn btn-primary">
              {t("Врахувати мої дані")}
            </button>
            <p className="text-[13px] text-muted">{t("Поставить ремонт {v0} у правки звіту. Зберегти чи скасувати ви вирішите самі.", { v0: moneyRange(s.lowUsd, s.highUsd, m) })}</p>
          </div>
        )}
      </div>
    </section>
  );
}

export function SimilarPrint({ data, money: m, repair }: { data: SimilarData; money: Money; repair: { min: number; max: number } }) {
  const s = data.summary;
  if (!s) return null;
  const diff = similarDiffUsd(s.medianUsd, repair);
  return (
    <>
      <p className="text-sm">
        {t("Медіана вашого ремонту в {v0} схожих випадках: {v1} (розкид {v2}). Різниця з оцінкою: {v3}.", {
          v0: fmtInt(s.count),
          v1: money(s.medianUsd, m),
          v2: moneyRange(s.lowUsd, s.highUsd, m),
          v3: diff === 0 ? money(0, m) : `${diff > 0 ? "+" : "−"} ${money(Math.abs(diff), m)}`,
        })}
      </p>
      <table className="mt-2 w-full text-sm">
        <tbody>
          {data.cases.map((c) => (
            <tr key={c.id} className="border-b border-line last:border-b-0">
              <td className="py-1.5 pr-3 font-semibold">{c.title}</td>
              <td className="py-1.5 pr-3 text-muted">{damageOf(c)}</td>
              <td className="py-1.5 pr-3">{moneyRange(c.estimateMinUsd, c.estimateMaxUsd, m)}</td>
              <td className="py-1.5 text-right font-bold">{factText(c, m)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
