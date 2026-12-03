"use client";

import { money, moneyRange } from "@/lib/shared/calc";
import type { CostResult } from "@/types/pricing";
import type { CostOverrides } from "@/types/report";
import { lineWhy, type WhyContext } from "@/lib/shared/costWhy";
import { Info } from "lucide-react";
import { t } from "@/lib/shared/i18n";

const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)"];

export function CostBar({ cost, compact }: { cost: CostResult; compact?: boolean }) {
  const total = cost.groups.reduce((sum, g) => sum + g.subtotal, 0);
  if (total <= 0) return null;
  return (
    <figure className="avoid-break">
      <div className="flex h-3.5 w-full gap-0.5" role="img" aria-label={t("Структура ціни під ключ")}>
        {cost.groups.map((group, i) => {
          const share = (group.subtotal / total) * 100;
          if (share <= 0) return null;
          return (
            <div
              key={group.title}
              tabIndex={0}
              className="group relative h-full min-w-1 first:rounded-l-[4px] last:rounded-r-[4px]"
              style={{ width: `${share}%`, background: SERIES[i] }}
            >
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-bold text-on-ink shadow-pop group-hover:block group-focus-visible:block">
                {group.title}: {money(group.subtotal, cost)} · {share.toFixed(0)} %
              </span>
            </div>
          );
        })}
      </div>
      <figcaption className={`mt-4 grid grid-cols-2 gap-x-4 gap-y-3 ${compact ? "" : "sm:grid-cols-4"}`}>
        {cost.groups.map((group, i) => (
          <div key={group.title} className="flex items-start gap-2">
            <span aria-hidden className="mt-1 size-2.5 shrink-0 rounded-[3px]" style={{ background: SERIES[i] }} />
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-muted">{group.title}</span>
              <span className="block text-sm font-semibold">
                {money(group.subtotal, cost)}
                <span className="ml-1.5 text-xs font-semibold text-faint">
                  {((group.subtotal / total) * 100).toFixed(0)} %
                </span>
              </span>
            </span>
          </div>
        ))}
      </figcaption>
    </figure>
  );
}

export function CostTable({
  cost,
  editing,
  overrides,
  onOverride,
  why,
  compact,
}: {
  cost: CostResult;
  editing: boolean;
  overrides: CostOverrides;
  onOverride: (key: keyof CostOverrides, value: number | undefined) => void;
  why?: WhyContext;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div className="overflow-hidden rounded-xl border border-line">
        <table className="w-full text-sm">
          <tbody>
            {cost.groups.map((group, i) => (
              <tr key={group.title} className="border-b border-line">
                <th scope="row" className="px-4 py-2.5 text-left font-semibold">
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: SERIES[i] }} />
                    {group.title}
                  </span>
                </th>
                <td className="whitespace-nowrap px-4 py-2.5 text-right font-bold">{money(group.subtotal, cost)}</td>
              </tr>
            ))}
            <tr className="bg-panel2">
              <th scope="row" className="px-4 py-3.5 text-left text-[15px] font-semibold">{t("Разом під ключ")}</th>
              <td className="whitespace-nowrap px-4 py-3.5 text-right text-[15px] font-semibold">{moneyRange(cost.totalMinUsd, cost.totalMaxUsd, cost)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-xl border border-line print:rounded-xl">
      <table className="w-full text-sm">
        <tbody>
          {cost.groups.map((group, i) => (
            <GroupRows
              key={group.title}
              group={group}
              cost={cost}
              color={SERIES[i]}
              editing={editing}
              overrides={overrides}
              onOverride={onOverride}
              why={why}
            />
          ))}
          <tr className="bg-panel2">
            <th scope="row" className="px-4 py-3.5 text-left text-[15px] font-semibold">
              {t("Разом під ключ")}
              <span className="block text-xs font-medium text-muted">{t("з урахуванням вилки ремонту")}</span>
            </th>
            <td className="whitespace-nowrap px-4 py-3.5 text-right text-[15px] font-semibold">
              {moneyRange(cost.totalMinUsd, cost.totalMaxUsd, cost)}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function GroupRows({
  group,
  cost,
  color,
  editing,
  overrides,
  onOverride,
  why,
}: {
  group: CostResult["groups"][number];
  cost: CostResult;
  color: string;
  editing: boolean;
  overrides: CostOverrides;
  onOverride: (key: keyof CostOverrides, value: number | undefined) => void;
  why?: WhyContext;
}) {
  return (
    <>
      <tr className="border-b border-line bg-panel2/60">
        <th scope="colgroup" className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-ink/70">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: color }} />
            {group.title}
          </span>
        </th>
        <td className="px-4 py-2.5 text-right text-xs font-semibold text-ink/70">{money(group.subtotal, cost)}</td>
      </tr>
      {group.lines.map((line) => {
        const key = line.editable;
        const changed = key !== undefined && overrides[key] !== undefined;
        const factor = line.inputUsd ? 1 : cost.rate;
        return (
          <tr key={line.key} className="border-b border-line last:border-b-0">
            <td className="px-4 py-2.5">
              <span className="font-semibold">{line.label}</span>
              {line.hint && <span className="block text-xs text-muted">{line.hint}</span>}
              {why && lineWhy(line, why) && (
                <span className="mt-0.5 flex items-center gap-1 text-[11px] text-faint">
                  <Info aria-hidden className="size-3 shrink-0" />
                  <span>
                    <span className="sr-only">{t("Чому така сума:")} </span>
                    {lineWhy(line, why)}
                  </span>
                </span>
              )}
            </td>
            <td className="whitespace-nowrap px-4 py-2.5 text-right font-bold">
              {editing && key ? (
                <span className="no-print inline-flex items-center gap-2">
                  {changed && (
                    <button
                      type="button"
                      className="text-xs font-bold text-accent-text underline-offset-2 hover:underline"
                      onClick={() => onOverride(key, undefined)}
                    >
                      {t("скинути")}
                    </button>
                  )}
                  <input
                    type="number"
                    min={0}
                    aria-label={`${line.label}, ${line.inputUsd ? "$" : cost.currency === "PLN" ? "zł" : "$"}`}
                    className="input w-full !min-h-9 w-28 !py-1 text-right"
                    value={Math.round(line.usd * factor)}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      onOverride(key, e.target.value === "" || !Number.isFinite(v) ? 0 : Math.max(0, v) / factor);
                    }}
                  />
                </span>
              ) : null}
              <span className={editing && key ? "hidden print:inline" : ""}>{money(line.usd, cost)}</span>
            </td>
          </tr>
        );
      })}
    </>
  );
}
