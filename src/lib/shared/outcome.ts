import type { ClientOutcome, ClientStatus, LostReason } from "@/types/clients";
import { L } from "./i18n.ts";

export const LOST_REASONS: LostReason[] = ["price", "elsewhere", "outbid", "no_lots", "changed", "no_answer", "other"];

export const LOST_REASON_LABEL: Record<LostReason, string> = L({
  price: "Дорого, не вклався в бюджет",
  elsewhere: "Купив деінде",
  outbid: "Програли торги",
  no_lots: "Не знайшли підходящий лот",
  changed: "Передумав купувати",
  no_answer: "Перестав відповідати",
  other: "Інше",
});

export const isLostReason = (v: unknown): v is LostReason => typeof v === "string" && (LOST_REASONS as string[]).includes(v);

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max) : "");

function dateOf(v: unknown, now: number): string {
  const at = typeof v === "string" ? Date.parse(v) : NaN;
  if (!Number.isFinite(at) || at > now + 86_400_000 || at < now - 5 * 365 * 86_400_000) return new Date(now).toISOString();
  return new Date(at).toISOString();
}

export function normalizeOutcome(raw: unknown, now = Date.now()): ClientOutcome | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.kind === "bought") {
    const price = typeof o.priceUsd === "number" && Number.isFinite(o.priceUsd) ? Math.round(Math.min(Math.max(o.priceUsd, 0), 1_000_000)) : 0;
    const car = str(o.car, 120);
    const reportId = str(o.reportId, 40) || null;
    if (!car && !reportId) return null;
    return { kind: "bought", car, reportId, priceUsd: price, at: dateOf(o.at, now), note: str(o.note, 500) };
  }
  if (o.kind === "lost") {
    return { kind: "lost", reason: isLostReason(o.reason) ? o.reason : "other", note: str(o.note, 500), at: dateOf(o.at, now) };
  }
  return null;
}

export const outcomeKindFor = (status: ClientStatus): ClientOutcome["kind"] | null =>
  status === "bought" || status === "delivered" ? "bought" : status === "lost" ? "lost" : null;
