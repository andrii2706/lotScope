import type { LostReason } from "./clients";
import type { SourceRow } from "@/lib/shared/sources";
import type { PeriodPreset, TeamRef } from "./team";
import type { Role } from "./auth";

export interface SalesMember {
  id: string;
  name: string;
  role: Role;
  teamName: string | null;
  analyzed: number;
  offered: number;
  sold: number;
  lost: number;
  notSold: number;
  revenueUsd: number;
  open: number;
  stale: number;
  daysToDeal: number | null;
}

export interface DealRow {
  clientId: string;
  clientName: string;
  ownerName: string;
  car: string;
  reportId: string | null;
  priceUsd: number;
  at: string;
  days: number;
  offered: number;
}

export interface LostRow {
  clientId: string;
  clientName: string;
  ownerName: string;
  reason: LostReason;
  note: string;
  at: string;
  days: number;
  offered: number;
  contacts: number;
}

export interface SalesData {
  scope: "company" | "team" | "self";
  period: { preset: PeriodPreset; from: string; to: string };
  members: SalesMember[];
  deals: DealRow[];
  lost: LostRow[];
  teams: TeamRef[];
  people: { id: string; name: string }[];
  sources: SourceRow[];
}

export interface SalesTotals {
  analyzed: number;
  offered: number;
  sold: number;
  lost: number;
  notSold: number;
  revenueUsd: number;
  open: number;
  stale: number;
  conversionPct: number | null;
  carsPerDeal: number | null;
  daysToDeal: number | null;
}
