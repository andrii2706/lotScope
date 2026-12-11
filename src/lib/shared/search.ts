import { extractPhotos, fuel, isSoldStatus, newestHistory, priceStats, salePricesFrom } from "./auction.ts";
import { AUCTIONS, auctionFromProvider, auctionLotUrl } from "./auctions.ts";
import type { ActiveLot, AirbagsOption, AuctionName, DriveType, FacetKey, GearType, LotSort, PriceStats, SaleFormat, SearchFilters, StartCode, TitleGroup, VehicleKind } from "@/types/auction";
import type { FuelType } from "@/types/report";
import { t } from "./i18n.ts";
import { canonicalMake, canonicalModel } from "./cars.ts";
import type { ProviderSearchPage } from "@/types/auction";

export const HEAVY_DAMAGES = ["Burn", "Rollover", "Biohazard", "Vandalism", "Mechanical", "Undercarriage", "Frame Damage", "Stripped"];

export const TITLE_GROUPS: TitleGroup[] = ["clean", "salvage", "rebuilt", "repairable", "parts", "billofsale"];
export const START_CODES: StartCode[] = ["run_drive", "starts", "stationary", "esp"];
export const VEHICLE_KINDS: VehicleKind[] = ["car", "suv", "pickup", "van", "truck", "moto", "other"];
export const SALE_FORMATS: SaleFormat[] = ["live", "timed", "buynow"];
export const DATE_WINDOWS = [1, 3, 7, 0];
const FUELS: FuelType[] = ["petrol", "diesel", "hybrid", "electric"];
const DRIVES: DriveType[] = ["fwd", "rwd", "awd"];
const GEARS: GearType[] = ["auto", "manual"];

export const NO_FILTERS: SearchFilters = {
  make: "",
  model: "",
  yearFrom: 0,
  yearTo: 0,
  auction: "all",
  minMiles: 0,
  maxMiles: 0,
  maxBidUsd: 0,
  kinds: [],
  years: [],
  models: [],
  series: [],
  damages: [],
  excludeDamages: [],
  excludeFlood: false,
  losses: [],
  starts: [],
  keys: [],
  airbags: [],
  titles: [],
  titleStates: [],
  formats: [],
  withinDays: 0,
  fresh: false,
  states: [],
  location: "",
  fuels: [],
  drives: [],
  gears: [],
  cylinders: [],
  bodies: [],
  colors: [],
  acvFrom: 0,
  acvTo: 0,
  sort: "date",
};

export function titleGroup(raw: string): TitleGroup | "" {
  const s = (raw || "").toLowerCase();
  if (!s.trim()) return "";
  if (/part|destruct|junk|scrap|non[- ]?repairable|not repairable|dismantl|crush/.test(s)) return "parts";
  if (/rebuil|reconstruct|restored|prior salvage/.test(s)) return "rebuilt";
  if (/bill of sale/.test(s)) return "billofsale";
  if (/\brepairable/.test(s)) return "repairable";
  if (/salvage|insurance|total loss|flood|lemon/.test(s)) return "salvage";
  if (/clean|clear|regular|original|^title$|certificate of title/.test(s)) return "clean";
  return "";
}

export function startCodeOf(raw: string): StartCode {
  const s = (raw || "").toLowerCase();
  if (!s.trim()) return "unknown";
  if (/engine start program|\besp\b/.test(s)) return "esp";
  if (/stationary|won'?t start|not start|no start|does not|doesn'?t|non[- ]?runner|inoperable/.test(s)) return "stationary";
  if (/run/.test(s) && /drive/.test(s)) return "run_drive";
  if (/start|\bruns?\b/.test(s)) return "starts";
  return "unknown";
}

export function vehicleKindOf(raw: string): VehicleKind | "" {
  const s = (raw || "").toLowerCase();
  if (!s.trim()) return "";
  if (/motorcycle|moto|scooter|atv|dirt bike|powersport/.test(s)) return "moto";
  if (/pick-?up|crew cab|extended cab|regular cab/.test(s)) return "pickup";
  if (/suv|sport utility|crossover|utility/.test(s)) return "suv";
  if (/van/.test(s)) return "van";
  if (/truck|bus|trailer|commercial|heavy|tractor/.test(s)) return "truck";
  if (/automobile|car|sedan|coupe|hatch|wagon|convertible|passenger|liftback/.test(s)) return "car";
  return "other";
}

