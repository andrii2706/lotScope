import type { TeamRef } from "@/types/team";

export interface AccuracyRow {
  id: string;
  title: string;
  make: string;
  damage: string;
  authorId: string;
  authorName: string;
  actualUsd: number;
  aiMinUsd: number;
  aiMaxUsd: number;
  aiMidUsd: number;
  aiErrorPct: number;
  aiInRange: boolean;
  expertMinUsd: number | null;
  expertMaxUsd: number | null;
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

export interface ErrorStats {
  count: number;
  medianAbsPct: number | null;
  within25Pct: number | null;
  within40Pct: number | null;
  biasPct: number | null;
}

export interface AccuracyGroup extends ErrorStats {
  key: string;
  label: string;
  few: boolean;
}

export type AccuracyPeriod = "90d" | "12m" | "all";

export interface AccuracyReport {
  ai: ErrorStats;
  inRangePct: number | null;
  prevMedianAbsPct: number | null;
  versus: { count: number; ai: ErrorStats; expert: ErrorStats };
  byDamage: AccuracyGroup[];
  byMake: AccuracyGroup[];
  rows: AccuracyRow[];
}

export interface AwaitingActual {
  reportId: string;
  title: string;
  clientId: string;
  clientName: string;
  authorId: string | null;
  authorName: string;
  boughtAt: string;
  days: number;
}

export interface AccuracyData {
  period: AccuracyPeriod;
  scope: "company" | "team";
  teams: TeamRef[];
  report: AccuracyReport;
  demo: boolean;
  awaiting: AwaitingActual[];
}

export interface BenchmarkSample {
  company: string;
  month: string;
  market: string;
  make: string;
  damage: string;
  aiErrorPct: number;
}

export interface BenchmarkRow extends ErrorStats {
  dimension: "month" | "market" | "damage" | "make";
  value: string;
}

export interface BenchmarkOverview {
  companies: number;
  agreed: number;
  reports: number;
  ai: ErrorStats;
}
