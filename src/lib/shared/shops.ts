import type { Analysis, LotInput } from "@/types/report";
import type { QuoteCurrency, RepairShop, RepairShopInput, ReportShopsData, ShopMatch, ShopPriceLevel, ShopQuote, ShopRequestView, ShopSnapshot, ShopSpec } from "@/types/shops";

export const SHOP_SPECS: ShopSpec[] = ["body", "paint", "frame", "electrics", "ev", "mechanics"];
export const SHOP_PRICE_LEVELS: ShopPriceLevel[] = ["low", "mid", "high"];
export const QUOTE_CURRENCIES: QuoteCurrency[] = ["uah", "usd", "pln"];
export const SHOP_LINK_DAYS = 14;
export const SHOP_TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
export const SHOP_LABOR_SHARE = 0.4;
export const SHOP_SHOWN = 3;
export const MAX_SHOPS = 100;

const MECHANICS = ["двигун", "мотор", "радіатор", "підвіск", "ходов", "коробк", "кпп", "трансміс", "silnik", "chłodnic", "zawiesz", "skrzyni", "engine", "radiator", "suspension", "transmission", "gearbox", "axle"];
const ELECTRICS = ["проводк", "електр", "датчик", "блок керув", "акумулятор", "przewod", "czujnik", "elektr", "akumulator", "wiring", "sensor", "control module", "battery"];

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const hasWord = (text: string, words: string[]) => {
  const s = text.toLowerCase();
  return words.some((w) => s.includes(w));
};

export function normalizeShop(input: unknown): RepairShopInput | null {
  const o = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const name = clean(o.name, 120);
  if (!name) return null;
  const specs = Array.isArray(o.specs) ? SHOP_SPECS.filter((s) => (o.specs as unknown[]).includes(s)) : [];
  const rateNum = typeof o.rate === "number" ? o.rate : typeof o.rate === "string" && o.rate.trim() ? Number(o.rate.replace(",", ".")) : NaN;
  const rate = Number.isFinite(rateNum) && rateNum > 0 ? Math.min(100000, Math.round(rateNum * 100) / 100) : null;
  const priceLevel = SHOP_PRICE_LEVELS.find((p) => p === o.priceLevel) ?? "mid";
  const ratingNum = Math.round(Number(o.rating));
  const rating = Number.isFinite(ratingNum) ? Math.min(5, Math.max(0, ratingNum)) : 0;
  const email = clean(o.email, 160);
  return {
    name,
    city: clean(o.city, 80),
    phone: clean(o.phone, 40),
    contact: clean(o.contact, 80),
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "",
    specs,
    rate,
    priceLevel,
    rating,
    note: clean(o.note, 300),
    active: o.active !== false,
  };
}

export function shopNeeds(a: Pick<Analysis, "damagedParts" | "structuralRisk" | "airbagAssessment" | "repairMaxUsd">, lot: Pick<LotInput, "fuel">): ShopSpec[] {
  const needs = new Set<ShopSpec>();
  const parts = a.damagedParts ?? [];
  const work = parts.filter((p) => p.action !== "inspect");
  if (work.length > 0 || a.repairMaxUsd > 0) needs.add("body");
  if (work.length > 0) needs.add("paint");
  if (a.structuralRisk === "high" || a.structuralRisk === "medium") needs.add("frame");
  if (lot.fuel === "electric") needs.add("ev");
  if (a.airbagAssessment === "deployed" || parts.some((p) => hasWord(p.part, ELECTRICS))) needs.add("electrics");
  if (parts.some((p) => hasWord(p.part, MECHANICS))) needs.add("mechanics");
  return SHOP_SPECS.filter((s) => needs.has(s));
}

const round50 = (v: number) => Math.max(0, Math.round(v / 50) * 50);

export function shopRepairRange(range: { min: number; max: number }, companyRate: number, shopRate: number | null): { min: number; max: number } | null {
  if (shopRate == null || !(shopRate > 0) || !(companyRate > 0)) return null;
  const factor = 1 - SHOP_LABOR_SHARE + SHOP_LABOR_SHARE * (shopRate / companyRate);
  return { min: round50(range.min * factor), max: round50(range.max * factor) };
}

export function matchShops(shops: RepairShop[], needs: ShopSpec[], range: { min: number; max: number }, companyRate: number): { matches: ShopMatch[]; skipped: number } {
  const active = shops.filter((s) => s.active);
  const rows: ShopMatch[] = active.map((shop) => {
    const covered = needs.filter((n) => shop.specs.includes(n));
    const missing = needs.filter((n) => !shop.specs.includes(n));
    const repair = shopRepairRange(range, companyRate, shop.rate);
    return { shop, covered, missing, full: missing.length === 0, repairMinUsd: repair?.min ?? null, repairMaxUsd: repair?.max ?? null };
  });
  const fit = rows.filter((r) => r.full || r.covered.length > 0);
  const pool = fit.some((r) => r.full) ? fit.filter((r) => r.full) : fit;
  const matches = [...pool]
    .sort((a, b) => b.covered.length - a.covered.length || b.shop.rating - a.shop.rating || a.shop.name.localeCompare(b.shop.name))
    .slice(0, SHOP_SHOWN);
  return { matches, skipped: active.length - matches.length };
}

export function quoteUsd(amount: number, currency: QuoteCurrency, rates: { usdUah: number; usdPln: number }): number {
  if (currency === "usd") return Math.round(amount);
  const rate = currency === "uah" ? rates.usdUah : rates.usdPln;
  return rate > 0 ? Math.round(amount / rate) : 0;
}

export function normalizeQuote(input: unknown, rates: { usdUah: number; usdPln: number }, now = new Date()): ShopQuote | null {
  const o = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const amount = Math.round(Number(o.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) return null;
  const currency = QUOTE_CURRENCIES.find((c) => c === o.currency);
  if (!currency) return null;
  const daysNum = Math.round(Number(o.days));
  const days = Number.isFinite(daysNum) ? Math.min(365, Math.max(0, daysNum)) : 0;
  const amountUsd = quoteUsd(amount, currency, rates);
  if (amountUsd <= 0) return null;
  return { amount, currency, amountUsd, days, comment: typeof o.comment === "string" ? o.comment.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 1000) : "", name: clean(o.name, 80), at: now.toISOString() };
}

export interface ShopCard {
  key: string;
  match: ShopMatch | null;
  snapshot: ShopSnapshot;
  request: ShopRequestView | null;
}

export function shopCards(data: Pick<ReportShopsData, "matches" | "requests">): ShopCard[] {
  const latest = new Map<string, ShopRequestView>();
  for (const r of data.requests) if (r.shopId && !latest.has(r.shopId)) latest.set(r.shopId, r);
  const cards: ShopCard[] = data.matches.map((m) => ({ key: m.shop.id, match: m, snapshot: { name: m.shop.name, city: m.shop.city, phone: m.shop.phone }, request: latest.get(m.shop.id) ?? null }));
  const shown = new Set(cards.map((c) => c.key));
  for (const r of data.requests) {
    if (r.shopId && shown.has(r.shopId)) continue;
    if (r.shopId) shown.add(r.shopId);
    cards.push({ key: r.id, match: null, snapshot: r.shop, request: r });
  }
  return cards;
}

export const clientShopCards = (data: Pick<ReportShopsData, "matches" | "requests">): ShopCard[] => shopCards(data).filter((c) => c.match || c.request?.quote);