export function airbagsOf(raw: string): AirbagsOption | "" {
  const s = (raw || "").toLowerCase();
  if (!s.trim()) return "";
  if (s.includes("deployed") && !s.includes("not") && !s.includes("intact")) return "deployed";
  if (s.includes("intact") || s.includes("not deployed")) return "intact";
  return "";
}

export function saleFormatOf(v: unknown): ActiveLot["saleFormat"] {
  const s = text(v).toLowerCase();
  if (!s) return "";
  if (/timed|time auction|online only|pure sale/.test(s)) return "timed";
  if (/live|lane|ring|in-person|onsite/.test(s)) return "live";
  return "";
}

export function stateOf(location: string): string {
  const s = (location || "").trim();
  const m = /\(([A-Z]{2})\)/.exec(s) ?? /^([A-Z]{2})\s*[-–]\s/.exec(s) ?? /,\s*([A-Z]{2})(?:\s+\d{5})?$/.exec(s);
  return m ? m[1] : "";
}

export function titleStateOf(title: string): string {
  const s = (title || "").trim();
  const m = /\(([A-Z]{2})\)/.exec(s) ?? /^([A-Z]{2})\s*[-–:]\s*/.exec(s) ?? /[-–,]\s*([A-Z]{2})$/.exec(s);
  return m ? m[1] : "";
}

export function driveOf(v: unknown): DriveType | "" {
  const s = text(v).toLowerCase();
  if (!s) return "";
  if (/all|4x4|4wd|awd|four/.test(s)) return "awd";
  if (/rear|rwd/.test(s)) return "rwd";
  if (/front|fwd/.test(s)) return "fwd";
  return "";
}

export function gearOf(v: unknown): GearType | "" {
  const s = text(v).toLowerCase();
  if (!s) return "";
  if (/manual|mt\b|stick/.test(s)) return "manual";
  if (/auto|cvt|at\b|dct|dsg/.test(s)) return "auto";
  return "";
}

export function keysOf(v: unknown): boolean | null {
  if (typeof v === "boolean") return v;
  const s = text(v).toLowerCase();
  if (!s) return null;
  if (/^(yes|true|present|1|y)$/.test(s) || s.includes("keys present")) return true;
  if (/^(no|false|missing|0|n)$/.test(s) || s.includes("no key")) return false;
  return null;
}

export const valueKey = (v: string) => (v || "").trim().toLowerCase().replace(/\s+/g, " ");

export function baseModel(l: Pick<ActiveLot, "model" | "series">): string {
  const model = (l.model || "").trim();
  const series = (l.series || "").trim();
  if (series && model.length > series.length && model.toLowerCase().endsWith(` ${series.toLowerCase()}`)) return model.slice(0, -series.length - 1).trim();
  return model;
}

