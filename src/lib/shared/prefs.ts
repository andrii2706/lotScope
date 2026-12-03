import type { Goals, UserPrefs } from "@/types/prefs";

const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(10_000, Math.max(0, Math.round(v))) : 0);

export function normalizeGoals(raw: unknown): Goals | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  return { analyses: count(o.analyses), contacts: count(o.contacts), deals: count(o.deals) };
}

export function normalizePrefs(raw: unknown): UserPrefs {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const n = (o.notify && typeof o.notify === "object" ? o.notify : {}) as Record<string, unknown>;
  return {
    notify: { telegram: bool(n.telegram, true), push: bool(n.push, true), digest: bool(n.digest, true) },
    goals: normalizeGoals(o.goals),
  };
}

export function goalsFor(prefs: UserPrefs, company: { goalAnalyses: number; goalContacts: number; goalDeals: number }): Goals {
  return prefs.goals ?? { analyses: company.goalAnalyses, contacts: company.goalContacts, deals: company.goalDeals };
}
