import type { MemberStats, MetricKey, PeriodPreset, StatsBucket } from "@/types/team";
import { L } from "./i18n.ts";

export const METRICS: MetricKey[] = ["analyses", "saved", "pdfs", "unlocks", "logins", "clientsNew", "contacts", "bought"];

export const AUDIT_METRIC: Partial<Record<MetricKey, string>> = {
  analyses: "analyze",
  saved: "report_save",
  pdfs: "report_pdf",
  unlocks: "unlock",
  logins: "login",
};

export const METRIC_LABEL: Record<MetricKey, string> = L({
  analyses: "Аналізи",
  saved: "Збережені звіти",
  pdfs: "PDF для клієнтів",
  unlocks: "Відкриті лоти",
  logins: "Входи",
  clientsNew: "Нові клієнти",
  contacts: "Контакти з клієнтами",
  bought: "Покупки",
});

export const PERIODS: PeriodPreset[] = ["7d", "30d", "90d", "12m"];

export const PERIOD_LABEL: Record<PeriodPreset, string> = L({
  "7d": "7 днів",
  "30d": "30 днів",
  "90d": "90 днів",
  "12m": "12 місяців",
});

export const isPeriod = (v: unknown): v is PeriodPreset => typeof v === "string" && (PERIODS as string[]).includes(v);

const DAY = 86_400_000;

function startOfUtcDay(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function startOfUtcWeek(ms: number): number {
  const day = startOfUtcDay(ms);
  const dow = (new Date(day).getUTCDay() + 6) % 7;
  return day - dow * DAY;
}

function startOfUtcMonth(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

export interface PeriodRange {
  from: string;
  to: string;
  prevFrom: string;
  bucket: StatsBucket;
}

export function periodRange(preset: PeriodPreset, now = Date.now()): PeriodRange {
  const to = now;
  let from: number;
  let bucket: StatsBucket;
  if (preset === "12m") {
    const d = new Date(now);
    from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 11, 1);
    bucket = "month";
  } else if (preset === "90d") {
    from = startOfUtcWeek(startOfUtcDay(now) - 89 * DAY);
    bucket = "week";
  } else {
    from = startOfUtcDay(now) - ((preset === "7d" ? 7 : 30) - 1) * DAY;
    bucket = "day";
  }
  const prevFrom = from - (to - from);
  return { from: new Date(from).toISOString(), to: new Date(to).toISOString(), prevFrom: new Date(prevFrom).toISOString(), bucket };
}

export function bucketKeys(range: PeriodRange): string[] {
  const keys: string[] = [];
  const end = Date.parse(range.to);
  let cur = range.bucket === "month" ? startOfUtcMonth(Date.parse(range.from)) : range.bucket === "week" ? startOfUtcWeek(Date.parse(range.from)) : startOfUtcDay(Date.parse(range.from));
  while (cur <= end && keys.length < 400) {
    keys.push(new Date(cur).toISOString().slice(0, 10));
    if (range.bucket === "month") {
      const d = new Date(cur);
      cur = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
    } else {
      cur += (range.bucket === "week" ? 7 : 1) * DAY;
    }
  }
  return keys;
}

export function emptyMetrics(): Record<MetricKey, number> {
  return { analyses: 0, saved: 0, pdfs: 0, unlocks: 0, logins: 0, clientsNew: 0, contacts: 0, bought: 0 };
}

export function deltaPct(cur: number, prev: number): number | null {
  if (!prev) return cur ? null : 0;
  return Math.round(((cur - prev) / prev) * 100);
}

export function conversionPct(bought: number, created: number): number | null {
  return created ? Math.round((bought / created) * 100) : null;
}

export type Signal = "idle" | "noSaves" | "overdue" | "stale" | "unapproved" | "drop";

export const SIGNAL_LABEL: Record<Signal, string> = L({
  idle: "Не заходив понад 7 днів",
  noSaves: "Робить аналізи, але не зберігає звіти",
  overdue: "Є прострочені кроки з клієнтами",
  stale: "Є клієнти без контакту 7+ днів",
  unapproved: "Звіти без погодження понад 24 год",
  drop: "Активність упала більш ніж удвічі",
});

export function signalsFor(m: MemberStats, now = Date.now()): Signal[] {
  const out: Signal[] = [];
  if (!m.active) return out;
  const seen = m.lastSeen ? Date.parse(m.lastSeen) : 0;
  if (!seen || now - seen > 7 * DAY) out.push("idle");
  if (m.cur.analyses >= 3 && m.cur.saved === 0) out.push("noSaves");
  if (m.overdue > 0) out.push("overdue");
  if ((m.stale ?? 0) > 0) out.push("stale");
  if ((m.unapproved ?? 0) > 0) out.push("unapproved");
  const cur = m.cur.analyses + m.cur.contacts;
  const prev = m.prev.analyses + m.prev.contacts;
  if (prev >= 4 && cur * 2 < prev) out.push("drop");
  return out;
}

export function toCsv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((v) => {
    const s = String(v);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\n");
}
