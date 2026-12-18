import type { ReferralTerms } from "@/types/billing";
import type { MoneySum, Referral, ReferralKind } from "@/types/partners";
import { round2 } from "./billing.ts";
import { normalizeRefCode } from "./refCode.ts";

export const PARTNER_PARAM = "partner";
export const REF_PARAM = "ref";

const pct = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n * 100) / 100)) : 0;
};

export function normalizeReferralState(raw: unknown): Referral | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const kind: ReferralKind | null = o.kind === "company" || o.kind === "partner" ? o.kind : null;
  const id = typeof o.id === "string" ? o.id.slice(0, 64) : "";
  const at = typeof o.at === "string" && Number.isFinite(Date.parse(o.at)) ? new Date(o.at).toISOString() : "";
  if (!kind || !id || !at) return null;
  return {
    kind,
    id,
    code: typeof o.code === "string" ? o.code.slice(0, 40) : "",
    at,
    discountPct: pct(o.discountPct),
    bonusMonths: kind === "company" ? Math.min(12, Math.max(0, Math.floor(Number(o.bonusMonths) || 0))) : 0,
    commissionPct: kind === "partner" ? pct(o.commissionPct) : 0,
    months: Math.min(120, Math.max(1, Math.floor(Number(o.months) || 12))),
    discountUsed: o.discountUsed === true,
    bonus: o.bonus === "auto" || o.bonus === "manual" ? o.bonus : "",
  };
}

export function makeReferral(kind: ReferralKind, id: string, code: string, terms: ReferralTerms, commissionPct: number, now: Date): Referral {
  return {
    kind,
    id,
    code,
    at: now.toISOString(),
    discountPct: kind === "company" || terms.partnerDiscount ? terms.discountPct : 0,
    bonusMonths: kind === "company" ? terms.bonusMonths : 0,
    commissionPct: kind === "partner" ? pct(commissionPct) : 0,
    months: terms.months,
    discountUsed: false,
    bonus: "",
  };
}

export function pendingDiscount(ref: Referral | null): number {
  return ref && !ref.discountUsed && ref.discountPct > 0 ? ref.discountPct : 0;
}

export const partnerCode = (v: unknown) => normalizeRefCode(v);

export function sourceValue(kind: ReferralKind, id: string): string {
  return `${kind}:${id}`;
}

export function parseSource(v: unknown): { kind: ReferralKind; id: string } | null {
  if (typeof v !== "string") return null;
  const m = /^(company|partner):([A-Za-z0-9_-]{1,64})$/.exec(v.trim());
  return m ? { kind: m[1] as ReferralKind, id: m[2] } : null;
}

export function sumMoney(rows: MoneySum[]): MoneySum[] {
  const by = new Map<string, number>();
  for (const r of rows) if (r.amount) by.set(r.currency, round2((by.get(r.currency) ?? 0) + r.amount));
  return [...by.entries()].map(([currency, amount]) => ({ amount, currency })).sort((a, b) => a.currency.localeCompare(b.currency));
}

