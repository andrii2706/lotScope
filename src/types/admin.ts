import type { PendingInvite } from "@/types/team";
import type { Role } from "./auth";

export type CompanyKind = "team" | "personal";

export interface AuditChange {
  field: string;
  from: string;
  to: string;
}

export interface AuditEntry {
  id: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  detail: string;
  created_at: string;
  company_name?: string | null;
  entity?: string;
  entity_id?: string | null;
  changes?: AuditChange[] | null;
  user_id?: string | null;
}

export interface AuditPage {
  entries: AuditEntry[];
  next: string | null;
  people: { id: string; name: string }[];
  scope: "company" | "team" | "all";
}

export interface CompanyRow {
  id: string;
  name: string;
  suspended: boolean;
  users: string;
  active_users: string;
  analyses: string;
  reports: string;
  last_seen: string | null;
  created_at: string;
}

export interface AdminOverview {
  companies: CompanyRow[];
  totals: { teams: string; personal: string; users: string; analyses: string; suspended: string };
  kind: CompanyKind;
}

export interface CompanyMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  google: boolean;
  created_at: string;
  team: string | null;
  analyses: string;
  reports: string;
  last_seen: string | null;
}

export interface CompanyDetail {
  company: { id: string; name: string; kind: CompanyKind; created_at: string; ref_code: string; powered_by: boolean };
  members: CompanyMember[];
  invites: PendingInvite[];
  log: AuditEntry[];
  stats: { month: string; analyses: string; unlocks: string; reports: string; pdfs: string };
  referral: CompanyReferral;
}

export interface CompanyReferral {
  source: string;
  at: string | null;
  discountUsed: boolean;
  bonus: "" | "auto" | "manual";
  options: { value: string; label: string }[];
}
