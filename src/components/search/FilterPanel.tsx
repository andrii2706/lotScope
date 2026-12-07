"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { NumberInput } from "@/components/ui";
import { CheckList } from "@/components/search/CheckList";
import { FacetSection } from "@/components/search/FacetSection";
import { fromUnit, groupValues, summaryOf, toUnit, type MileUnit } from "@/components/search/summary";
import {
  AIRBAGS_LABEL,
  DATE_LABEL,
  DRIVE_LABEL,
  FORMAT_LABEL,
  FUEL_LABEL,
  GEAR_LABEL,
  KEYS_LABEL,
  KIND_LABEL,
  OPEN_SECTIONS,
  SECTION_LABEL,
  SECTION_ORDER,
  START_LABEL,
  TITLE_LABEL,
} from "@/config/search";
import { MAKES } from "@/lib/shared/cars";
import { t } from "@/lib/shared/i18n";
import { HEAVY_DAMAGES, toggleValue, valueKey, type FilterGroup } from "@/lib/shared/search";
import type { ActiveLot, AirbagsOption, DriveType, FacetKey, FacetOption, GearType, KeysOption, LotFacets, SaleFormat, SearchFilters, StartCode, TitleGroup, VehicleKind } from "@/types/auction";
import type { FuelType } from "@/types/report";

type Section = FacetKey | "miles" | "acv";
type Setter = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => void;

const inList = (list: string[], value: string) => list.some((v) => valueKey(v) === valueKey(value));
const toggleText = (list: string[], value: string) => (inList(list, value) ? list.filter((v) => valueKey(v) !== valueKey(value)) : [...list, value]);