export const lotStart = (l: ActiveLot): StartCode => l.startCode || startCodeOf(l.runStatus);
export const lotState = (l: ActiveLot): string => l.state || stateOf(l.location);
export const lotTitleState = (l: ActiveLot): string => l.titleState || titleStateOf(l.titleType);
export const lotKind = (l: ActiveLot): VehicleKind | "" => vehicleKindOf(l.vehicleType ?? "") || vehicleKindOf(l.bodyStyle ?? "");

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
function num(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}
function pick(r: Rec, keys: string[]): unknown {
  for (const k of keys) {
    const v = r[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

export function lotUrl(auction: AuctionName, lotNumber: string): string {
  return auctionLotUrl(auction === "Other" ? "IAAI" : auction, lotNumber);
}

function flatten(r: Rec): Rec {
  const out: Rec = { ...r };
  for (const [key, value] of Object.entries(r)) {
    if (key === "history" || !isRec(value)) continue;
    for (const [k, v] of Object.entries(value)) if (!(k in out) && !isRec(v)) out[k] = v;
  }
  return out;
}

export function mapActiveLot(input: unknown): ActiveLot | null {
  if (!isRec(input)) return null;
  const raw = flatten(input);
  const h = flatten(newestHistory(input));
  const both = (keys: string[]) => pick(h, keys) ?? pick(raw, keys);
  const auction: AuctionName = auctionFromProvider(text(both(["auction_name", "auction", "site"]))) ?? "Other";
  const lotNumber = text(both(["lot_number", "lot", "lot_id", "stock_number"]));
  const make = text(pick(raw, ["make", "brand"]));
  const model = text(pick(raw, ["model"]));
  const year = Math.round(num(pick(raw, ["year", "model_year"])));
  if (!make && !lotNumber) return null;
  const photo = extractPhotos(input)[0] ?? "";
  const series = text(pick(raw, ["trim", "series", "sub_model", "trim_level"]));
  const titleType = text(both(["title_type", "title", "document", "doc_type"]));
  const runStatus = text(both(["run_status", "condition", "highlights", "start_code"]));
  const location = text(both(["location", "yard", "yard_name", "state"]));
  const cylinders = Math.round(num(both(["cylinders", "cylinder", "engine_cylinders", "cyl"])));
  return {
    auction,
    lotNumber,
    vin: text(pick(raw, ["vin", "VIN"])).toUpperCase(),
    year,
    make,
    model: [model, series].filter(Boolean).join(" "),
    series,
    vehicleType: text(both(["vehicle_type", "vehicle_class", "vehicle_category", "veh_type"])),
    primaryDamage: text(both(["primary_damage", "damage_primary", "damage"])),
    secondaryDamage: text(both(["secondary_damage", "damage_secondary"])),
    lossType: text(both(["loss_type", "loss", "type_of_loss", "cause_of_loss"])),
    titleType,
    titleState: text(both(["title_state", "doc_state", "document_state", "title_st"])).toUpperCase().slice(0, 3) || titleStateOf(titleType),
    runStatus,
    startCode: startCodeOf(runStatus),
    airbags: text(both(["airbags", "airbag"])),
    odometer: Math.round(num(both(["odometer", "mileage"]))),
    location,
    state: text(both(["location_state", "yard_state", "branch_state"])).toUpperCase().slice(0, 3) || stateOf(location),
    auctionDate: text(both(["auction_date", "sale_date", "date"])),
    listedAt: text(both(["created_at", "listed_at", "date_created", "added_at"])),
    saleFormat: saleFormatOf(both(["sale_type", "auction_type", "sale_format", "sale_kind"])),
    currentBidUsd: Math.round(num(both(["current_bid", "bid"]))),
    buyNowUsd: Math.round(num(both(["buy_now_price", "buy_now", "buy_it_now"]))),
    acvUsd: Math.round(num(both(["acv", "actual_cash_value", "est_retail_value", "retail_value", "estimated_value"]))),
    fuel: fuel(both(["fuel", "fuel_type"])) ?? "",
    drive: driveOf(both(["drive", "drive_type", "drive_line", "drivetrain", "drive_line_type"])),
    transmission: gearOf(both(["transmission", "transmission_type", "gearbox"])),
    cylinders: cylinders > 0 && cylinders <= 16 ? cylinders : 0,
    bodyStyle: text(both(["body_style", "body", "body_type", "bodystyle"])),
    color: text(both(["color", "colour", "exterior_color", "ext_color"])),
    keys: keysOf(both(["keys", "key", "has_keys", "keys_available"])),
    photo,
    url: lotUrl(auction, lotNumber),
  };
}

function isSold(raw: unknown): boolean {
  if (!isRec(raw)) return false;
  return isSoldStatus(newestHistory(raw).sale_status);
}

const compact = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");

export function modelMatches(lotModel: string, query: string): boolean {
  const q = compact(query);
  if (!q) return true;
  const series = /^(\d)series$/.exec(q);
  const m = compact(lotModel);
  if (series) return new RegExp(`^${series[1]}\\d\\d`).test(m) || m.startsWith(`${series[1]}series`);
  return m.includes(q);
}

export function paginationOf(raw: unknown): { page: number; totalPages: number; total: number } {
  const p = isRec(raw) && isRec(raw.pagination) ? raw.pagination : {};
  return {
    page: Math.round(num(p.current_page)) || 1,
    totalPages: Math.round(num(p.total_pages)) || 1,
    total: Math.round(num(p.total)),
  };
}
export function parseProviderSearchPage(raw: unknown): ProviderSearchPage {
  return {
    lots: activeFrom(raw),
    pagination: paginationOf(raw),
    received: listFrom(raw).length,
    sampleKeys: sampleKeys(raw),
  };
}
export async function findMatchingPage(
  initialPage: ProviderSearchPage,
  startPage: number,
  filters: SearchFilters,
  looseModel: boolean,
  fetchNext: (page: number) => Promise<ProviderSearchPage>,
  maxRequests = 5,
  deadline = Infinity,
) {
  let current = initialPage;
  let page = startPage;
  let requests = 1;
  let lots = sortLots(
    filterLots(current.lots, filters, looseModel),
    filters.sort,
  );

  while (
    requests < maxRequests &&
    Date.now() < deadline &&
    lots.length === 0 &&
    page < Math.min(current.pagination.totalPages, 200)
  ) {
    current = await fetchNext(page + 1);
    page++;
    requests++;
    lots = sortLots(
      filterLots(current.lots, filters, looseModel),
      filters.sort,
    );
  }

  return {
    page,
    pagination: current.pagination,
    lots,
    received: current.received,
    sampleKeys: current.sampleKeys,
  };
}

export type FilterGroup = FacetKey | "provider" | "miles" | "bid" | "acv" | "fresh";

interface LotCheck {
  group: FilterGroup;
  test: (l: ActiveLot) => boolean;
}

export function dayLimit(now: number, days: number): number {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return end.getTime() + (days - 1) * 86_400_000;
}

export const isFresh = (l: ActiveLot, now: number) => {
  const at = Date.parse(l.listedAt ?? "");
  return Number.isFinite(at) && at <= now + 3600_000 && now - at <= 86_400_000;
};

const has = (list: string[], value: string) => Boolean(value) && list.some((v) => valueKey(v) === valueKey(value));
const known = <T extends string>(list: T[], value: T | "" | undefined) => !list.length || !value || list.includes(value);

export function lotChecks(f: SearchFilters, matchModel = false, now = Date.now()): LotCheck[] {
  const checks: LotCheck[] = [];
  const add = (group: FilterGroup, on: unknown, test: LotCheck["test"]) => {
    if (on) checks.push({ group, test });
  };
  const list = <T>(v: T[] | undefined) => v ?? [];
  const heavy = list(f.excludeDamages).map((d) => d.toLowerCase());
  const place = (f.location ?? "").trim().toLowerCase();
  const damageOf = (l: ActiveLot) => `${l.primaryDamage} ${l.secondaryDamage}`.toLowerCase();
  add("provider", matchModel && f.model, (l) => modelMatches(l.model, f.model));
  add("provider", f.auction && f.auction !== "all", (l) => l.auction === f.auction);
  add("provider", f.yearFrom, (l) => !l.year || l.year >= f.yearFrom);
  add("provider", f.yearTo, (l) => !l.year || l.year <= f.yearTo);
  add("kind", list(f.kinds).length, (l) => {
    const kind = lotKind(l);
    return Boolean(kind) && f.kinds.includes(kind as VehicleKind);
  });
  add("year", list(f.years).length, (l) => f.years.includes(l.year));
  add("model", list(f.models).length, (l) => has(f.models, baseModel(l)));
  add("series", list(f.series).length, (l) => has(f.series, l.series ?? ""));
  add("miles", f.maxMiles, (l) => l.odometer <= f.maxMiles);
  add("miles", f.minMiles, (l) => !l.odometer || l.odometer >= f.minMiles);
  add("bid", f.maxBidUsd, (l) => l.currentBidUsd <= f.maxBidUsd);
  add("damage", list(f.damages).length, (l) => has(f.damages, l.primaryDamage));
  add("damage", f.excludeFlood, (l) => !/water|flood/.test(damageOf(l)));
  add("damage", heavy.length, (l) => !heavy.some((d) => damageOf(l).includes(d)));
  add("loss", list(f.losses).length, (l) => has(f.losses, l.lossType ?? ""));
  add("start", list(f.starts).length, (l) => f.starts.includes(lotStart(l)));
  add("keys", list(f.keys).length, (l) => l.keys === null || l.keys === undefined || f.keys.includes(l.keys ? "yes" : "no"));
  add("airbags", list(f.airbags).length, (l) => known(f.airbags, airbagsOf(l.airbags)));
  add("title", list(f.titles).length, (l) => {
    const group = titleGroup(l.titleType);
    return Boolean(group) && f.titles.includes(group as TitleGroup);
  });
  add("titleState", list(f.titleStates).length, (l) => has(f.titleStates, lotTitleState(l)));
  add("format", list(f.formats).length, (l) => (f.formats.includes("buynow") && l.buyNowUsd > 0) || (Boolean(l.saleFormat) && f.formats.includes(l.saleFormat as SaleFormat)));
  add("date", f.withinDays, (l) => {
    const at = Date.parse(l.auctionDate);
    return Number.isFinite(at) && at <= dayLimit(now, f.withinDays);
  });
  add("fresh", f.fresh, (l) => isFresh(l, now));
  add("state", list(f.states).length, (l) => has(f.states, lotState(l)));
  add("state", place, (l) => l.location.toLowerCase().includes(place));
  add("fuel", list(f.fuels).length, (l) => known(f.fuels, l.fuel));
  add("drive", list(f.drives).length, (l) => known(f.drives, l.drive));
  add("gear", list(f.gears).length, (l) => known(f.gears, l.transmission));
  add("cylinders", list(f.cylinders).length, (l) => f.cylinders.includes(l.cylinders ?? 0));
  add("body", list(f.bodies).length, (l) => has(f.bodies, l.bodyStyle ?? ""));
  add("color", list(f.colors).length, (l) => has(f.colors, l.color ?? ""));
  add("acv", f.acvFrom, (l) => (l.acvUsd ?? 0) > 0 && l.acvUsd >= f.acvFrom);
  add("acv", f.acvTo, (l) => (l.acvUsd ?? 0) > 0 && l.acvUsd <= f.acvTo);
  return checks;
}

export function filterLots(lots: ActiveLot[], f: SearchFilters, matchModel = false, now = Date.now()): ActiveLot[] {
  const checks = lotChecks(f, matchModel, now);
  return lots.filter((l) => checks.every((c) => c.test(l)));
}

export function activeGroups(f: SearchFilters): FilterGroup[] {
  const groups = lotChecks({ ...f, make: "", model: "", yearFrom: 0, yearTo: 0, auction: "all" }).map((c) => c.group);
  return [...new Set(groups)];
}

export const GROUP_FIELDS: Record<FilterGroup, (keyof SearchFilters)[]> = {
  provider: ["model", "yearFrom", "yearTo", "auction"],
  kind: ["kinds"],
  year: ["years"],
  make: [],
  model: ["models"],
  series: ["series"],
  miles: ["minMiles", "maxMiles"],
  bid: ["maxBidUsd"],
  damage: ["damages", "excludeFlood", "excludeDamages"],
  loss: ["losses"],
  start: ["starts"],
  keys: ["keys"],
  airbags: ["airbags"],
  title: ["titles"],
  titleState: ["titleStates"],
  format: ["formats"],
  date: ["withinDays"],
  fresh: ["fresh"],
  state: ["states", "location"],
  fuel: ["fuels"],
  drive: ["drives"],
  gear: ["gears"],
  cylinders: ["cylinders"],
  body: ["bodies"],
  color: ["colors"],
  acv: ["acvFrom", "acvTo"],
};

export function clearGroup(f: SearchFilters, group: FilterGroup): SearchFilters {
  return { ...f, ...Object.fromEntries(GROUP_FIELDS[group].map((k) => [k, NO_FILTERS[k]])) };
}

export function toggleValue<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export function providerOnly(f: SearchFilters): SearchFilters {
  return { ...NO_FILTERS, make: f.make, model: f.model, yearFrom: f.yearFrom, yearTo: f.yearTo, auction: f.auction, sort: f.sort };
}
export function providerParams(
  f: SearchFilters,
  page: number,
  perPage: number,
): Record<string, string | number | string[]> {
  const params: Record<string, string | number | string[]> = {
    make: f.make,
    page,
    per_page: perPage,
  };

  if (f.yearFrom) params.year_from = f.yearFrom;
  if (f.yearTo) params.year_to = f.yearTo;

  if (f.auction !== "all") {
    params.auction_names = [AUCTIONS[f.auction].provider];
  }

  if (f.minMiles) params.odometer_from = f.minMiles;
  if (f.maxMiles) params.odometer_to = f.maxMiles;

  if (f.maxBidUsd) {
    params.current_bid_from = 0;
    params.current_bid_to = f.maxBidUsd;
  }

  if (f.acvFrom) params.estimate_retail_from = f.acvFrom;
  if (f.acvTo) params.estimate_retail_to = f.acvTo;

  return params;
}

type Raw = Record<string, unknown>;
const strings = (v: unknown, max: number, count = 30) =>
  Array.isArray(v) ? [...new Set(v.map((x) => text(x).slice(0, max)).filter(Boolean))].slice(0, count) : [];
const pickAll = <T extends string>(v: unknown, all: readonly T[]) => (Array.isArray(v) ? [...new Set(v.filter((x): x is T => all.includes(x as T)))] : []);
const ints = (v: unknown, min: number, max: number) =>
  Array.isArray(v) ? [...new Set(v.map((x) => Math.round(Number(x))).filter((n) => Number.isFinite(n) && n >= min && n <= max))].slice(0, 40) : [];
const amount = (v: unknown, max = 1_000_000) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.round(v))) : 0);

