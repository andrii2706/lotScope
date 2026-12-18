import type { AirbagStatus, Level, LotInput, PartAction } from "./report";

export type ShopSpec = "body" | "paint" | "frame" | "electrics" | "ev" | "mechanics";
export type ShopPriceLevel = "low" | "mid" | "high";
export type QuoteCurrency = "uah" | "usd" | "pln";

export interface RepairShop {
  id: string;
  name: string;
  city: string;
  phone: string;
  contact: string;
  email: string;
  specs: ShopSpec[];
  rate: number | null;
  priceLevel: ShopPriceLevel;
  rating: number;
  note: string;
  active: boolean;
  quotes: number;
}

export type RepairShopInput = Omit<RepairShop, "id" | "quotes">;

export interface ShopQuote {
  amount: number;
  currency: QuoteCurrency;
  amountUsd: number;
  days: number;
  comment: string;
  name: string;
  at: string;
}

export interface ShopSnapshot {
  name: string;
  city: string;
  phone: string;
}

export interface ShopRequestView {
  id: string;
  shopId: string | null;
  shop: ShopSnapshot;
  createdAt: string;
  expiresAt: string;
  expired: boolean;
  quote: ShopQuote | null;
}

export interface ShopMatch {
  shop: RepairShop;
  covered: ShopSpec[];
  missing: ShopSpec[];
  full: boolean;
  repairMinUsd: number | null;
  repairMaxUsd: number | null;
}

export interface ReportShopsData {
  needs: ShopSpec[];
  matches: ShopMatch[];
  skipped: number;
  requests: ShopRequestView[];
  total: number;
  companyRate: number;
}

export interface ShopRequestCreated {
  url: string;
  request: ShopRequestView;
}

export interface PublicShopPart {
  part: string;
  action: PartAction;
  note: string;
}

export interface PublicShopRequest {
  state: "open" | "expired";
  company: { name: string; contact: string; logo: string; accent: string; market: "ua" | "pl" };
  requester: string;
  shop: ShopSnapshot;
  title: string;
  lot: LotInput;
  impactZone: string;
  structuralRisk: Level;
  structuralRiskNote: string;
  airbag: AirbagStatus;
  parts: PublicShopPart[];
  missingViews: string[];
  photos: string[];
  expiresAt: string;
  quote: ShopQuote | null;
}
