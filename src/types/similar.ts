export type SimilarZone = "front" | "rear" | "side" | "roof" | "under" | "all" | "water" | "hail" | "mechanical";

export interface SimilarSource {
  id: string;
  make: string;
  model: string;
  year: number;
  primaryDamage: string;
  impactZone: string;
  partKeys: string[];
  partNames: string[];
  estimateMinUsd: number;
  estimateMaxUsd: number;
  actualUsd: number | null;
  expertMinUsd: number;
  expertMaxUsd: number;
  factAt: string;
}

export interface SimilarTarget {
  make: string;
  model: string;
  year: number;
  primaryDamage: string;
  impactZone: string;
  parts: string[];
}

export interface SimilarCase extends SimilarSource {
  zone: SimilarZone;
  sharedParts: string[];
  fact: { minUsd: number; maxUsd: number; kind: "actual" | "expert" };
}

export interface SimilarSummary {
  count: number;
  medianUsd: number;
  lowUsd: number;
  highUsd: number;
  diffUsd: number;
  actualCount: number;
}

export interface SimilarCaseView {
  id: string;
  title: string;
  damage: string;
  parts: string[];
  estimateMinUsd: number;
  estimateMaxUsd: number;
  fact: SimilarCase["fact"];
  factAt: string;
  open: boolean;
}

export interface SimilarData {
  cases: SimilarCaseView[];
  summary: SimilarSummary | null;
}
