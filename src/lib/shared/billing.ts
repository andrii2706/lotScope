import type {
  BillingConfig,
  BillingPack,
  BillingPeriod,
  BillingPlan,
  BillingProvider,
  BlockReason,
  Buyer,
  GuestSettings,
  PaidAmount,
  PerCarSettings,
  ReferralTerms,
  ProviderOption,
  SellerDetails,
  Subscription,
} from "@/types/billing";
import { L, localeOf } from "./i18n.ts";

export const PROVIDERS: BillingProvider[] = ["wayforpay", "liqpay", "stripe", "invoice"];
export const EXPIRING_DAYS = 5;
export const INVOICE_VALID_DAYS = 5;
export const MAX_SEATS = 500;
export const MAX_PRICE = 100_000;
export const MAX_CREDITS = 100_000;
export const DAY_MS = 86_400_000;

export const PROVIDER_LABEL: Record<BillingProvider, string> = L({
  wayforpay: "Картка · WayForPay",
  liqpay: "Картка · LiqPay",
  stripe: "Картка · Stripe",
  invoice: "Рахунок для безготівкової оплати",
});

export const PROVIDER_HINT: Record<BillingProvider, string> = L({
  wayforpay: "Visa, Mastercard, Apple Pay, Google Pay. Оплата в гривнях за курсом НБУ.",
  liqpay: "Visa, Mastercard, Приват24. Оплата в гривнях за курсом НБУ.",
  stripe: "Для карток з-за кордону.",
  invoice: "PDF-рахунок на реквізити компанії. Аналізи додаються після надходження оплати.",
});

export const ORDER_STATUS_LABEL = L({
  pending: "Очікує оплати",
  paid: "Оплачено",
  failed: "Не пройшла",
  cancelled: "Скасовано",
});

export const PERIOD_LABEL: Record<BillingPeriod, string> = L({ month: "Щомісяця", year: "Щороку" });

const num = (v: unknown, max: number, digits = 2) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
  if (!Number.isFinite(n) || n <= 0) return 0;
  const f = 10 ** digits;
  return Math.min(max, Math.round(n * f) / f);
};
const int = (v: unknown, max: number) => Math.floor(num(v, max, 0));
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const idOf = (v: unknown, fallback: string) => {
  const s = typeof v === "string" ? v.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24) : "";
  return s || fallback;
};

function uniqueIds<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.map((item, i) => {
    let id = item.id;
    if (seen.has(id)) id = `${id}-${i + 1}`;
    seen.add(id);
    return { ...item, id };
  });
}

export function normalizePlans(raw: unknown): BillingPlan[] {
  if (!Array.isArray(raw)) return [];
  const plans = raw.slice(0, 8).map((p, i): BillingPlan => {
    const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
    return {
      id: idOf(o.id, `plan${i + 1}`),
      name: str(o.name, 40),
      usd: num(o.usd, MAX_PRICE),
      pln: num(o.pln, MAX_PRICE),
      analyses: int(o.analyses, MAX_CREDITS),
      note: str(o.note, 160),
      enabled: o.enabled !== false,
    };
  });
  return uniqueIds(plans.filter((p) => p.name));
}

export function normalizePacks(raw: unknown): BillingPack[] {
  if (!Array.isArray(raw)) return [];
  const packs = raw.slice(0, 8).map((p, i): BillingPack => {
    const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
    return { id: idOf(o.id, `pack${i + 1}`), analyses: int(o.analyses, MAX_CREDITS), usd: num(o.usd, MAX_PRICE), pln: num(o.pln, MAX_PRICE) };
  });
  return uniqueIds(packs.filter((p) => p.analyses > 0));
}

export function normalizeGuest(raw: unknown): GuestSettings {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return { freePerUser: int(o.freePerUser, 100), dailyCap: int(o.dailyCap, 10_000), fullReportUsd: num(o.fullReportUsd, 1000), fullReportPln: num(o.fullReportPln, 5000) };
}

export function normalizePerCar(raw: unknown): PerCarSettings {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return { usd: num(o.usd, MAX_PRICE), pln: num(o.pln, MAX_PRICE), dueDays: Math.max(1, Math.min(60, int(o.dueDays, 60) || 10)) };
}

export const REFERRAL_DEFAULTS: ReferralTerms = { discountPct: 50, bonusMonths: 1, partnerPct: 20, months: 12, partnerDiscount: true };

export function normalizeReferral(raw: unknown): ReferralTerms {
  if (!raw || typeof raw !== "object") return REFERRAL_DEFAULTS;
  const o = raw as Record<string, unknown>;
  const pct = (v: unknown) => Math.min(100, Math.max(0, Number.isFinite(Number(v)) ? Math.round(Number(v) * 100) / 100 : 0));
  return {
    discountPct: pct(o.discountPct),
    bonusMonths: Math.min(12, Math.max(0, Math.floor(Number(o.bonusMonths) || 0))),
    partnerPct: pct(o.partnerPct),
    months: Math.min(120, Math.max(1, Math.floor(Number(o.months) || 12))),
    partnerDiscount: o.partnerDiscount !== false,
  };
}

