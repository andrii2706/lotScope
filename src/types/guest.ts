export interface Lead {
  id: number;
  source: string;
  username: string;
  name: string;
  contact: string;
  ref: string;
  kind: "demo" | "paid" | "access";
  reports: number;
  createdAt: string;
  company: string;
  origin: string;
}

export interface GuestStats {
  today: number;
  reports30: number;
  paid30: number;
  leads30: number;
}

export interface LeadsData {
  leads: Lead[];
  stats: GuestStats;
}

export interface GuestShort {
  title: string;
  lotLabel: string;
  verdict: string;
  score: number;
  zone: string;
  repair: string;
  turnkey: string;
  risk: string;
  left: number;
  free: number;
}

export interface FullCost {
  groups: { title: string; lines: { label: string; usd: number }[]; subtotal: number }[];
  maxBidUsd: number | null;
  missingViews: string[];
}

export interface GuestReportState {
  paid: boolean;
  failed: boolean;
  expired: boolean;
  title: string;
}