export function FilterPanel({
  lots,
  facets,
  filters,
  set,
  unit,
  onUnit,
  onMake,
  onReset,
}: {
  lots: ActiveLot[];
  facets: LotFacets;
  filters: SearchFilters;
  set: Setter;
  unit: MileUnit;
  onUnit: (unit: MileUnit) => void;
  onMake: (make: string) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState<Section[]>(OPEN_SECTIONS);
  const [makeQuery, setMakeQuery] = useState("");
  const o = facets.options;
  const toggleOpen = (s: Section) => setOpen((prev) => toggleValue(prev, s));
  const missing = (key: FacetKey) => (facets.unknown[key] ? t("Ще {v0} без цих даних — вони лишаються в списку.", { v0: facets.unknown[key] ?? 0 }) : undefined);

  const enumList = <T extends string>(key: FacetKey, field: keyof SearchFilters, labels: Record<string, string>) => {
    const list = filters[field] as unknown as T[];
    return (
      <CheckList
        label={SECTION_LABEL[key]}
        options={o[key]}
        isOn={(v) => list.includes(v as T)}
        onToggle={(v) => set(field, toggleValue(list, v as T) as SearchFilters[typeof field])}
        text={(opt) => labels[opt.value] ?? opt.label}
        note={missing(key)}
      />
    );
  };
  const textList = (key: FacetKey, field: "models" | "series" | "damages" | "losses" | "titleStates" | "states" | "bodies" | "colors") => (
    <CheckList label={SECTION_LABEL[key]} options={o[key]} isOn={(v) => inList(filters[field], v)} onToggle={(v) => set(field, toggleText(filters[field], v))} />
  );

  const makeOptions: FacetOption[] = (() => {
    const q = makeQuery.trim().toLowerCase();
    const own = o.make.filter((m) => !q || m.label.toLowerCase().includes(q));
    if (!q) return own;
    const extra = MAKES.filter((m) => m.toLowerCase().includes(q) && !own.some((x) => valueKey(x.value) === valueKey(m)))
      .slice(0, 12)
      .map((m) => ({ value: m, label: m, count: -1 }));
    return [...own, ...extra];
  })();

  const heavy = HEAVY_DAMAGES.filter((d) => filters.excludeDamages.includes(d) || lots.some((l) => `${l.primaryDamage} ${l.secondaryDamage}`.toLowerCase().includes(d.toLowerCase())));
  const flood = lots.some((l) => /water|flood/i.test(`${l.primaryDamage} ${l.secondaryDamage}`));

  const visible = (s: Section): boolean => {
    if (s === "miles") return facets.miles;
    if (s === "acv") return facets.acv;
    return o[s].length > 0;
  };

  const group = (s: Section): FilterGroup => s;

  const body = (s: Section) => {
    switch (s) {
      case "kind":
        return enumList<VehicleKind>("kind", "kinds", KIND_LABEL);
      case "year":
        return (
          <CheckList
            label={SECTION_LABEL.year}
            options={o.year}
            isOn={(v) => filters.years.includes(Number(v))}
            onToggle={(v) => set("years", toggleValue(filters.years, Number(v)))}
          />
        );
      case "make":
        return (
          <div>
            <label className="input input-sm mb-2 flex w-full items-center gap-2 bg-base-100">
              <Search className="size-3.5 text-faint" aria-hidden />
              <span className="sr-only">{t("Знайти марку")}</span>
              <input type="search" value={makeQuery} onChange={(e) => setMakeQuery(e.target.value)} placeholder={t("Знайти марку")} className="grow" />
            </label>
            <CheckList label={SECTION_LABEL.make} options={makeOptions} radio="facet-make" isOn={(v) => valueKey(v) === valueKey(filters.make)} onToggle={(v) => onMake(v)} />
            <p className="mt-1.5 px-1 text-xs text-muted">{t("Інша марка запускає новий пошук.")}</p>
          </div>
        );
      case "model":
        return textList("model", "models");
      case "series":
        return textList("series", "series");
      case "miles":
        return (
          <div className="space-y-2">
            <div role="radiogroup" aria-label={t("Одиниці пробігу")} className="join">
              {(["mi", "km"] as MileUnit[]).map((u) => (
                <button key={u} type="button" role="radio" aria-checked={unit === u} onClick={() => onUnit(u)} className={`btn join-item btn-xs ${unit === u ? "btn-primary" : "border-base-300 bg-base-100 font-medium"}`}>
                  {u === "km" ? t("км") : "mi"}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs text-muted">
                {t("від")}
                <NumberInput value={toUnit(filters.minMiles, unit)} onChange={(v) => set("minMiles", fromUnit(v, unit))} placeholder="0" />
              </label>
              <label className="block text-xs text-muted">
                {t("до")}
                <NumberInput value={toUnit(filters.maxMiles, unit)} onChange={(v) => set("maxMiles", fromUnit(v, unit))} placeholder={unit === "km" ? "120000" : "75000"} />
              </label>
            </div>
          </div>
        );
      case "damage":
        return (
          <div className="space-y-3">
            <CheckList
              label={SECTION_LABEL.damage}
              options={o.damage}
              isOn={(v) => inList(filters.damages, v)}
              onToggle={(v) => {
                const next = toggleText(filters.damages, v);
                set("damages", next);
                if (/water|flood/i.test(v) && inList(next, v)) set("excludeFlood", false);
              }}
            />
            {flood && (
              <label className="flex min-h-8 items-center gap-2.5 px-1 text-[13px] font-medium">
                <input type="checkbox" className="checkbox checkbox-xs checkbox-primary rounded" checked={filters.excludeFlood} onChange={(e) => set("excludeFlood", e.target.checked)} />
                {t("Без Water/Flood")}
              </label>
            )}
            {heavy.length > 0 && (
              <div>
                <p className="mb-1.5 px-1 text-xs font-semibold text-muted">{t("Без таких пошкоджень")}</p>
                <div role="group" aria-label={t("Без таких пошкоджень")} className="flex flex-wrap gap-1">
                  {heavy.map((d) => {
                    const on = filters.excludeDamages.includes(d);
                    return (
                      <button key={d} type="button" aria-pressed={on} onClick={() => set("excludeDamages", toggleValue(filters.excludeDamages, d))} className={`btn btn-xs rounded-full ${on ? "btn-error btn-soft" : "border-dashed border-base-300 bg-base-100 font-medium text-muted"}`}>
                        {on ? "− " : ""}
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      case "loss":
        return textList("loss", "losses");
      case "start":
        return enumList<StartCode>("start", "starts", START_LABEL);
      case "keys":
        return enumList<KeysOption>("keys", "keys", KEYS_LABEL);
      case "airbags":
        return enumList<AirbagsOption>("airbags", "airbags", AIRBAGS_LABEL);
      case "title":
        return enumList<TitleGroup>("title", "titles", TITLE_LABEL);
      case "titleState":
        return textList("titleState", "titleStates");
      case "format":
        return enumList<SaleFormat>("format", "formats", FORMAT_LABEL);
      case "date":
        return (
          <div role="radiogroup" aria-label={SECTION_LABEL.date} className="grid grid-cols-2 gap-1">
            {o.date.map((opt) => {
              const on = String(filters.withinDays) === opt.value;
              return (
                <button key={opt.value} type="button" role="radio" aria-checked={on} onClick={() => set("withinDays", Number(opt.value))} className={`btn btn-sm justify-between font-medium ${on ? "btn-primary" : "border-base-300 bg-base-100"}`}>
                  {DATE_LABEL[opt.value]}
                  <span className={`text-xs tabular-nums ${on ? "" : "text-faint"}`}>{opt.count}</span>
                </button>
              );
            })}
          </div>
        );
      case "state":
        return (
          <div className="space-y-2">
            {textList("state", "states")}
            <label className="block text-xs text-muted">
              {t("Місто чи майданчик")}
              <input className="input input-sm mt-1 w-full" value={filters.location} onChange={(e) => set("location", e.target.value)} placeholder="Houston" />
            </label>
          </div>
        );
      case "fuel":
        return enumList<FuelType>("fuel", "fuels", FUEL_LABEL);
      case "drive":
        return enumList<DriveType>("drive", "drives", DRIVE_LABEL);
      case "gear":
        return enumList<GearType>("gear", "gears", GEAR_LABEL);
      case "cylinders":
        return (
          <CheckList
            label={SECTION_LABEL.cylinders}
            options={o.cylinders}
            isOn={(v) => filters.cylinders.includes(Number(v))}
            onToggle={(v) => set("cylinders", toggleValue(filters.cylinders, Number(v)))}
          />
        );
      case "body":
        return textList("body", "bodies");
      case "color":
        return textList("color", "colors");
      case "acv":
        return (
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs text-muted">
              {t("від")}
              <NumberInput value={filters.acvFrom} onChange={(v) => set("acvFrom", Math.round(v))} suffix="$" placeholder="0" />
            </label>
            <label className="block text-xs text-muted">
              {t("до")}
              <NumberInput value={filters.acvTo} onChange={(v) => set("acvTo", Math.round(v))} suffix="$" placeholder="60000" />
            </label>
          </div>
        );
    }
  };

  const summary = (s: Section) => (s === "make" ? filters.make : summaryOf(groupValues(filters, group(s), unit)));

  return (
    <aside className="card overflow-hidden" aria-label={t("Фільтри")}>
      <div className="flex items-center gap-2 px-4 py-3.5">
        <h2 className="flex-1 font-display text-base font-bold">{t("Уточнити")}</h2>
        <button type="button" onClick={onReset} className="text-[13px] font-semibold text-accent-text hover:underline">
          {t("Скинути")}
        </button>
      </div>
      {SECTION_ORDER.filter(visible).map((s) => (
        <FacetSection key={s} title={SECTION_LABEL[s]} summary={summary(s)} open={open.includes(s)} onToggle={() => toggleOpen(s)}>
          {body(s)}
        </FacetSection>
      ))}
      <p className="border-t border-line bg-panel2/50 px-4 py-3 text-xs text-muted">
        {t("Фільтри рахують лише завантажені лоти. Розділ без даних від аукціону не показується.")}
      </p>
    </aside>
  );
}