export function normalizeSeller(raw: unknown): SellerDetails {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return { name: str(o.name, 160), code: str(o.code, 20), iban: str(o.iban, 40).replace(/\s/g, ""), bank: str(o.bank, 120), address: str(o.address, 200), note: str(o.note, 300) };
}

export function normalizeBillingConfig(raw: unknown): BillingConfig {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const p = (o.providers && typeof o.providers === "object" ? o.providers : {}) as Record<string, unknown>;
  return {
    plans: normalizePlans(o.plans),
    packs: normalizePacks(o.packs),
    yearlyDiscountPct: Math.min(90, int(o.yearlyDiscountPct, 90)),
    providers: Object.fromEntries(PROVIDERS.map((id) => [id, p[id] !== false])) as Record<BillingProvider, boolean>,
    seller: normalizeSeller(o.seller),
    guest: normalizeGuest(o.guest),
    perCar: normalizePerCar(o.perCar),
    referral: normalizeReferral(o.referral),
  };
}

export function normalizeBuyer(raw: unknown): Buyer {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return { name: str(o.name, 160), code: str(o.code, 20) };
}

export const CONTRACT: Subscription = { mode: "contract", planId: "", seats: 0, period: "month", anchor: null, until: null, paid: null, cap: 0 };

const isoOrNull = (v: unknown) => (typeof v === "string" && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null);

export function normalizeSubscription(raw: unknown): Subscription {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const mode = o.mode === "plan" || o.mode === "none" || o.mode === "cars" ? o.mode : "contract";
  if (mode === "contract") return CONTRACT;
  const paid = o.paid && typeof o.paid === "object" ? (o.paid as Record<string, unknown>) : null;
  return {
    mode,
    planId: idOf(o.planId, ""),
    seats: Math.max(mode === "plan" ? 1 : 0, int(o.seats, MAX_SEATS)),
    period: o.period === "year" ? "year" : "month",
    anchor: isoOrNull(o.anchor),
    until: isoOrNull(o.until),
    paid: paid && num(paid.amount, 10_000_000) > 0 && typeof paid.currency === "string" ? { amount: num(paid.amount, 10_000_000), currency: paid.currency.slice(0, 3).toUpperCase() } : null,
    cap: mode === "cars" ? int(o.cap, MAX_CREDITS) : 0,
  };
}

export function addMonths(iso: string, months: number): string {
  const d = new Date(iso);
  const day = d.getUTCDate();
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return target.toISOString();
}

export const addPeriod = (iso: string, period: BillingPeriod) => addMonths(iso, period === "year" ? 12 : 1);

