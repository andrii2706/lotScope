"use client";

import { Check } from "lucide-react";
import { QUICK_LABEL, type QuickId } from "@/config/search";
import { optionCount } from "@/lib/shared/facets";
import { t } from "@/lib/shared/i18n";
import { toggleValue } from "@/lib/shared/search";
import type { LotFacets, SearchFilters } from "@/types/auction";

type Setter = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => void;

export function QuickChips({ facets, filters, set }: { facets: LotFacets; filters: SearchFilters; set: Setter }) {
  const chips: { id: QuickId; on: boolean; count: number; show: boolean; toggle: () => void }[] = [
    { id: "buynow", on: filters.formats.includes("buynow"), count: optionCount(facets, "format", "buynow"), show: true, toggle: () => set("formats", toggleValue(filters.formats, "buynow")) },
    { id: "run_drive", on: filters.starts.includes("run_drive"), count: optionCount(facets, "start", "run_drive"), show: true, toggle: () => set("starts", toggleValue(filters.starts, "run_drive")) },
    { id: "clean", on: filters.titles.includes("clean"), count: optionCount(facets, "title", "clean"), show: true, toggle: () => set("titles", toggleValue(filters.titles, "clean")) },
    { id: "keys", on: filters.keys.includes("yes"), count: optionCount(facets, "keys", "yes"), show: true, toggle: () => set("keys", toggleValue(filters.keys, "yes")) },
    { id: "fresh", on: filters.fresh, count: facets.fresh, show: facets.listed, toggle: () => set("fresh", !filters.fresh) },
    { id: "today", on: filters.withinDays === 1, count: optionCount(facets, "date", "1"), show: facets.options.date.length > 0, toggle: () => set("withinDays", filters.withinDays === 1 ? 0 : 1) },
  ];
  const list = chips.filter((c) => c.on || (c.show && c.count > 0));
  if (list.length === 0) return null;
  return (
    <div role="group" aria-label={t("Швидкий вибір")} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-muted">{t("Швидкий вибір")}</span>
      {list.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={c.on}
          onClick={c.toggle}
          className={`btn btn-sm gap-1.5 rounded-full font-semibold ${c.on ? "border-base-content bg-base-content text-base-100 hover:bg-base-content/85" : "border-base-300 bg-base-100"}`}
        >
          {c.on && <Check className="size-3.5" aria-hidden />}
          {QUICK_LABEL[c.id]}
          <span className={`text-xs font-medium tabular-nums ${c.on ? "opacity-75" : "text-faint"}`}>{c.count}</span>
        </button>
      ))}
    </div>
  );
}