export function normalizeFilters(input: unknown, auctions: readonly AuctionName[] = []): SearchFilters {
  const raw: Raw = isRec(input) ? input : {};
  const nextYear = new Date().getFullYear() + 1;
  let yearFrom = Math.min(amount(raw.yearFrom), nextYear);
  let yearTo = Math.min(amount(raw.yearTo), nextYear);
  if (yearFrom && yearTo && yearFrom > yearTo) [yearFrom, yearTo] = [yearTo, yearFrom];
  const starts = pickAll(raw.starts, START_CODES);
  if (raw.runDriveOnly === true && !starts.includes("run_drive")) starts.push("run_drive");
  const keys = pickAll<"yes" | "no">(raw.keys, ["yes", "no"]);
  if (raw.keysOnly === true && !keys.includes("yes")) keys.push("yes");
  const airbags = pickAll<AirbagsOption>(raw.airbags, ["intact", "deployed"]);
  if (raw.excludeDeployed === true && !airbags.includes("intact")) airbags.push("intact");
  const formats = pickAll(raw.formats, SALE_FORMATS);
  if (raw.buyNowOnly === true && !formats.includes("buynow")) formats.push("buynow");
  const gears = pickAll(raw.gears, GEARS);
  if ((raw.transmission === "auto" || raw.transmission === "manual") && !gears.includes(raw.transmission)) gears.push(raw.transmission);
  const sort = raw.sort === "bid" || raw.sort === "year" || raw.sort === "miles" ? raw.sort : "date";
  return {
    make: canonicalMake(text(raw.make).slice(0, 40)),
    model: canonicalModel(text(raw.make), text(raw.model).slice(0, 60)),
    yearFrom,
    yearTo,
    auction: auctions.find((a) => a === raw.auction) ?? "all",
    minMiles: amount(raw.minMiles),
    maxMiles: amount(raw.maxMiles),
    maxBidUsd: amount(raw.maxBidUsd),
    kinds: pickAll(raw.kinds, VEHICLE_KINDS),
    years: ints(raw.years, 1900, nextYear),
    models: strings(raw.models, 60),
    series: strings(raw.series, 60),
    damages: strings(raw.damages, 40, 20),
    excludeDamages: pickAll(raw.excludeDamages, HEAVY_DAMAGES),
    excludeFlood: raw.excludeFlood !== false,
    losses: strings(raw.losses, 40),
    starts,
    keys,
    airbags,
    titles: pickAll(raw.titles, TITLE_GROUPS),
    titleStates: strings(raw.titleStates, 3),
    formats,
    withinDays: DATE_WINDOWS.includes(raw.withinDays as number) || raw.withinDays === 14 ? (raw.withinDays as number) : 0,
    fresh: raw.fresh === true,
    states: strings(raw.states, 3, 60),
    location: text(raw.location).slice(0, 40),
    fuels: pickAll(raw.fuels, FUELS),
    drives: pickAll(raw.drives, DRIVES),
    gears,
    cylinders: ints(raw.cylinders, 1, 16),
    bodies: strings(raw.bodies, 40),
    colors: strings(raw.colors, 30),
    acvFrom: amount(raw.acvFrom, 10_000_000),
    acvTo: amount(raw.acvTo, 10_000_000),
    sort,
  };
}

