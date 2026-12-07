import { DATE_WINDOWS, START_CODES, TITLE_GROUPS, VEHICLE_KINDS, SALE_FORMATS, airbagsOf, baseModel, dayLimit, isFresh, lotChecks, lotKind, lotStart, lotState, lotTitleState, titleGroup, valueKey } from "./search.ts";
import type { ActiveLot, FacetKey, FacetOption, LotFacets, SearchFilters } from "@/types/auction";

type Values = (l: ActiveLot) => string[];

const one = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" || v === 0 ? [] : [String(v)]);

const VALUES: Record<Exclude<FacetKey, "date">, Values> = {
  kind: (l) => one(lotKind(l)),
  year: (l) => one(l.year),
  make: (l) => one(l.make),
  model: (l) => one(baseModel(l)),
  series: (l) => one(l.series),
  damage: (l) => one(l.primaryDamage),
  loss: (l) => one(l.lossType),
  start: (l) => {
    const s = lotStart(l);
    return s === "unknown" ? [] : [s];
  },
  keys: (l) => (l.keys === null || l.keys === undefined ? [] : [l.keys ? "yes" : "no"]),
  airbags: (l) => one(airbagsOf(l.airbags)),
  title: (l) => one(titleGroup(l.titleType)),
  titleState: (l) => one(lotTitleState(l)),
  format: (l) => [...one(l.saleFormat), ...(l.buyNowUsd > 0 ? ["buynow"] : [])],
  state: (l) => one(lotState(l)),
  fuel: (l) => one(l.fuel),
  drive: (l) => one(l.drive),
  gear: (l) => one(l.transmission),
  cylinders: (l) => one(l.cylinders),
  body: (l) => one(l.bodyStyle),
  color: (l) => one(l.color),
};

const TEXT: FacetKey[] = ["make", "model", "series", "damage", "loss", "titleState", "state", "body", "color"];
const ORDER: Partial<Record<FacetKey, readonly string[]>> = {
  kind: VEHICLE_KINDS,
  start: START_CODES,
  keys: ["yes", "no"],
  airbags: ["intact", "deployed"],
  title: TITLE_GROUPS,
  format: SALE_FORMATS,
  fuel: ["petrol", "diesel", "hybrid", "electric"],
  drive: ["fwd", "rwd", "awd"],
  gear: ["auto", "manual"],
};
const KEEPS_MISSING: FacetKey[] = ["keys", "airbags", "fuel", "drive", "gear"];

function sortOptions(key: FacetKey, options: FacetOption[]): FacetOption[] {
  const order = ORDER[key];
  if (order) return options.sort((a, b) => order.indexOf(a.value) - order.indexOf(b.value));
  if (key === "year") return options.sort((a, b) => Number(b.value) - Number(a.value));
  if (key === "cylinders") return options.sort((a, b) => Number(a.value) - Number(b.value));
  return options.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function baseFor(lots: ActiveLot[], f: SearchFilters, group: string, now: number): ActiveLot[] {
  const checks = lotChecks(f, false, now).filter((c) => c.group !== group);
  return lots.filter((l) => checks.every((c) => c.test(l)));
}

export function facetOptions(lots: ActiveLot[], f: SearchFilters, key: Exclude<FacetKey, "date">, now = Date.now()): FacetOption[] {
  const values = VALUES[key];
  const text = TEXT.includes(key);
  const labels = new Map<string, Map<string, number>>();
  for (const l of lots) {
    for (const v of values(l)) {
      const id = text ? valueKey(v) : v;
      const forms = labels.get(id) ?? new Map<string, number>();
      forms.set(v.trim(), (forms.get(v.trim()) ?? 0) + 1);
      labels.set(id, forms);
    }
  }
  const counts = new Map<string, number>();
  for (const l of baseFor(lots, f, key, now)) for (const v of values(l)) {
    const id = text ? valueKey(v) : v;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const options = [...labels].map(([id, forms]) => ({
    value: text ? [...forms].sort((a, b) => b[1] - a[1])[0][0] : id,
    label: [...forms].sort((a, b) => b[1] - a[1])[0][0],
    count: counts.get(id) ?? 0,
  }));
  return sortOptions(key, options);
}

export function dateOptions(lots: ActiveLot[], f: SearchFilters, now = Date.now()): FacetOption[] {
  if (!lots.some((l) => Number.isFinite(Date.parse(l.auctionDate)))) return [];
  const base = baseFor(lots, f, "date", now);
  return DATE_WINDOWS.map((days) => ({
    value: String(days),
    label: String(days),
    count: days ? base.filter((l) => {
      const at = Date.parse(l.auctionDate);
      return Number.isFinite(at) && at <= dayLimit(now, days);
    }).length : base.length,
  }));
}

export function lotFacets(lots: ActiveLot[], f: SearchFilters, now = Date.now()): LotFacets {
  const options = {} as Record<FacetKey, FacetOption[]>;
  const unknown: Partial<Record<FacetKey, number>> = {};
  for (const key of Object.keys(VALUES) as Exclude<FacetKey, "date">[]) {
    options[key] = facetOptions(lots, f, key, now);
    if (KEEPS_MISSING.includes(key) && options[key].length) {
      unknown[key] = baseFor(lots, f, key, now).filter((l) => VALUES[key](l).length === 0).length;
    }
  }
  options.date = dateOptions(lots, f, now);
  const listed = lots.some((l) => Number.isFinite(Date.parse(l.listedAt ?? "")));
  return {
    options,
    unknown,
    miles: lots.some((l) => l.odometer > 0),
    acv: lots.some((l) => (l.acvUsd ?? 0) > 0),
    listed,
    fresh: listed ? baseFor(lots, f, "fresh", now).filter((l) => isFresh(l, now)).length : 0,
  };
}

export const optionCount = (facets: LotFacets, key: FacetKey, value: string) => facets.options[key].find((o) => o.value === value)?.count ?? 0;
