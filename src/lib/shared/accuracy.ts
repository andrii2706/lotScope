import type { Report } from "@/types/report";

export interface AccuracyRow {
  id: string;
  title: string;
  authorName: string;
  actualUsd: number;
  aiMidUsd: number;
  aiErrorPct: number;
  aiInRange: boolean;
  expertMidUsd: number | null;
  expertErrorPct: number | null;
  at: string;
}

export interface AccuracySummary {
  count: number;
  aiMeanAbsPct: number | null;
  aiInRangePct: number | null;
  aiBiasPct: number | null;
  expertCount: number;
  expertMeanAbsPct: number | null;
  rows: AccuracyRow[];
}

export const errorPct = (estimate: number, actual: number): number => (actual > 0 ? ((estimate - actual) / actual) * 100 : 0);

export function accuracyRow(report: Pick<Report, "id" | "lot" | "analysis" | "expert" | "actualRepair" | "authorName">): AccuracyRow | null {
  const actual = report.actualRepair?.usd ?? 0;
  if (!(actual > 0)) return null;
  const a = report.analysis;
  const aiMid = (a.repairMinUsd + a.repairMaxUsd) / 2;
  const ex = report.expert && report.expert.repairMaxUsd > 0 ? (report.expert.repairMinUsd + report.expert.repairMaxUsd) / 2 : null;
  return {
    id: report.id,
    title: `${report.lot.year} ${report.lot.make} ${report.lot.model}`.trim(),
    authorName: report.authorName ?? "",
    actualUsd: actual,
    aiMidUsd: aiMid,
    aiErrorPct: errorPct(aiMid, actual),
    aiInRange: actual >= a.repairMinUsd * 0.999 && actual <= a.repairMaxUsd * 1.001,
    expertMidUsd: ex,
    expertErrorPct: ex === null ? null : errorPct(ex, actual),
    at: report.actualRepair?.at ?? "",
  };
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

export function accuracySummary(reports: Parameters<typeof accuracyRow>[0][]): AccuracySummary {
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