export function sortLots(lots: ActiveLot[], sort: LotSort): ActiveLot[] {
  const list = [...lots];
  const date = (l: ActiveLot) => Date.parse(l.auctionDate) || Infinity;
  if (sort === "bid") return list.sort((a, b) => (a.currentBidUsd || Infinity) - (b.currentBidUsd || Infinity) || date(a) - date(b));
  if (sort === "year") return list.sort((a, b) => b.year - a.year || date(a) - date(b));
  if (sort === "miles") return list.sort((a, b) => (a.odometer || Infinity) - (b.odometer || Infinity) || date(a) - date(b));
  return list.sort((a, b) => date(a) - date(b));
}

export function listFrom(raw: unknown): unknown[] {
  return isRec(raw) && Array.isArray(raw.result) ? raw.result : isRec(raw) && Array.isArray(raw.data) ? raw.data : Array.isArray(raw) ? raw : [];
}

export function sampleKeys(raw: unknown): string {
  const first = listFrom(raw)[0];
  return isRec(first) ? Object.keys(first).slice(0, 40).join(", ") : "";
}

export function activeFrom(raw: unknown): ActiveLot[] {
  const out: ActiveLot[] = [];
  for (const item of listFrom(raw)) {
    if (isSold(item)) continue;
    const lot = mapActiveLot(item);
    if (lot) out.push(lot);
  }
  return out.sort((a, b) => (Date.parse(a.auctionDate) || Infinity) - (Date.parse(b.auctionDate) || Infinity));
}

