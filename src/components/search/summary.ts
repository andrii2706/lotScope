import { AIRBAGS_LABEL, DATE_LABEL, DRIVE_LABEL, FORMAT_LABEL, FUEL_LABEL, GEAR_LABEL, KEYS_LABEL, KIND_LABEL, START_LABEL, TITLE_LABEL } from "@/config/search";
import { localeOf, t } from "@/lib/shared/i18n";
import type { FilterGroup } from "@/lib/shared/search";
import type { SearchFilters } from "@/types/auction";

export type MileUnit = "mi" | "km";

const KM = 1.609344;
const n = (v: number) => v.toLocaleString(localeOf());
export const toUnit = (mi: number, unit: MileUnit) => (unit === "km" ? Math.round(mi * KM) : mi);
export const fromUnit = (v: number, unit: MileUnit) => (unit === "km" ? Math.round(v / KM) : Math.round(v));
export const milesIn = (mi: number, unit: MileUnit) => `${n(toUnit(mi, unit))} ${unit === "km" ? t("км") : "mi"}`;

function range(from: number, to: number, fmt: (v: number) => string): string {
  if (from && to) return `${fmt(from)} – ${fmt(to)}`;
  if (to) return t("до {v0}", { v0: fmt(to) });
  if (from) return t("від {v0}", { v0: fmt(from) });
  return "";
}

export function groupValues(f: SearchFilters, group: FilterGroup, unit: MileUnit): string[] {
  switch (group) {
    case "kind":
      return f.kinds.map((k) => KIND_LABEL[k]);
    case "year":
      return [...f.years].sort((a, b) => b - a).map(String);
    case "model":
      return f.models;
    case "series":
      return f.series;
    case "miles":
      return [range(f.minMiles, f.maxMiles, (v) => milesIn(v, unit))].filter(Boolean);
    case "bid":
      return f.maxBidUsd ? [t("ставка до ${v0}", { v0: n(f.maxBidUsd) })] : [];
    case "damage":
      return [...f.damages, ...(f.excludeFlood ? [t("без Water/Flood")] : []), ...f.excludeDamages.map((d) => t("без {v0}", { v0: d }))];
    case "loss":
      return f.losses;
    case "start":
      return f.starts.map((s) => (s === "unknown" ? t("Невідомо") : START_LABEL[s]));
    case "keys":
      return f.keys.map((k) => t("ключі: {v0}", { v0: KEYS_LABEL[k].toLowerCase() }));
    case "airbags":
      return f.airbags.map((a) => t("подушки: {v0}", { v0: AIRBAGS_LABEL[a].toLowerCase() }));
    case "title":
      return f.titles.map((v) => TITLE_LABEL[v]);
    case "titleState":
      return f.titleStates.map((s) => t("документ {v0}", { v0: s }));
    case "format":
      return f.formats.map((v) => FORMAT_LABEL[v]);
    case "date":
      return f.withinDays ? [t("торги: {v0}", { v0: (DATE_LABEL[String(f.withinDays)] ?? "").toLowerCase() })] : [];
    case "fresh":
      return f.fresh ? [t("Нові за 24 год")] : [];
    case "state":
      return [...f.states, ...(f.location.trim() ? [`«${f.location.trim()}»`] : [])];
    case "fuel":
      return f.fuels.map((v) => FUEL_LABEL[v]);
    case "drive":
      return f.drives.map((v) => DRIVE_LABEL[v]);
    case "gear":
      return f.gears.map((v) => GEAR_LABEL[v]);
    case "cylinders":
      return f.cylinders.map((c) => t("{v0} цил.", { v0: c }));
    case "body":
      return f.bodies;
    case "color":
      return f.colors;
    case "acv":
      return [range(f.acvFrom, f.acvTo, (v) => `$${n(v)}`)].filter(Boolean).map((v) => `ACV ${v}`);
    default:
      return [];
  }
}

export function summaryOf(values: string[]): string {
  if (values.length === 0) return "";
  if (values.length <= 2) return values.join(", ");
  return t("{v0} обрано", { v0: values.length });
}
