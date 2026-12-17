import { t } from "./i18n.ts";
import type { Report } from "@/types/report";
import type { AccuracyGroup, AccuracyPeriod, AccuracyReport, AccuracyRow, AccuracySummary, BenchmarkRow, BenchmarkSample, ErrorStats } from "@/types/accuracy";

export const ACCURACY_PERIODS: AccuracyPeriod[] = ["90d", "12m", "all"];
export const isAccuracyPeriod = (v: unknown): v is AccuracyPeriod => typeof v === "string" && (ACCURACY_PERIODS as string[]).includes(v);
export const ACTUAL_AFTER_DAYS = 30;
export const FEW_REPORTS = 3;
export const BENCHMARK_MIN = 5;
export const BENCHMARK_MIN_COMPANIES = 3;
export const BIAS_TOLERANCE_PCT = 3;

const DAY = 86_400_000;

export const errorPct = (estimate: number, actual: number): number => (actual > 0 ? ((estimate - actual) / actual) * 100 : 0);

type RowSource = Pick<Report, "id" | "lot" | "analysis" | "expert" | "actualRepair" | "authorName"> & { authorId?: string };

export function accuracyRow(report: RowSource): AccuracyRow | null {
  const actual = report.actualRepair?.usd ?? 0;
  if (!(actual > 0)) return null;
  const a = report.analysis;
  const ex = report.expert && report.expert.repairMaxUsd > 0 ? report.expert : null;
  const exMid = ex ? (ex.repairMinUsd + ex.repairMaxUsd) / 2 : null;
  const aiMid = (a.repairMinUsd + a.repairMaxUsd) / 2;
  return {
    id: report.id,
    title: `${report.lot.year} ${report.lot.make} ${report.lot.model}`.trim(),
    make: (report.lot.make ?? "").trim(),
    damage: (report.lot.primaryDamage ?? "").trim(),
    authorId: report.authorId ?? "",
    authorName: report.authorName ?? "",
    actualUsd: actual,
    aiMinUsd: a.repairMinUsd,
    aiMaxUsd: a.repairMaxUsd,
    aiMidUsd: aiMid,
    aiErrorPct: errorPct(aiMid, actual),
    aiInRange: actual >= a.repairMinUsd * 0.999 && actual <= a.repairMaxUsd * 1.001,
    expertMinUsd: ex ? ex.repairMinUsd : null,
    expertMaxUsd: ex ? ex.repairMaxUsd : null,
    expertMidUsd: exMid,
    expertErrorPct: exMid === null ? null : errorPct(exMid, actual),
    at: report.actualRepair?.at ?? "",
  };
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const share = (xs: number[], ok: (x: number) => boolean) => (xs.length ? (xs.filter(ok).length / xs.length) * 100 : null);

export function errorStats(errors: number[]): ErrorStats {
  return {
    count: errors.length,
    medianAbsPct: median(errors.map(Math.abs)),
    within25Pct: share(errors, (e) => Math.abs(e) <= 25),
    within40Pct: share(errors, (e) => Math.abs(e) <= 40),
    biasPct: median(errors),
  };
}

export function biasOf(biasPct: number | null): "over" | "under" | "exact" | null {
  if (biasPct === null) return null;
  return biasPct > BIAS_TOLERANCE_PCT ? "over" : biasPct < -BIAS_TOLERANCE_PCT ? "under" : "exact";
}

export function accuracySummary(reports: RowSource[]): AccuracySummary {
  const rows = reports.map(accuracyRow).filter((r): r is AccuracyRow => r !== null).sort((a, b) => b.at.localeCompare(a.at));
  const expert = rows.filter((r) => r.expertErrorPct !== null);
  return {
    count: rows.length,
    aiMeanAbsPct: mean(rows.map((r) => Math.abs(r.aiErrorPct))),
    aiInRangePct: rows.length ? (rows.filter((r) => r.aiInRange).length / rows.length) * 100 : null,
    aiBiasPct: mean(rows.map((r) => r.aiErrorPct)),
    expertCount: expert.length,
    expertMeanAbsPct: mean(expert.map((r) => Math.abs(r.expertErrorPct as number))),
    rows,
  };
}

export function periodStart(period: AccuracyPeriod, now = Date.now()): { from: number | null; prevFrom: number | null } {
  if (period === "all") return { from: null, prevFrom: null };
  const days = period === "90d" ? 90 : 365;
  return { from: now - days * DAY, prevFrom: now - 2 * days * DAY };
}

const groupKey = (v: string) => v.trim().toLowerCase().replace(/\s+/g, " ");

export function groupErrors(rows: AccuracyRow[], pick: (r: AccuracyRow) => string): AccuracyGroup[] {
  const groups = new Map<string, { label: string; errors: number[] }>();
  for (const r of rows) {
    const raw = pick(r);
    const key = groupKey(raw);
    const g = groups.get(key) ?? { label: raw.trim(), errors: [] };
    g.errors.push(r.aiErrorPct);
    groups.set(key, g);
  }
  return [...groups.entries()]
    .map(([key, g]) => ({ key, label: g.label, few: g.errors.length < FEW_REPORTS, ...errorStats(g.errors) }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function accuracyReport(all: AccuracyRow[], period: AccuracyPeriod, now = Date.now()): AccuracyReport {
  const { from, prevFrom } = periodStart(period, now);
  const time = (r: AccuracyRow) => Date.parse(r.at);
  const rows = all.filter((r) => from === null || time(r) >= from).sort((a, b) => b.at.localeCompare(a.at));
  const prev = from === null || prevFrom === null ? [] : all.filter((r) => time(r) >= prevFrom && time(r) < from);
  const both = rows.filter((r) => r.expertErrorPct !== null);
  return {
    ai: errorStats(rows.map((r) => r.aiErrorPct)),
    inRangePct: share(rows.map((r) => (r.aiInRange ? 1 : 0)), (x) => x === 1),
    prevMedianAbsPct: prev.length ? median(prev.map((r) => Math.abs(r.aiErrorPct))) : null,
    versus: { count: both.length, ai: errorStats(both.map((r) => r.aiErrorPct)), expert: errorStats(both.map((r) => r.expertErrorPct as number)) },
    byDamage: groupErrors(rows, (r) => r.damage),
    byMake: groupErrors(rows, (r) => r.make),
    rows,
  };
}

export function daysSince(iso: string, now = Date.now()): number | null {
  const at = Date.parse(iso);
  return Number.isFinite(at) ? Math.max(0, Math.floor((now - at) / DAY)) : null;
}

export function actualDueDays(report: Pick<Report, "actualRepair" | "boughtAt" | "demo">, now = Date.now()): number | null {
  if (report.demo || (report.actualRepair?.usd ?? 0) > 0 || !report.boughtAt) return null;
  const days = daysSince(report.boughtAt, now);
  return days !== null && days >= ACTUAL_AFTER_DAYS ? days : null;
}

export function benchmarkRows(samples: BenchmarkSample[], min = BENCHMARK_MIN, minCompanies = BENCHMARK_MIN_COMPANIES): BenchmarkRow[] {
  const out: BenchmarkRow[] = [];
  const dims: BenchmarkRow["dimension"][] = ["month", "market", "damage", "make"];
  for (const dimension of dims) {
    const groups = new Map<string, { value: string; errors: number[]; companies: Set<string> }>();
    for (const s of samples) {
      const raw = (s[dimension] ?? "").trim();
      if (!raw) continue;
      const key = dimension === "month" ? raw : groupKey(raw);
      const g = groups.get(key) ?? { value: dimension === "make" || dimension === "damage" ? raw.toUpperCase() : raw, errors: [], companies: new Set<string>() };
      g.errors.push(s.aiErrorPct);
      g.companies.add(s.company);
      groups.set(key, g);
    }
    const rows = [...groups.values()].filter((g) => g.errors.length >= min && g.companies.size >= minCompanies).map((g) => ({ dimension, value: g.value, ...errorStats(g.errors) }));
    rows.sort((a, b) => (dimension === "month" ? a.value.localeCompare(b.value) : b.count - a.count || a.value.localeCompare(b.value)));
    out.push(...rows);
  }
  return out;
}

const round1 = (n: number | null) => (n === null ? "" : Math.round(n * 10) / 10);

export function benchmarkCsvRows(rows: BenchmarkRow[]): (string | number)[][] {
  return [
    ["dimension", "value", "reports", "median_abs_error_pct", "within_25_pct", "within_40_pct", "median_bias_pct"],
    ...rows.map((r) => [r.dimension, r.value, r.count, round1(r.medianAbsPct), round1(r.within25Pct), round1(r.within40Pct), round1(r.biasPct)]),
  ];
}

export const pctText = (n: number | null) => (n === null ? "—" : `${Math.round(n)} %`);
export const signedPct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n))} %`;

export function errorTone(row: Pick<AccuracyRow, "aiInRange" | "aiErrorPct">): "in" | "near" | "far" {
  if (row.aiInRange) return "in";
  return Math.abs(row.aiErrorPct) <= 25 ? "near" : "far";
}

export function accuracyCsvRows(rows: AccuracyRow[]): (string | number)[][] {
  const r1 = (n: number | null) => (n === null ? "" : Math.round(n * 10) / 10);
  return [
    [t("Авто"), t("Марка"), t("Пошкодження"), t("Менеджер"), t("ШІ від, $"), t("ШІ до, $"), t("Експерт від, $"), t("Експерт до, $"), t("Факт, $"), t("Похибка ШІ, %"), t("Факт у вилці ШІ"), t("Похибка експерта, %"), t("Дата внесення")],
    ...rows.map((r) => [r.title, r.make, r.damage, r.authorName, Math.round(r.aiMinUsd), Math.round(r.aiMaxUsd), r.expertMinUsd ?? "", r.expertMaxUsd ?? "", Math.round(r.actualUsd), r1(r.aiErrorPct), r.aiInRange ? t("так") : t("ні"), r1(r.expertErrorPct), r.at.slice(0, 10)]),
  ];
}

export function biasText(biasPct: number | null): string {
  const kind = biasOf(biasPct);
  if (kind === null || biasPct === null) return "—";
  const v0 = Math.abs(Math.round(biasPct));
  return kind === "over" ? t("завищує на {v0} %", { v0 }) : kind === "under" ? t("занижує на {v0} %", { v0 }) : t("точно");
}