export function splitResults(raw: unknown, now = Date.now()): { active: ActiveLot[]; comparables: PriceStats | null } {
  const list = isRec(raw) && Array.isArray(raw.result) ? raw.result : isRec(raw) && Array.isArray(raw.data) ? raw.data : Array.isArray(raw) ? raw : [];
  const active: ActiveLot[] = [];
  for (const item of list) {
    if (isSold(item)) continue;
    const lot = mapActiveLot(item);
    if (!lot) continue;
    const when = Date.parse(lot.auctionDate);
    if (Number.isFinite(when) && when < now - 6 * 3600_000) continue;
    active.push(lot);
  }
  active.sort((a, b) => (Date.parse(a.auctionDate) || Infinity) - (Date.parse(b.auctionDate) || Infinity));
  return { active, comparables: priceStats(salePricesFrom(raw)) };
}

export function auctionSearchLinks(f: Pick<SearchFilters, "make" | "model" | "auction">) {
  const q = encodeURIComponent([f.make, f.model].filter(Boolean).join(" "));
  const links: { label: string; href: string }[] = [];
  if (!q) return links;
  const site: Partial<Record<AuctionName, string>> = {
    Copart: `https://www.copart.com/lotSearchResults?free=true&query=${q}`,
    IAAI: `https://www.iaai.com/Search?Keyword=${q}`,
    CopartCanada: `https://www.copart.ca/lotSearchResults?free=true&query=${q}`,
    CopartFinland: `https://www.copart.fi/en/lotSearchResults?free=true&query=${q}`,
  };
  const wanted = f.auction === "all" ? (["Copart", "IAAI"] as AuctionName[]) : [f.auction];
  for (const a of wanted) if (site[a]) links.push({ label: t("Шукати на {v0}", { v0: AUCTIONS[a].label }), href: site[a] });
  return links;
}
