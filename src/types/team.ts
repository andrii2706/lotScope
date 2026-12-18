import type { Goals } from "./prefs";
import type { AuditEntry } from "./admin";
import type { Role } from "./auth";
import type { ClientStatus } from "./clients";

export type InviteRole = "lead" | "manager" | "expert";

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  google: boolean;
  created_at: string;
  team_id: string | null;
  analyses: string;
}

export interface TeamRef {
  id: string;
  name: string;
}

export interface TeamData {
  members: TeamMember[];
  teams: TeamRef[];
  invites: PendingInvite[];
  companyName: string;
  lead: boolean;
  teamId: string | null;
}

export type MetricKey = "analyses" | "saved" | "pdfs" | "unlocks" | "logins" | "clientsNew" | "contacts" | "bought";

export type PeriodPreset = "7d" | "30d" | "90d" | "12m";

export type StatsBucket = "day" | "week" | "month";

export interface MemberStats {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  teamId: string | null;
  teamName: string | null;
  lastSeen: string | null;
  lastLogin: string | null;
  cur: Record<MetricKey, number>;
  prev: Record<MetricKey, number>;
  overdue: number;
  stale: number;
  unapproved?: number;
  openClients: number;
  avgDaysToBuy: number | null;
}

export interface StatsPoint {
  bucket: string;
  values: Record<MetricKey, number>;
}

export interface ActivityData {
  scope: "company" | "team" | "self";
  period: { preset: PeriodPreset; from: string; to: string; prevFrom: string; bucket: StatsBucket };
  members: MemberStats[];
  series: StatsPoint[];
  funnel: Record<ClientStatus, number>;
  teams: TeamRef[];
  log: (AuditEntry & { user_id: string | null })[];
  goals: Record<string, { goals: Goals; custom: boolean; done: Goals }>;
  canEditGoals: boolean;
}

export interface PendingInvite {
  role: string;
  email: string | null;
  team_id?: string | null;
  expires_at: string;
}

export interface InviteResult {
  url: string;
  days: number;
  email: string;
  emailed: boolean;
}
