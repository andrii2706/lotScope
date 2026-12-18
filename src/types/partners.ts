export type ReferralKind = "company" | "partner";

export interface Referral {
  kind: ReferralKind;
  id: string;
  code: string;
  at: string;
  discountPct: number;
  bonusMonths: number;
  commissionPct: number;
  months: number;
  discountUsed: boolean;
  bonus: "" | "auto" | "manual";
}

export interface Partner {
  id: string;
  code: string;
  name: string;
  contact: string;
  commissionPct: number;
  active: boolean;
  companies: number;
  paying: number;
  payments: MoneySum[];
  owed: MoneySum[];
}

export interface MoneySum {
  amount: number;
  currency: string;
}

export interface ReferredCompany {
  id: string;
  name: string;
  source: string;
  kind: ReferralKind;
  at: string;
  firstPaidAt: string | null;
  discount: MoneySum | null;
  bonus: "" | "auto" | "manual";
  bonusTo: string;
  payments: MoneySum[];
  commission: MoneySum[];
  commissionPaid: boolean;
}

export interface SourceOption {
  value: string;
  label: string;
}

export interface PartnersData {
  partners: Partner[];
  companies: ReferredCompany[];
  stats: { referred: number; paying: number; payments: MoneySum[]; owed: MoneySum[] };
  sources: SourceOption[];
}

export interface ReferralInvite {
  name: string;
  discountPct: number;
}