export function cycleOf(anchor: string, now: Date): { start: string; end: string } {
  const t = now.getTime();
  let k = 0;
  while (k < 1200 && Date.parse(addMonths(anchor, k + 1)) <= t) k++;
  return { start: addMonths(anchor, k), end: addMonths(anchor, k + 1) };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function planPrice(plan: Pick<BillingPlan, "usd" | "pln">, seats: number, period: BillingPeriod, discountPct: number, currency: "USD" | "PLN"): number {
  const unit = currency === "PLN" ? plan.pln : plan.usd;
  const month = unit * seats;
  return round2(period === "year" ? month * 12 * (1 - discountPct / 100) : month);
}

export function prorationCredit(sub: Subscription, now: Date, currency: string): number {
  if (sub.mode !== "plan" || !sub.until || !sub.paid || sub.paid.currency !== currency) return 0;
  const end = Date.parse(sub.until);
  if (end <= now.getTime()) return 0;
  const start = Date.parse(addMonths(sub.until, sub.period === "year" ? -12 : -1));
  const total = end - start;
  if (total <= 0) return 0;
  return round2((sub.paid.amount * (end - now.getTime())) / total);
}

export const subscriptionKey = (sub: Subscription) => [sub.mode, sub.planId, sub.seats, sub.period, sub.until ?? ""].join("|");

export function staleOrder(item: { credit?: unknown; from?: unknown }, current: Subscription, createdAt: Date, now: Date): boolean {
  if (!(Number(item.credit) > 0)) return false;
  return item.from !== subscriptionKey(current) || now.getTime() - createdAt.getTime() > INVOICE_VALID_DAYS * DAY_MS;
}

export function samePlan(sub: Subscription, planId: string, seats: number, period: BillingPeriod): boolean {
  return sub.mode === "plan" && sub.planId === planId && sub.seats === seats && sub.period === period;
}

export function applyPlanPayment(sub: Subscription, item: { planId: string; seats: number; period: BillingPeriod }, paid: PaidAmount, now: Date): Subscription {
  const nowIso = now.toISOString();
  const extend = samePlan(sub, item.planId, item.seats, item.period) && sub.until !== null && Date.parse(sub.until) > now.getTime();
  const from = extend && sub.until ? sub.until : nowIso;
  return {
    mode: "plan",
    planId: item.planId,
    seats: item.seats,
    period: item.period,
    anchor: extend && sub.anchor ? sub.anchor : nowIso,
    until: addPeriod(from, item.period),
    paid,
    cap: 0,
  };
}

export function subscriptionState(sub: Subscription, now: Date): { active: boolean; expiring: boolean } {
  if (sub.mode === "contract" || sub.mode === "cars") return { active: true, expiring: false };
  if (sub.mode === "none" || !sub.until) return { active: false, expiring: false };
  const left = Date.parse(sub.until) - now.getTime();
  return { active: left > 0, expiring: left > 0 && left < EXPIRING_DAYS * DAY_MS };
}

export function blockReason(sub: Subscription, now: Date, left: number, pack: number, overdue = false): BlockReason | null {
  if (sub.mode === "contract") return null;
  if (sub.mode === "cars") return overdue ? "unpaid" : left > 0 || pack > 0 ? null : "empty";
  if (sub.mode === "none") return pack > 0 ? null : "none";
  if (!subscriptionState(sub, now).active) return pack > 0 ? null : "expired";
  return left > 0 || pack > 0 ? null : "empty";
}

export function usageSource(sub: Subscription, now: Date, left: number, pack: number, overdue = false): "plan" | "pack" | null {
  if (sub.mode === "contract") return null;
  if (sub.mode === "cars") return overdue ? null : left > 0 ? "plan" : pack > 0 ? "pack" : null;
  if (sub.mode === "plan" && subscriptionState(sub, now).active && left > 0) return "plan";
  return pack > 0 ? "pack" : null;
}

export function chargeIn(amount: number, base: "USD" | "PLN", provider: BillingProvider, usdUah: number): PaidAmount | null {
  if (base === "PLN") return { amount: round2(amount), currency: "PLN" };
  if (provider === "stripe") return { amount: round2(amount), currency: "USD" };
  if (!(usdUah > 0)) return null;
  return { amount: round2(amount * usdUah), currency: "UAH" };
}

export function providerOptions(market: "ua" | "pl", enabled: Record<BillingProvider, boolean>, configured: Record<BillingProvider, boolean>): ProviderOption[] {
  const allowed: BillingProvider[] = market === "pl" ? ["stripe", "invoice"] : ["wayforpay", "liqpay", "stripe", "invoice"];
  return allowed
    .filter((id) => enabled[id] && configured[id])
    .map((id) => ({ id, currency: market === "pl" ? "PLN" : id === "stripe" ? "USD" : "UAH" }));
}

export function invoiceNumber(seq: number, at: Date): string {
  return `LS-${at.getUTCFullYear()}-${String(seq).padStart(4, "0")}`;
}

export const SEAT_ROLES = ["manager", "lead"] as const;

export const takesSeat = (role: string) => (SEAT_ROLES as readonly string[]).includes(role);

export const seatsLeft = (sub: Subscription, used: number) => (sub.mode === "plan" ? Math.max(0, sub.seats - used) : Infinity);

const SIGN: Record<string, string> = { USD: "$", PLN: "zł", UAH: "грн", EUR: "€" };

export function fmtMoney(amount: number, currency: string, format: (n: number, o: Intl.NumberFormatOptions) => string): string {
  const whole = Math.abs(amount - Math.round(amount)) < 0.005;
  return `${format(amount, { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })} ${SIGN[currency] ?? currency}`;
}

export function referralDiscount(monthly: number, pct: number, total: number): number {
  if (!(pct > 0) || !(monthly > 0)) return 0;
  return Math.min(round2(total), round2((monthly * pct) / 100));
}

export function commissionOf(amount: number, pct: number): number {
  return pct > 0 && amount > 0 ? round2((amount * pct) / 100) : 0;
}

export function withinReferral(at: string, months: number, paidAt: Date): boolean {
  const start = Date.parse(at);
  return Number.isFinite(start) && paidAt.getTime() >= start && paidAt.getTime() < Date.parse(addMonths(new Date(start).toISOString(), months));
}

export function extendBy(sub: Subscription, months: number, now: Date): Subscription | null {
  if (sub.mode !== "plan" || months <= 0) return null;
  const live = sub.until !== null && Date.parse(sub.until) > now.getTime();
  const from = live && sub.until ? sub.until : now.toISOString();
  return { ...sub, anchor: live && sub.anchor ? sub.anchor : now.toISOString(), until: addMonths(from, months) };
}

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function previousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export function monthsToBill(startMonth: string, currentMonth: string, billed: Set<string>, limit = 3): string[] {
  const out: string[] = [];
  let m = previousMonth(currentMonth);
  if (!MONTH_RE.test(startMonth) || !MONTH_RE.test(currentMonth)) return out;
  for (let i = 0; i < 24 && out.length < limit && m >= startMonth; i++) {
    if (!billed.has(m)) out.unshift(m);
    m = previousMonth(m);
  }
  return out;
}

export const carsAmount = (cars: number, unit: number) => round2(cars * unit);

export function monthLabel(month: string): string {
  if (!MONTH_RE.test(month)) return month;
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(localeOf(), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}
