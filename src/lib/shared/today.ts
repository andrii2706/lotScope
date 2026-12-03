import { OPEN_STATUSES, contactFreshness } from "./clients.ts";
import { t } from "./i18n.ts";
import type { ClientStatus, ClientSummary } from "@/types/clients";

const DAY_MS = 86_400_000;

export interface StaleClient {
  client: ClientSummary;
  days: number;
  never: boolean;
}

export function staleClients(clients: ClientSummary[], now = Date.now()): StaleClient[] {
  const out: StaleClient[] = [];
  for (const c of clients) {
    const f = contactFreshness(c, now);
    if (f && (f.level === "stale" || f.level === "never")) out.push({ client: c, days: f.days, never: f.level === "never" });
  }
  return out.sort((a, b) => b.days - a.days);
}

export function funnelCounts(clients: ClientSummary[]): { status: ClientStatus; count: number }[] {
  return OPEN_STATUSES.map((status) => ({ status, count: clients.filter((c) => c.status === status).length }));
}

export function stepTiming(nextAt: string, now = Date.now()): { late: boolean; days: number } {
  const at = Date.parse(nextAt);
  if (!Number.isFinite(at) || at >= now) return { late: false, days: 0 };
  return { late: true, days: Math.floor((now - at) / DAY_MS) };
}

export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return t("Доброго ранку");
  if (hour >= 12 && hour < 18) return t("Доброго дня");
  return t("Доброго вечора");
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

export function goalShare(done: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.max(0, Math.min(1, done / goal));
}
