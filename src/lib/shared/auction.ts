import { AUCTIONS, auctionFromProvider, auctionLotUrl } from "./auctions.ts";
import { historyLinks } from "./historySites.ts";
import type { LotQuery, MappedLot, PriceStats, SearchLink, AuctionName } from "@/types/auction";
import type { FuelType, LotInput } from "@/types/report";
import { t } from "./i18n.ts";


const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;

export function parseLotQuery(input: string): LotQuery {
  const raw = input.trim();
  if (!raw) return { kind: "unknown", value: "", auction: "Other" };

  const lower = raw.toLowerCase();
  const auction: AuctionName = /copart\.ca\b/.test(lower)
    ? "CopartCanada"
    : /copart\.fi\b/.test(lower)
      ? "CopartFinland"
      : lower.includes("emiratesauction")
        ? "Emirates"
        : lower.includes("copart")
          ? "Copart"
          : lower.includes("iaai") || lower.includes("insurance auto auctions")
            ? "IAAI"
            : "Other";

  const vinInText = raw.toUpperCase().match(/(?:^|[^A-Z0-9])([A-HJ-NPR-Z0-9]{17})(?:$|[^A-Z0-9])/);
  if (vinInText && /\d/.test(vinInText[1]) && /[A-Z]/.test(vinInText[1])) {
    return { kind: "vin", value: vinInText[1], auction };
  }

  const copart = raw.match(/copart\.[a-z.]+\/(?:[a-z]{2}\/)?lot\/(\d{6,9})/i);
  if (copart) return { kind: "lot", value: copart[1], auction: auction === "Other" ? "Copart" : auction };

  const iaai = raw.match(/iaai\.com\/(?:VehicleDetail|vehicle-detail|vehicledetails?)\/(\d{6,10})/i)
    ?? raw.match(/iaai\.com\/.*?(?:itemid|stock(?:number)?)=(\d{6,10})/i);
  if (iaai) return { kind: "lot", value: iaai[1], auction: "IAAI" };

  const anyLot = raw.match(/(?:lot|stock)[^0-9]{0,6}(\d{6,10})/i) ?? raw.match(/\/(\d{7,10})(?:[/?#-]|$)/);
  if (anyLot) return { kind: "lot", value: anyLot[1], auction };

  const compact = raw.replace(/[\s-]/g, "").toUpperCase();
  if (VIN_RE.test(compact)) return { kind: "vin", value: compact, auction };
  if (/^\d{6,10}$/.test(compact)) return { kind: "lot", value: compact, auction };

  return { kind: "unknown", value: raw, auction };
}

export function searchLinks(q: LotQuery, car?: { year?: number; make?: string; model?: string }): SearchLink[] {
  if (q.kind === "unknown" || !q.value) return [];
  const enc = encodeURIComponent(q.value);
  const links: SearchLink[] = [];

  if (q.kind === "lot") {
    if (q.auction !== "Other" && q.auction !== "Copart" && q.auction !== "IAAI") {
      links.push({ label: t("{v0}: сторінка лота", { v0: AUCTIONS[q.auction].label }), href: auctionLotUrl(q.auction, q.value), group: "auction" });
    } else {
      if (q.auction !== "IAAI") links.push({ label: t("Copart: сторінка лота"), href: `https://www.copart.com/lot/${enc}`, group: "auction" });
      if (q.auction !== "Copart") links.push({ label: t("IAAI: пошук лота"), href: `https://www.iaai.com/Search?Keyword=${enc}`, group: "auction" });
    }
  } else {
    links.push({ label: t("Copart: пошук за VIN"), href: `https://www.copart.com/lotSearchResults?free=true&query=${enc}`, group: "auction" });
    links.push({ label: t("IAAI: пошук за VIN"), href: `https://www.iaai.com/Search?Keyword=${enc}`, group: "auction" });
    for (const l of historyLinks(q.value)) links.push({ ...l, group: "history" });
  }

  const carText = [car?.year || "", car?.make, car?.model].filter(Boolean).join(" ");
  const google = q.kind === "vin" ? `"${q.value}"` : `${q.auction === "Other" ? "" : AUCTIONS[q.auction].short + " "}lot ${q.value} ${carText}`.trim();
  links.push({ label: t("Google: історія продажів"), href: `https://www.google.com/search?q=${encodeURIComponent(google)}`, group: "web" });
  return links;
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo));
}

export function priceStats(prices: number[]): PriceStats | null {
  const sorted = prices.filter((p) => Number.isFinite(p) && p >= 100).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  return {
    count: sorted.length,
    medianUsd: quantile(sorted, 0.5),
    p25Usd: quantile(sorted, 0.25),
    p75Usd: quantile(sorted, 0.75),
    minUsd: sorted[0],
    maxUsd: sorted[sorted.length - 1],
  };
}

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

function pick(r: Rec, keys: string[]): unknown {
  for (const k of keys) {
    const v = r[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

const asText = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");

function asNumber(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function entryTime(h: Rec): number {
  const t = Date.parse(asText(h.sale_date) || asText(h.auction_date) || asText(h.date));
  return Number.isFinite(t) ? t : -Infinity;
}

export function isSoldStatus(status: unknown): boolean {
  const s = asText(status).toLowerCase();
  return /sold|продан/.test(s) && !/not|unsold|no sale|не продан/.test(s);
}

export function newestHistory(rec: Rec, datedOnly = false): Rec {
  const history = Array.isArray(rec.history) ? rec.history.filter(isRec) : [];
  if (history.length === 0) return {};
  if (!datedOnly) {
    const unscheduled = history.find((h) => entryTime(h) === -Infinity && !isSoldStatus(h.sale_status));
    if (unscheduled) return unscheduled;
  }
  return [...history].sort((a, b) => entryTime(b) - entryTime(a))[0];
}

function engineCc(v: unknown): number {
  const s = asText(v);
  const litres = s.match(/(\d+(?:[.,]\d)?)\s*l/i);
  if (litres) return Math.round(Number(litres[1].replace(",", ".")) * 1000);
  const n = asNumber(s);
  if (n > 0 && n < 10) return Math.round(n * 1000);
  if (n >= 600 && n < 10000) return Math.round(n);
  return 0;
}

export function fuel(v: unknown): FuelType | undefined {
  const s = asText(v).toLowerCase();
  if (!s) return undefined;
  if (s.includes("electric") && !s.includes("hybrid")) return "electric";
  if (s.includes("hybrid")) return "hybrid";
  if (s.includes("diesel")) return "diesel";
  if (s.includes("gas") || s.includes("petrol") || s.includes("flex")) return "petrol";
  return undefined;
}

function auctionName(v: unknown): AuctionName | undefined {
  return auctionFromProvider(asText(v));
}

function airbags(v: unknown): LotInput["airbags"] | undefined {
  const s = asText(v).toLowerCase();
  if (!s) return undefined;
  if (s.includes("deployed") && !s.includes("not") && !s.includes("intact")) return "deployed";
  if (s.includes("intact") || s.includes("not deployed")) return "not_deployed";
  return undefined;
}

function runStatus(v: unknown): LotInput["runStatus"] | undefined {
  const s = asText(v).toLowerCase();
  if (!s) return undefined;
  if (s.includes("run") && s.includes("drive")) return "run_drive";
  if (s.includes("start")) return s.includes("not") || s.includes("won") ? "no_start" : "starts";
  if (s.includes("stationary")) return "no_start";
  return undefined;
}

const IMAGE_KEY = /img|image|photo|pic|thumb|media/i;
const IMAGE_EXT = /\.(jpe?g|png|webp)(\?|$)/i;
const SMALL = /thumb|small|mini|preview|_t\.|_s\./i;
const LARGE = /hd|full|large|big|orig|high/i;

function urlsIn(value: string): string[] {
  const t = value.trim();
  if (!t) return [];
  if (t.startsWith("[") || t.startsWith("{")) {
    try {
      return collectImages(JSON.parse(t), "image", 0);
    } catch {}
  }
  return t
    .split(/[\s,;|]+/)
    .map((u) => (u.startsWith("//") ? `https:${u}` : u.replace(/^http:\/\//i, "https://")))
    .filter((u) => /^https:\/\//i.test(u));
}

function collectImages(value: unknown, key: string, depth: number): string[] {
  if (depth > 5 || value === null || value === undefined) return [];
  if (typeof value === "string") {
    const urls = urlsIn(value);
    return IMAGE_KEY.test(key) ? urls : urls.filter((u) => IMAGE_EXT.test(u));
  }
  if (Array.isArray(value)) return value.flatMap((v) => collectImages(v, key, depth + 1));
  if (isRec(value)) return Object.entries(value).flatMap(([k, v]) => collectImages(v, IMAGE_KEY.test(k) ? k : key, depth + 1));
  return [];
}

export function extractPhotos(record: unknown): string[] {
  const all = [...new Set(collectImages(record, "", 0))];
  const large = all.filter((u) => !SMALL.test(u));
  const list = large.length ? large : all;
  return list.sort((a, b) => Number(LARGE.test(b)) - Number(LARGE.test(a)));
}

export function mapProviderRecord(raw: unknown): MappedLot | null {
  const root = isRec(raw) && isRec(raw.data) ? raw.data : isRec(raw) && Array.isArray(raw.data) ? raw.data[0] : isRec(raw) && isRec(raw.result) ? raw.result : isRec(raw) && Array.isArray(raw.result) ? raw.result[0] : raw;
  if (!isRec(root)) return null;
  const h = newestHistory(root);
  const both = (keys: string[]) => pick(h, keys) ?? pick(root, keys);

  const lot: Partial<LotInput> = {};
  const set = <K extends keyof LotInput>(k: K, v: LotInput[K] | undefined | "" | 0) => {
    if (v !== undefined && v !== "" && v !== 0) lot[k] = v as LotInput[K];
  };

  set("vin", asText(pick(root, ["vin", "VIN"])).toUpperCase());
  set("make", asText(pick(root, ["make", "brand"])));
  set("model", [asText(pick(root, ["model"])), asText(pick(root, ["trim", "series"]))].filter(Boolean).join(" "));
  set("year", Math.round(asNumber(pick(root, ["year", "model_year"]))));
  const odo = Math.round(asNumber(both(["odometer", "mileage"])));
  if (odo > 0) {
    lot.mileage = odo;
    lot.mileageUnit = /km/i.test(asText(both(["odometer_unit", "odometer_type"]))) ? "km" : "mi";
  }
  set("engineCc", engineCc(both(["engine", "engine_size", "engine_volume", "displacement"])));
  set("fuel", fuel(both(["fuel", "fuel_type"])));
  set("auction", auctionName(both(["auction", "auction_name", "site"])));
  set("lotNumber", asText(both(["lot_number", "lot", "lot_id", "stock_number"])));
  set("primaryDamage", asText(both(["primary_damage", "damage_primary", "damage"])));
  set("secondaryDamage", asText(both(["secondary_damage", "damage_secondary"])));
  set("titleType", asText(both(["title_type", "title", "document", "doc_type"])));
  set("airbags", airbags(both(["airbags", "airbag"])));
  set("runStatus", runStatus(both(["run_status", "condition", "highlights", "start_code"])));

  const photoUrls = extractPhotos(root);

  const salePrice = Math.round(asNumber(pick(h, ["final_bid", "sale_price"])));
  const lastSale = Object.keys(h).length
    ? {
        date: asText(h.sale_date),
        status: asText(h.sale_status),
        priceUsd: salePrice,
        auction: asText(h.auction),
      }
    : undefined;

  return { lot, photoUrls: [...new Set(photoUrls)], lastSale };
}

export function salePricesFrom(raw: unknown, allowed?: AuctionName[]): number[] {
  const list = isRec(raw) && Array.isArray(raw.result) ? raw.result : isRec(raw) && Array.isArray(raw.data) ? raw.data : Array.isArray(raw) ? raw : [];
  const prices: number[] = [];
  for (const item of list) {
    if (!isRec(item)) continue;
    const h = newestHistory(item, true);
    if (allowed) {
      const a = auctionFromProvider(asText(pick(h, ["auction", "auction_name"]) ?? pick(item, ["auction_name", "auction"])));
      if (a && !allowed.includes(a)) continue;
    }
    const status = asText(h.sale_status).toLowerCase();
    if (status && (!/sold|продан/.test(status) || /not|unsold|no sale|не продан/.test(status))) continue;
    const price = asNumber(pick(item, ["sale_price"]) ?? pick(h, ["final_bid", "sale_price"]));
    if (price > 0) prices.push(price);
  }
  return prices;
}

